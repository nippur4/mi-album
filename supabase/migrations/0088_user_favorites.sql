-- Usuarios favoritos: para encontrar rápido a la gente con la que cambiás.
--
--   - Unidireccional y privado: agregar a alguien no le avisa ni necesita que
--     acepte, y nadie ve en qué listas está. Decisión de producto (se descartó
--     la amistad con solicitud).
--   - NO da acceso a nada nuevo: ni a los álbumes que creó el otro ni a los que
--     juega. Lo único que se muestra son cambios posibles en álbumes que ya
--     comparten, lo mismo que ya se veía en Coincidencias.
--   - Acceso solo por RPC (RLS on, sin policies), como user_blocks (0072).

create table user_favorites (
  user_id uuid not null references profiles(id) on delete cascade,
  favorite_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, favorite_id),
  check (user_id <> favorite_id)
);
alter table user_favorites enable row level security;
revoke all on user_favorites from anon, authenticated;

-- Agregar / quitar. A alguien bloqueado no se lo puede agregar.
create or replace function fn_set_favorite(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  if not coalesce(p_on, false) then
    delete from user_favorites where user_id = v_uid and favorite_id = p_user;
    return;
  end if;
  insert into user_favorites (user_id, favorite_id)
  select v_uid, p.id from profiles p
   where p.id = p_user and p.id <> v_uid
     and not exists (
       select 1 from user_blocks b where b.blocker_id = v_uid and b.blocked_id = p.id
     )
  on conflict do nothing;
end $$;

create or replace function fn_my_favorites()
returns table (user_id uuid, display_name text, avatar_thumb_key text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  return query
    select p.id, p.display_name, p.avatar_thumb_key
      from user_favorites f
      join profiles p on p.id = f.favorite_id
     where f.user_id = v_uid
     order by lower(p.display_name);
end $$;

-- Con qué favoritos hay cambios posibles y en qué álbum. Solo devuelve álbumes
-- con al menos uno: que alguien juegue un álbum sin cambios posibles no se dice.
create or replace function fn_favorite_trades()
returns table (user_id uuid, album_id uuid, album_name text, matches int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  return query
    select m.other_user_id, a.id, a.name, count(*)::int
      from user_album_membership uam
      join albums a on a.id = uam.album_id
      cross join lateral fn_album_matches(a.id, 100000) m
      join user_favorites f on f.user_id = v_uid and f.favorite_id = m.other_user_id
     where uam.user_id = v_uid
       and a.status = 'published'
       and coalesce((a.trade_config ->> 'enabled')::boolean, true)
       -- Sin favoritos en el álbum ni se calculan sus coincidencias.
       and exists (
         select 1 from user_favorites f2
           join user_album_membership m2 on m2.user_id = f2.favorite_id
          where f2.user_id = v_uid and m2.album_id = a.id
       )
     group by m.other_user_id, a.id, a.name
     order by count(*) desc, a.name;
end $$;

-- Buscar por cómo empieza el nombre (los nombres ya son públicos en profiles).
-- Mínimo 2 letras y 10 resultados; excluye bloqueos en cualquier dirección.
create or replace function fn_search_users(p_query text)
returns table (user_id uuid, display_name text, avatar_thumb_key text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_q text := lower(trim(coalesce(p_query, '')));
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  if length(v_q) < 2 then return; end if;
  return query
    select p.id, p.display_name, p.avatar_thumb_key
      from profiles p
     where starts_with(lower(p.display_name), v_q)
       and p.id <> v_uid
       and not exists (
         select 1 from user_blocks b
          where (b.blocker_id = v_uid and b.blocked_id = p.id)
             or (b.blocker_id = p.id and b.blocked_id = v_uid)
       )
     order by length(p.display_name), lower(p.display_name)
     limit 10;
end $$;

-- fn_block_user (0072) + sacar de favoritos al bloquear.
create or replace function fn_block_user(p_blocked uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  if p_blocked is null or p_blocked = v_uid then
    raise exception 'cannot_block_self' using errcode = 'P0302';
  end if;
  insert into user_blocks (blocker_id, blocked_id)
  values (v_uid, p_blocked)
  on conflict do nothing;
  delete from user_favorites where user_id = v_uid and favorite_id = p_blocked;
end $$;

-- fn_album_matches (0086) + favoritos primero. Tiene que ser acá y no en el
-- cliente: en un álbum con mucha gente el tope los dejaría afuera.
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
  left join user_favorites f on f.user_id = v_uid and f.favorite_id = pr.other_uid
  where pr.rn <= 5
  order by
    (f.favorite_id is null),  -- 0088: favoritos primero, antes de cortar en p_limit
    pr.benefit,
    case pr.tg_rarity when 'legendary' then 1 when 'epic' then 2 when 'rare' then 3 else 4 end,
    pr.tg_sticker_number
  limit p_limit;
end;
$$;

revoke execute on function fn_set_favorite(uuid, boolean) from public;
revoke execute on function fn_my_favorites() from public;
revoke execute on function fn_favorite_trades() from public;
revoke execute on function fn_search_users(text) from public;
grant execute on function fn_set_favorite(uuid, boolean) to authenticated;
grant execute on function fn_my_favorites() to authenticated;
grant execute on function fn_favorite_trades() to authenticated;
grant execute on function fn_search_users(text) to authenticated;
grant execute on function fn_block_user(uuid) to authenticated;
grant execute on function fn_album_matches(uuid, int) to authenticated;

notify pgrst, 'reload schema';
