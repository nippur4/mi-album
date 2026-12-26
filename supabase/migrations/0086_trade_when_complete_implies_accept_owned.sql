-- "Seguir cambiando con álbum completo" alcanza por sí sola.
--
-- Bug (desde 0052): con el álbum completo TODO lo que recibís ya lo tenés, así
-- que trade_when_complete pasaba el gate P0183 y chocaba siempre con el P0184
-- si no estaba también accept_owned. La opción sola no hacía nada.
--
-- Regla ahora: un jugador con el álbum completo y trade_when_complete recibe
-- repes aunque no tenga accept_owned. No se escribe accept_owned: sigue siendo
-- una decisión aparte para mientras el álbum NO está completo.
--
-- Las tres funciones son las vigentes (crear: 0060, resolver: 0052,
-- coincidencias: 0085) con solo ese cambio. Mismas firmas: sin regenerar tipos.

create or replace function fn_create_trade_offer(
  p_album_id uuid, p_to_user uuid, p_offered_sticker_id uuid, p_requested_sticker_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_album albums;
  v_offered stickers;
  v_requested stickers;
  v_my_qty int;
  v_my_pasted boolean;
  v_offer_id uuid;
  v_from_twc boolean; v_from_ao boolean;
  v_to_twc boolean;   v_to_ao boolean;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;
  if v_uid = p_to_user then
    raise exception 'self_trade_not_allowed' using errcode = 'P0116';
  end if;
  if p_offered_sticker_id = p_requested_sticker_id then
    raise exception 'same_sticker_offered_and_requested' using errcode = 'P0119';
  end if;

  select * into v_album from albums where id = p_album_id;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;
  if v_album.status <> 'published' then
    raise exception 'album_not_available_%', v_album.status using errcode = 'P0082';
  end if;
  if not coalesce((v_album.trade_config ->> 'enabled')::boolean, true) then
    raise exception 'trades_disabled' using errcode = 'P0115';
  end if;

  -- NUEVO (0060): el creador con la ventana agotada no genera ofertas nuevas.
  if fn_trade_limit_reached(p_album_id, v_uid, v_album.trade_config) then
    raise exception 'trade_limit_exceeded' using errcode = 'P0113';
  end if;

  select trade_when_complete, accept_owned into v_from_twc, v_from_ao
    from user_album_membership where user_id = v_uid and album_id = p_album_id;
  if not found then
    raise exception 'not_member' using errcode = 'P0092';
  end if;
  select trade_when_complete, accept_owned into v_to_twc, v_to_ao
    from user_album_membership where user_id = p_to_user and album_id = p_album_id;
  if not found then
    raise exception 'to_user_not_member' using errcode = 'P0117';
  end if;

  -- Gate completado (setting A) para ambas partes.
  if _fn_album_completed(v_uid, p_album_id, v_album.total_stickers) then
    if not coalesce(v_from_twc, false) then
      raise exception 'trade_complete_disabled' using errcode = 'P0183';
    end if;
    v_from_ao := true;  -- 0086: completo y cambiando => recibe repes
  end if;
  if _fn_album_completed(p_to_user, p_album_id, v_album.total_stickers) then
    if not coalesce(v_to_twc, false) then
      raise exception 'trade_complete_disabled' using errcode = 'P0183';
    end if;
    v_to_ao := true;  -- 0086: completo y cambiando => recibe repes
  end if;

  select * into v_offered from stickers
    where id = p_offered_sticker_id and album_id = p_album_id;
  if not found then
    raise exception 'sticker_not_in_album' using errcode = 'P0118';
  end if;
  select * into v_requested from stickers
    where id = p_requested_sticker_id and album_id = p_album_id;
  if not found then
    raise exception 'sticker_not_in_album' using errcode = 'P0118';
  end if;

  -- Gate ya-la-tiene (setting B): cada parte por la figu que RECIBE.
  if not coalesce(v_to_ao, false) and exists (
    select 1 from user_collection where user_id = p_to_user and sticker_id = p_offered_sticker_id
  ) then
    raise exception 'already_owned' using errcode = 'P0184';
  end if;
  if not coalesce(v_from_ao, false) and exists (
    select 1 from user_collection where user_id = v_uid and sticker_id = p_requested_sticker_id
  ) then
    raise exception 'already_owned' using errcode = 'P0184';
  end if;

  select quantity, pasted into v_my_qty, v_my_pasted
    from user_collection
    where user_id = v_uid and sticker_id = p_offered_sticker_id;
  if not found or (v_my_qty - case when v_my_pasted then 1 else 0 end) < 1 then
    raise exception 'stock_unavailable' using errcode = 'P0114';
  end if;

  if exists (
    select 1 from trade_offers
    where album_id = p_album_id and from_user = v_uid and to_user = p_to_user
      and offered_sticker_id = p_offered_sticker_id
      and requested_sticker_id = p_requested_sticker_id
      and status = 'pending'
  ) then
    raise exception 'duplicate_pending_offer' using errcode = 'P0120';
  end if;

  insert into trade_offers (album_id, from_user, to_user, offered_sticker_id, requested_sticker_id)
  values (p_album_id, v_uid, p_to_user, p_offered_sticker_id, p_requested_sticker_id)
  returning id into v_offer_id;

  perform _send_push(
    p_to_user,
    'Te propusieron un cambio',
    format('En "%s" alguien quiere intercambiarte una figurita.', v_album.name),
    jsonb_build_object('kind', 'trade_received', 'album_id', p_album_id, 'offer_id', v_offer_id)
  );

  return jsonb_build_object('offer_id', v_offer_id);
end;
$$;

create or replace function fn_resolve_trade_offer(p_offer_id uuid, p_action text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_offer trade_offers;
  v_album albums;
  v_from_qty int;   v_from_pasted boolean;
  v_to_qty int;     v_to_pasted boolean;
  v_from_twc boolean; v_from_ao boolean;
  v_to_twc boolean;   v_to_ao boolean;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;
  if p_action not in ('accept', 'reject', 'cancel') then
    raise exception 'invalid_action' using errcode = 'P0121';
  end if;

  select * into v_offer from trade_offers where id = p_offer_id for update;
  if not found then
    raise exception 'offer_not_found' using errcode = 'P0110';
  end if;
  if v_offer.status <> 'pending' then
    raise exception 'offer_not_pending' using errcode = 'P0111';
  end if;

  if p_action in ('accept', 'reject') and v_offer.to_user <> v_uid then
    raise exception 'not_offer_party' using errcode = 'P0112';
  end if;
  if p_action = 'cancel' and v_offer.from_user <> v_uid then
    raise exception 'not_offer_party' using errcode = 'P0112';
  end if;

  select * into v_album from albums where id = v_offer.album_id;

  if p_action = 'reject' then
    update trade_offers set status = 'rejected', resolved_at = now() where id = p_offer_id;
    perform _send_push(
      v_offer.from_user, 'Rechazaron tu propuesta',
      format('En "%s" no aceptaron tu propuesta de cambio.', v_album.name),
      jsonb_build_object('kind', 'trade_rejected', 'album_id', v_offer.album_id, 'offer_id', v_offer.id)
    );
    return jsonb_build_object('status', 'rejected', 'transferred', false);
  end if;
  if p_action = 'cancel' then
    update trade_offers set status = 'cancelled', resolved_at = now() where id = p_offer_id;
    return jsonb_build_object('status', 'cancelled', 'transferred', false);
  end if;

  -- accept
  if v_album.status <> 'published' then
    raise exception 'album_not_available_%', v_album.status using errcode = 'P0082';
  end if;
  if not coalesce((v_album.trade_config ->> 'enabled')::boolean, true) then
    raise exception 'trades_disabled' using errcode = 'P0115';
  end if;

  select trade_when_complete, accept_owned into v_from_twc, v_from_ao
    from user_album_membership where user_id = v_offer.from_user and album_id = v_offer.album_id;
  select trade_when_complete, accept_owned into v_to_twc, v_to_ao
    from user_album_membership where user_id = v_offer.to_user and album_id = v_offer.album_id;

  -- Gate completado (ambas partes).
  if _fn_album_completed(v_offer.from_user, v_offer.album_id, v_album.total_stickers) then
    if not coalesce(v_from_twc, false) then
      raise exception 'trade_complete_disabled' using errcode = 'P0183';
    end if;
    v_from_ao := true;  -- 0086: completo y cambiando => recibe repes
  end if;
  if _fn_album_completed(v_offer.to_user, v_offer.album_id, v_album.total_stickers) then
    if not coalesce(v_to_twc, false) then
      raise exception 'trade_complete_disabled' using errcode = 'P0183';
    end if;
    v_to_ao := true;  -- 0086: completo y cambiando => recibe repes
  end if;

  -- Gate ya-la-tiene: to_user recibe offered; from_user recibe requested.
  if not coalesce(v_to_ao, false) and exists (
    select 1 from user_collection where user_id = v_offer.to_user and sticker_id = v_offer.offered_sticker_id
  ) then
    raise exception 'already_owned' using errcode = 'P0184';
  end if;
  if not coalesce(v_from_ao, false) and exists (
    select 1 from user_collection where user_id = v_offer.from_user and sticker_id = v_offer.requested_sticker_id
  ) then
    raise exception 'already_owned' using errcode = 'P0184';
  end if;

  select quantity, pasted into v_from_qty, v_from_pasted
    from user_collection
    where user_id = v_offer.from_user and sticker_id = v_offer.offered_sticker_id for update;
  if not found or (v_from_qty - case when v_from_pasted then 1 else 0 end) < 1 then
    raise exception 'stock_unavailable' using errcode = 'P0114';
  end if;

  select quantity, pasted into v_to_qty, v_to_pasted
    from user_collection
    where user_id = v_offer.to_user and sticker_id = v_offer.requested_sticker_id for update;
  if not found or (v_to_qty - case when v_to_pasted then 1 else 0 end) < 1 then
    raise exception 'stock_unavailable' using errcode = 'P0114';
  end if;

  if fn_trade_limit_reached(v_offer.album_id, v_offer.from_user, v_album.trade_config) then
    raise exception 'trade_limit_exceeded' using errcode = 'P0113';
  end if;
  if fn_trade_limit_reached(v_offer.album_id, v_offer.to_user, v_album.trade_config) then
    raise exception 'trade_limit_exceeded' using errcode = 'P0113';
  end if;

  if v_from_qty = 1 then
    delete from user_collection
      where user_id = v_offer.from_user and sticker_id = v_offer.offered_sticker_id;
  else
    update user_collection set quantity = quantity - 1
      where user_id = v_offer.from_user and sticker_id = v_offer.offered_sticker_id;
  end if;

  insert into user_collection (user_id, sticker_id, quantity, pasted)
    values (v_offer.to_user, v_offer.offered_sticker_id, 1, false)
    on conflict (user_id, sticker_id) do update
      set quantity = user_collection.quantity + 1, last_obtained_at = now();

  if v_to_qty = 1 then
    delete from user_collection
      where user_id = v_offer.to_user and sticker_id = v_offer.requested_sticker_id;
  else
    update user_collection set quantity = quantity - 1
      where user_id = v_offer.to_user and sticker_id = v_offer.requested_sticker_id;
  end if;

  insert into user_collection (user_id, sticker_id, quantity, pasted)
    values (v_offer.from_user, v_offer.requested_sticker_id, 1, false)
    on conflict (user_id, sticker_id) do update
      set quantity = user_collection.quantity + 1, last_obtained_at = now();

  update trade_offers set status = 'accepted', resolved_at = now() where id = p_offer_id;

  perform _send_push(
    v_offer.from_user, '¡Aceptaron tu propuesta!',
    format('En "%s" recibiste la figurita que pediste.', v_album.name),
    jsonb_build_object('kind', 'trade_accepted', 'album_id', v_offer.album_id, 'offer_id', v_offer.id)
  );

  return jsonb_build_object('status', 'accepted', 'transferred', true);
end;
$$;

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
  if _fn_album_completed(v_uid, p_album_id, v_total) then
    if not v_my_twc then
      return;
    end if;
    v_my_ao := true;  -- 0086: completo y cambiando => recibe repes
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
    -- Completo (todas pegadas) solo pasa el having con trade_when_complete, y
    -- eso ya implica aceptar repes (0086).
    select ti.user_id, (m.accept_owned or bool_and(ti.pasted)) as ao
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

grant execute on function fn_create_trade_offer(uuid, uuid, uuid, uuid) to authenticated;
grant execute on function fn_resolve_trade_offer(uuid, text) to authenticated;
grant execute on function fn_album_matches(uuid, int) to authenticated;
