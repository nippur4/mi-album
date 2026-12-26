-- fn_album_matches: respetar accept_owned aunque el álbum NO esté completo.
--
-- Bug (desde 0052): "Aceptar repetidas" solo relajaba el matcher para helpers
-- (álbum completo + ambas flags). Al resto el switch se le guardaba pero no
-- cambiaba nada: fn_create_trade_offer permitía el cambio y Coincidencias
-- nunca lo mostraba.
--
-- Reglas ahora:
--   - Cada parte recibe algo que le falta, o que ya tiene si activó
--     accept_owned (el mismo gate P0184 de crear/aceptar oferta).
--   - Al menos UNA de las dos partes gana una figurita que le falta: canjear
--     repe por repe entre dos que ya tienen ambas no le sirve a nadie.
--   - Una parte completa sin trade_when_complete no participa (gate P0183).
--     Ahora se aplica también al caller, que antes quedaba afuera de rebote.
--   - Orden: primero donde ganan los dos, después donde gano yo, al final
--     donde solo gana el otro. Sin esto las repes taparían, con el tope de 5
--     por persona, a las que me faltan.
--
-- Misma firma: no hace falta regenerar tipos.

create or replace function fn_album_matches(p_album_id uuid, p_limit integer default 50)
returns table(
  other_user_id uuid, other_user_name text, other_user_avatar_url text,
  they_give_sticker_id uuid, they_give_sticker_number integer, they_give_sticker_name text,
  they_give_sticker_rarity sticker_rarity, they_give_sticker_thumb_key text,
  i_give_sticker_id uuid, i_give_sticker_number integer, i_give_sticker_name text,
  i_give_sticker_rarity sticker_rarity, i_give_sticker_thumb_key text
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_total int;
  v_my_twc boolean; v_my_ao boolean;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;

  select trade_when_complete, accept_owned into v_my_twc, v_my_ao
    from user_album_membership where user_id = v_uid and album_id = p_album_id;
  if not found then
    raise exception 'not_member' using errcode = 'P0092';
  end if;

  select total_stickers into v_total from albums where id = p_album_id;
  if _fn_album_completed(v_uid, p_album_id, v_total) and not v_my_twc then
    return;
  end if;

  return query
  with my_inv as (
    select i.* from v_user_album_inventory i
    where i.user_id = v_uid and i.album_id = p_album_id
  ),
  their_inv as (
    select i.* from v_user_album_inventory i
    where i.album_id = p_album_id and i.user_id <> v_uid
  ),
  their_meta as (
    select ti.user_id, m.accept_owned as ao
    from their_inv ti
    join user_album_membership m on m.user_id = ti.user_id and m.album_id = p_album_id
    group by ti.user_id, m.trade_when_complete, m.accept_owned
    having not bool_and(ti.pasted) or m.trade_when_complete
  ),
  they_give as (
    -- O me da: le sobra, y a mí me falta o acepto repes.
    select ti.user_id as other_uid, ti.sticker_id, ti.sticker_number, ti.rarity,
           mi.missing as gains,
           row_number() over (
             partition by ti.user_id, mi.missing
             order by
               case ti.rarity when 'legendary' then 1 when 'epic' then 2 when 'rare' then 3 else 4 end,
               ti.sticker_number
           ) as side_rn
    from my_inv mi
    join their_inv ti on ti.sticker_id = mi.sticker_id
    join their_meta tm on tm.user_id = ti.user_id
    where ti.tradable_stock > 0
      and (mi.missing or v_my_ao)
  ),
  i_give as (
    -- Yo doy a O: me sobra, y a O le falta o acepta repes.
    select ti.user_id as other_uid, ti.sticker_id, ti.sticker_number, ti.rarity,
           ti.missing as gains,
           row_number() over (
             partition by ti.user_id, ti.missing
             order by ti.sticker_number
           ) as side_rn
    from my_inv mi
    join their_inv ti on ti.sticker_id = mi.sticker_id
    join their_meta tm on tm.user_id = ti.user_id
    where mi.tradable_stock > 0
      and (ti.missing or tm.ao)
  ),
  pairs as (
    -- side_rn <= 6: para sacar los 5 mejores pares alcanza con las 6 primeras
    -- de cada lado (la sexta cubre el caso en que ambas sean la misma). Evita
    -- el producto cartesiano, que con accept_owned puede ser enorme.
    select
      tg.other_uid,
      tg.sticker_id     as tg_sticker_id,
      tg.sticker_number as tg_sticker_number,
      tg.rarity         as tg_rarity,
      ig.sticker_id     as ig_sticker_id,
      ig.sticker_number as ig_sticker_number,
      ig.rarity         as ig_rarity,
      case when tg.gains and ig.gains then 1 when tg.gains then 2 else 3 end as benefit,
      row_number() over (
        partition by tg.other_uid
        order by
          case when tg.gains and ig.gains then 1 when tg.gains then 2 else 3 end,
          case tg.rarity when 'legendary' then 1 when 'epic' then 2 when 'rare' then 3 else 4 end,
          tg.sticker_number, ig.sticker_number
      ) as rn
    from they_give tg
    join i_give ig on ig.other_uid = tg.other_uid
    where tg.sticker_id <> ig.sticker_id
      and (tg.gains or ig.gains)
      and tg.side_rn <= 6 and ig.side_rn <= 6
  )
  select
    pr.other_uid, p.display_name, p.avatar_url,
    pr.tg_sticker_id, pr.tg_sticker_number, s_tg.name, pr.tg_rarity, s_tg.thumb_key,
    pr.ig_sticker_id, pr.ig_sticker_number, s_ig.name, pr.ig_rarity, s_ig.thumb_key
  from pairs pr
  join profiles p on p.id = pr.other_uid
  join stickers s_tg on s_tg.id = pr.tg_sticker_id
  join stickers s_ig on s_ig.id = pr.ig_sticker_id
  where pr.rn <= 5
  order by
    pr.benefit,
    case pr.tg_rarity when 'legendary' then 1 when 'epic' then 2 when 'rare' then 3 else 4 end,
    pr.tg_sticker_number
  limit p_limit;
end;
$$;

grant execute on function fn_album_matches(uuid, int) to authenticated;
