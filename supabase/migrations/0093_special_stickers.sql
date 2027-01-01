-- Figuritas y sobres especiales (Pro).
--
-- Una figurita especial (stickers.qr_only) solo sale en sobres especiales
-- (packs.special), que se entregan con un QR propio. Se arma en borrador.
-- Publicado, lo único permitido es pasar TODO a normal y sin vuelta atrás:
-- cambia cómo se consigue la figurita, no la figurita ni su rareza.
--
-- Las funciones que ya existían están recreadas desde su definición VIVA
-- (pg_get_functiondef, 2026-12-31).

alter table stickers add column qr_only boolean not null default false;
alter table packs add column special boolean not null default false;
alter table user_album_membership add column last_special_redeem_at timestamptz;

-- ============================================================================
-- 1. Funciones nuevas
-- ============================================================================

-- Activa o desactiva los especiales del álbum. Desactivar desmarca todas.
create function fn_set_album_special(
  p_album_id uuid,
  p_enabled boolean,
  p_pack_size int default 1
) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_album albums := fn_assert_owner(p_album_id);
begin
  select * into v_album from albums where id = p_album_id for update;
  if v_album.status <> 'draft' then
    raise exception 'album_not_draft' using errcode = 'P0030';
  end if;

  if p_enabled then
    if not fn_is_pro(auth.uid()) then
      raise exception 'pro_required' using errcode = 'P0020';
    end if;
    if p_pack_size is null or p_pack_size not in (1, 3, 5) then
      raise exception 'special_pack_size_invalid' using errcode = 'P0223';
    end if;
    insert into album_qr_secrets (album_id, qr_secret)
      values (v_album.id, encode(gen_random_bytes(32), 'hex'))
      on conflict (album_id) do nothing;
  else
    update stickers set qr_only = false where album_id = v_album.id and qr_only;
  end if;

  update albums
    set pack_config = case
      when p_enabled then coalesce(pack_config, '{}'::jsonb) || jsonb_build_object(
        'special', jsonb_build_object(
          'enabled', true, 'pack_size', p_pack_size, 'count', 1, 'cooldown_hours', 24
        ))
      else pack_config - 'special'
    end
    where id = v_album.id;
end;
$$;

-- Marca o desmarca una figurita. Va aparte de fn_add_sticker/fn_update_sticker
-- para no cambiarles la firma, que usan las apps ya instaladas.
create function fn_set_sticker_qr_only(p_sticker_id uuid, p_qr_only boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_album_id uuid;
  v_album albums;
begin
  select album_id into v_album_id from stickers where id = p_sticker_id;
  if not found then
    raise exception 'sticker_not_found' using errcode = 'P0052';
  end if;
  perform fn_assert_owner(v_album_id);
  select * into v_album from albums where id = v_album_id for update;
  if v_album.status <> 'draft' then
    raise exception 'album_not_draft' using errcode = 'P0030';
  end if;
  if p_qr_only then
    if not fn_is_pro(auth.uid()) then
      raise exception 'pro_required' using errcode = 'P0020';
    end if;
    if not coalesce((v_album.pack_config #>> '{special,enabled}')::boolean, false) then
      raise exception 'special_not_enabled' using errcode = 'P0220';
    end if;
  end if;

  update stickers set qr_only = coalesce(p_qr_only, false) where id = p_sticker_id;
end;
$$;

-- Pasa todo lo especial a normal. No exige Pro: si se venció, el dueño tiene
-- que poder liberarlas igual.
create function fn_release_album_specials(p_album_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_album albums := fn_assert_owner(p_album_id);
begin
  select * into v_album from albums where id = p_album_id for update;
  if v_album.status <> 'published' then
    raise exception 'album_not_available_%', v_album.status using errcode = 'P0082';
  end if;
  if not coalesce((v_album.pack_config #>> '{special,enabled}')::boolean, false) then
    raise exception 'special_not_enabled' using errcode = 'P0220';
  end if;

  update stickers set qr_only = false where album_id = v_album.id and qr_only;
  update packs set special = false
    where album_id = v_album.id and special and opened_at is null;
  update albums
    set pack_config = jsonb_set(pack_config, '{special,enabled}', 'false')
    where id = v_album.id;
end;
$$;

revoke execute on function fn_set_album_special(uuid, boolean, int) from public, anon;
revoke execute on function fn_set_sticker_qr_only(uuid, boolean) from public, anon;
revoke execute on function fn_release_album_specials(uuid) from public, anon;
grant execute on function fn_set_album_special(uuid, boolean, int) to authenticated;
grant execute on function fn_set_sticker_qr_only(uuid, boolean) to authenticated;
grant execute on function fn_release_album_specials(uuid) to authenticated;

-- ============================================================================
-- 2. Economía: conserva la sección `special`
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_update_album_economy(p_album_id uuid, p_pack_config jsonb DEFAULT NULL::jsonb, p_trade_config jsonb DEFAULT NULL::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_album albums := fn_assert_owner(p_album_id);
  v_qr_enabled_now boolean;
  v_qr_enabled_new boolean;
begin
  if v_album.status not in ('draft', 'published') then
    raise exception 'album_economy_locked' using errcode = 'P0040';
  end if;

  if p_pack_config is not null then
    v_qr_enabled_now := coalesce((v_album.pack_config #>> '{qr,enabled}')::boolean, false);
    v_qr_enabled_new := coalesce((p_pack_config #>> '{qr,enabled}')::boolean, false);

    if v_qr_enabled_new and not v_qr_enabled_now then
      if not fn_is_pro(auth.uid()) then
        raise exception 'pro_required' using errcode = 'P0020';
      end if;
      -- Genera el secreto si el álbum aún no tiene (idempotente).
      insert into album_qr_secrets (album_id, qr_secret)
        values (v_album.id, encode(gen_random_bytes(32), 'hex'))
        on conflict (album_id) do nothing;
    end if;

    if coalesce((p_pack_config #>> '{daily,cooldown_hours}')::int, 24) < 1 then
      raise exception 'cooldown_too_low' using errcode = 'P0041';
    end if;
    if coalesce((p_pack_config #>> '{qr,cooldown_hours}')::int, 24) < 1 then
      raise exception 'cooldown_too_low' using errcode = 'P0041';
    end if;
  end if;

  update albums set
    -- `special` solo lo tocan fn_set_album_special y fn_release_album_specials.
    -- Se ignora el que llegue y se conserva el guardado: la app manda el
    -- pack_config entero y una versión vieja ni siquiera conoce la sección.
    pack_config  = case
      when p_pack_config is null then pack_config
      when pack_config ? 'special' then
        p_pack_config || jsonb_build_object('special', pack_config -> 'special')
      else p_pack_config - 'special'
    end,
    trade_config = coalesce(p_trade_config, trade_config)
  where id = v_album.id;
end;
$function$;

-- ============================================================================
-- 3. Publicar: con especiales hace falta Pro, una especial y una normal
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_publish_album(p_album_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_album albums := fn_assert_owner(p_album_id);
  v_loaded int;
  v_missing int;
  v_others int;
  v_specials int;
begin
  -- Bloqueo + relectura: que no se marque una especial mientras se publica.
  select * into v_album from albums where id = p_album_id for update;
  if v_album.status <> 'draft' then
    raise exception 'album_not_draft' using errcode = 'P0030';
  end if;

  -- Gate de free: no podés tener un segundo álbum activo. Excluye el que se
  -- está publicando, que ya existe como draft y se contaría a sí mismo.
  if not fn_is_pro(v_album.owner_id) then
    select count(*)::int into v_others
      from albums
      where owner_id = v_album.owner_id
        and status <> 'archived'
        and id <> v_album.id;
    if v_others >= 1 then
      raise exception 'pro_required' using errcode = 'P0020';
    end if;
  end if;

  if v_album.cover_thumb_key is null or v_album.cover_large_key is null then
    raise exception 'album_cover_required' using errcode = 'P0060';
  end if;
  if v_album.pack_thumb_key is null or v_album.pack_large_key is null then
    raise exception 'album_pack_image_required' using errcode = 'P0061';
  end if;

  select count(*) into v_loaded from stickers where album_id = v_album.id;
  if v_loaded <> v_album.total_stickers then
    raise exception 'stickers_count_mismatch_%_of_%', v_loaded, v_album.total_stickers
      using errcode = 'P0062';
  end if;

  -- Rango real de números según number_start (0..total-1 para el especial,
  -- 1..total para el resto).
  select min(g.n) into v_missing
  from generate_series(
    v_album.number_start,
    v_album.number_start + v_album.total_stickers - 1
  ) g(n)
  where not exists (select 1 from stickers s where s.album_id = v_album.id and s.number = g.n);
  if v_missing is not null then
    raise exception 'sticker_number_missing_%', v_missing using errcode = 'P0063';
  end if;

  if coalesce((v_album.pack_config #>> '{special,enabled}')::boolean, false) then
    if not fn_is_pro(v_album.owner_id) then
      raise exception 'pro_required' using errcode = 'P0020';
    end if;
    select count(*) into v_specials from stickers where album_id = v_album.id and qr_only;
    if v_specials = 0 then
      raise exception 'special_stickers_required' using errcode = 'P0221';
    end if;
    if v_specials = v_loaded then
      raise exception 'normal_stickers_required' using errcode = 'P0222';
    end if;
  end if;

  update albums
    set status = 'published', published_at = now()
    where id = v_album.id;
end;
$function$;

-- ============================================================================
-- 4. Canje de QR: común o especial
-- ============================================================================

-- Drop + create: con el default, la Edge Function ya desplegada (que manda dos
-- parámetros) sigue andando. Dejar las dos versiones sería ambiguo.
drop function fn_apply_qr_redeem(uuid, uuid);

CREATE OR REPLACE FUNCTION public.fn_apply_qr_redeem(p_user uuid, p_album_id uuid, p_special boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := p_user;
  v_album albums;
  v_member user_album_membership;
  v_section text := case when p_special then 'special' else 'qr' end;
  v_last_redeem timestamptz;
  v_pack_ids uuid[];
  v_qr_enabled boolean;
  v_count int;
  v_cooldown_hours int;
  v_next_available timestamptz;
  v_joined boolean := false;
  v_welcome_enabled boolean;
  v_welcome_count int;
  v_welcome_granted_now int := 0;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;

  -- FOR SHARE: no se cruza con fn_release_album_specials (si no, un sobre
  -- especial recién otorgado podría quedar sin convertir).
  select * into v_album from albums where id = p_album_id for share;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;
  if v_album.status <> 'published' then
    raise exception 'album_not_available_%', v_album.status using errcode = 'P0082';
  end if;

  -- NOTA: el owner ahora puede escanear su propio QR (Fase 10 del web plan).
  -- Antes rechazaba con P0095; el check quedó eliminado deliberadamente.

  v_qr_enabled := coalesce((v_album.pack_config #>> array[v_section, 'enabled'])::boolean, false);
  if not v_qr_enabled then
    if p_special then
      raise exception 'special_not_enabled' using errcode = 'P0220';
    end if;
    raise exception 'qr_not_enabled' using errcode = 'P0096';
  end if;

  v_count          := coalesce((v_album.pack_config #>> array[v_section, 'count'])::int,
                               case when p_special then 1 else 3 end);
  v_cooldown_hours := coalesce((v_album.pack_config #>> array[v_section, 'cooldown_hours'])::int, 24);

  select * into v_member from user_album_membership
    where user_id = v_uid and album_id = p_album_id
    for update; -- dos escaneos simultáneos no saltean la espera

  if not found then
    insert into user_album_membership (user_id, album_id)
    values (v_uid, p_album_id)
    returning * into v_member;
    v_joined := true;

    v_welcome_enabled := coalesce((v_album.pack_config #>> '{welcome,enabled}')::boolean, false);
    v_welcome_count   := coalesce((v_album.pack_config #>> '{welcome,count}')::int, 0);
    if v_welcome_enabled and v_welcome_count > 0 then
      perform fn_grant_packs(v_uid, p_album_id, 'welcome', v_welcome_count);
      v_welcome_granted_now := v_welcome_count;
      update user_album_membership
        set welcome_granted = true
        where user_id = v_uid and album_id = p_album_id;
    end if;
  end if;

  -- Cada QR tiene su propia espera.
  v_last_redeem := case when p_special then v_member.last_special_redeem_at
                        else v_member.last_qr_redeem_at end;
  if v_last_redeem is not null then
    v_next_available := v_last_redeem + make_interval(hours => v_cooldown_hours);
    if v_next_available > now() then
      raise exception 'qr_on_cooldown_until_%',
        to_char(v_next_available at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        using errcode = 'P0097';
    end if;
  end if;

  v_pack_ids := fn_grant_packs(v_uid, p_album_id, 'qr', v_count);
  if p_special then
    update packs set special = true where id = any(v_pack_ids);
  end if;

  update user_album_membership
    set last_qr_redeem_at      = case when p_special then last_qr_redeem_at else now() end,
        last_special_redeem_at = case when p_special then now() else last_special_redeem_at end
    where user_id = v_uid and album_id = p_album_id;

  return jsonb_build_object(
    'packs', v_count,
    'next_available_at', now() + make_interval(hours => v_cooldown_hours),
    'joined', v_joined,
    'welcome_packs', v_welcome_granted_now,
    'special', p_special
  );
end;
$function$;

revoke execute on function fn_apply_qr_redeem(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function fn_apply_qr_redeem(uuid, uuid, boolean) to service_role;

-- ============================================================================
-- 5. Lecturas del jugador
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_player_album_sidedata(p_album_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_album albums;
  v_member user_album_membership;
  v_collection jsonb;
  v_packs_available int;
  v_daily_enabled boolean;
  v_daily_count int;
  v_daily_cooldown int;
  v_next timestamptz;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;

  select * into v_album from albums where id = p_album_id;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;

  select * into v_member from user_album_membership
    where user_id = v_uid and album_id = p_album_id;

  select coalesce(
    jsonb_agg(jsonb_build_object(
      'sticker_id', uc.sticker_id, 'pasted', uc.pasted, 'quantity', uc.quantity
    )), '[]'::jsonb
  ) into v_collection
  from user_collection uc
  join stickers s on s.id = uc.sticker_id
  where uc.user_id = v_uid and s.album_id = p_album_id;

  select count(*) into v_packs_available
    from packs where user_id = v_uid and album_id = p_album_id and opened_at is null;

  v_daily_enabled  := coalesce((v_album.pack_config #>> '{daily,enabled}')::boolean, false);
  v_daily_count    := coalesce((v_album.pack_config #>> '{daily,count}')::int, 1);
  v_daily_cooldown := coalesce((v_album.pack_config #>> '{daily,cooldown_hours}')::int, 24);
  v_next := case
    when v_member.last_daily_claim_at is null then null
    else v_member.last_daily_claim_at + _fn_daily_interval(v_daily_cooldown)
  end;

  return jsonb_build_object(
    'collection', v_collection,
    'packs_available', v_packs_available,
    'daily_muted', coalesce(v_member.daily_muted, false),
    'trade_when_complete', coalesce(v_member.trade_when_complete, false),
    'accept_owned', coalesce(v_member.accept_owned, false),
    'special_active', coalesce((v_album.pack_config #>> '{special,enabled}')::boolean, false),
    'daily', jsonb_build_object(
      'enabled', v_daily_enabled, 'count', v_daily_count,
      'cooldown_hours', v_daily_cooldown, 'next_available_at', v_next
    )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_my_packs_tab_data()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  v_pending jsonb;
  v_playable jsonb;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;

  with counts as (
    select album_id, count(*)::int as c,
           (count(*) filter (where special))::int as special_c
      from packs
     where user_id = v_uid and opened_at is null
     group by album_id
  )
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'album_id', a.id,
      'album_name', a.name,
      'cover_thumb_key', a.cover_thumb_key,
      'pack_thumb_key', a.pack_thumb_key,
      'pending_count', counts.c,
      'special_count', counts.special_c
    ) order by counts.c desc, a.name asc),
    '[]'::jsonb
  ) into v_pending
  from counts
  join albums a on a.id = counts.album_id;

  with playable as (
    select a.*, m.last_daily_claim_at
      from user_album_membership m
      join albums a on a.id = m.album_id
     where m.user_id = v_uid
       and m.hidden = false
       and m.daily_muted = false
       and a.status = 'published'
       and not _fn_album_completed(v_uid, a.id, a.total_stickers)
  )
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'album_id', p.id,
      'album_name', p.name,
      'cover_thumb_key', p.cover_thumb_key,
      'pack_thumb_key', p.pack_thumb_key,
      'daily', jsonb_build_object(
        'enabled', coalesce((p.pack_config #>> '{daily,enabled}')::boolean, false),
        'count', coalesce((p.pack_config #>> '{daily,count}')::int, 1),
        'cooldown_hours', coalesce((p.pack_config #>> '{daily,cooldown_hours}')::int, 24),
        'next_available_at', case
          when p.last_daily_claim_at is null then null
          else p.last_daily_claim_at
                 + _fn_daily_interval((p.pack_config #>> '{daily,cooldown_hours}')::int)
        end
      )
    ) order by p.name asc),
    '[]'::jsonb
  ) into v_playable
  from playable p;

  return jsonb_build_object(
    'pending_packs', v_pending,
    'playable_albums', v_playable
  );
end;
$function$;

notify pgrst, 'reload schema';
