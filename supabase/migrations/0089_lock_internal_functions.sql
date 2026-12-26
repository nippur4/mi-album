-- SEGURIDAD: cerrar lo que quedó expuesto por la API a cualquiera con la anon key.
--
-- 1. Funciones internas (dar sobres, activar Pro, mandar push...). Las
--    migraciones hacían `revoke execute ... from public`, pero Supabase además
--    le da EXECUTE directo a anon y authenticated por default privileges: ese
--    revoke no los toca. Hay que nombrarlos siempre.
-- 2. profiles.is_admin: la policy profiles_update_own (0001) dejaba que
--    cualquiera editara TODA su fila, incluida esa columna. La app nunca
--    escribe tablas directo (todo va por RPC), así que se corta la escritura
--    directa en todas.
-- 3. Abrir sobre y canjear QR: las RPC recibían del cliente las figuritas
--    sorteadas / un QR ya "validado". Las versiones nuevas reciben el usuario y
--    solo las puede llamar service_role (la Edge Function, que sortea y valida).
--    Las viejas se borran en 0090, DESPUÉS de deployar open_pack y redeem_qr.

-- ============================================================================
-- 1. Funciones internas: solo postgres (cron, triggers y otras funciones
--    definer) y service_role
-- ============================================================================

do $$
declare
  f regprocedure;
  v_count int := 0;
begin
  for f in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in (
         '_cron_notify_daily_available', '_fn_ad_albums', '_fn_ad_packs_today',
         '_fn_album_completed', '_fn_daily_interval', '_send_push',
         '_tg_reset_daily_notified', 'fn_assert_owner', 'fn_count_active_albums',
         'fn_enforce_expired_subscriptions', 'fn_enforce_subscription_gates',
         'fn_gen_share_code', 'fn_grant_packs', 'fn_handle_new_user', 'fn_is_pro',
         'fn_subscription_upsert', 'fn_trade_limit_reached', 'rls_auto_enable'
       )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    v_count := v_count + 1;
  end loop;
  if v_count < 18 then
    raise exception 'se esperaban 18 funciones internas, hay %', v_count;
  end if;
end $$;

grant execute on function fn_subscription_upsert(
  uuid, subscription_plan, subscription_status, subscription_store, text, timestamptz, text
) to service_role;

-- Las funciones nuevas nacen cerradas: la que use la app necesita su
-- `grant execute ... to authenticated` explícito (ya era la costumbre).
alter default privileges for role postgres revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;

-- ============================================================================
-- 2. Tablas: solo lectura (filtrada por RLS) desde la API
-- ============================================================================

revoke insert, update, delete, truncate, references, trigger
  on all tables in schema public from anon, authenticated;
drop policy if exists profiles_update_own on profiles;

-- ============================================================================
-- 3. Versiones server-only de abrir sobre y canjear QR (cuerpo vigente, solo
--    cambia de dónde sale el usuario)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fn_apply_pack_open(p_user uuid, p_pack_id uuid, p_sticker_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := p_user;
  v_pack packs;
  v_result jsonb := '[]'::jsonb;
  v_sticker_id uuid;
  v_was_new boolean;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;
  if p_sticker_ids is null or array_length(p_sticker_ids, 1) is null then
    raise exception 'no_stickers' using errcode = 'P0100';
  end if;

  -- FOR UPDATE serializa requests concurrentes sobre el mismo pack
  select * into v_pack from packs where id = p_pack_id for update;
  if not found then
    raise exception 'pack_not_found' using errcode = 'P0101';
  end if;
  if v_pack.user_id <> v_uid then
    raise exception 'not_pack_owner' using errcode = 'P0102';
  end if;
  if v_pack.opened_at is not null then
    raise exception 'pack_already_opened' using errcode = 'P0103';
  end if;

  update packs
    set opened_at = now(),
        contents = to_jsonb(p_sticker_ids)
    where id = p_pack_id;

  foreach v_sticker_id in array p_sticker_ids loop
    -- xmax = 0 → la fila fue INSERT (no había antes). Es el patrón estándar
    -- para distinguir insert vs update dentro de un upsert.
    insert into user_collection (user_id, sticker_id, quantity)
    values (v_uid, v_sticker_id, 1)
    on conflict (user_id, sticker_id) do update
      set quantity = user_collection.quantity + 1,
          last_obtained_at = now()
    returning (xmax = 0) into v_was_new;

    v_result := v_result || jsonb_build_object(
      'sticker_id', v_sticker_id,
      'was_new', v_was_new
    );
  end loop;

  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.fn_apply_qr_redeem(p_user uuid, p_album_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := p_user;
  v_album albums;
  v_member user_album_membership;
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

  select * into v_album from albums where id = p_album_id;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;
  if v_album.status <> 'published' then
    raise exception 'album_not_available_%', v_album.status using errcode = 'P0082';
  end if;

  -- NOTA: el owner ahora puede escanear su propio QR (Fase 10 del web plan).
  -- Antes rechazaba con P0095; el check quedó eliminado deliberadamente.

  v_qr_enabled := coalesce((v_album.pack_config #>> '{qr,enabled}')::boolean, false);
  if not v_qr_enabled then
    raise exception 'qr_not_enabled' using errcode = 'P0096';
  end if;

  v_count          := coalesce((v_album.pack_config #>> '{qr,count}')::int, 3);
  v_cooldown_hours := coalesce((v_album.pack_config #>> '{qr,cooldown_hours}')::int, 24);

  select * into v_member from user_album_membership
    where user_id = v_uid and album_id = p_album_id;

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

  if v_member.last_qr_redeem_at is not null then
    v_next_available := v_member.last_qr_redeem_at + make_interval(hours => v_cooldown_hours);
    if v_next_available > now() then
      raise exception 'qr_on_cooldown_until_%',
        to_char(v_next_available at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
        using errcode = 'P0097';
    end if;
  end if;

  perform fn_grant_packs(v_uid, p_album_id, 'qr', v_count);

  update user_album_membership
    set last_qr_redeem_at = now()
    where user_id = v_uid and album_id = p_album_id;

  return jsonb_build_object(
    'packs', v_count,
    'next_available_at', now() + make_interval(hours => v_cooldown_hours),
    'joined', v_joined,
    'welcome_packs', v_welcome_granted_now
  );
end;
$function$;

revoke execute on function fn_apply_pack_open(uuid, uuid, uuid[]) from public, anon, authenticated;
revoke execute on function fn_apply_qr_redeem(uuid, uuid) from public, anon, authenticated;
grant execute on function fn_apply_pack_open(uuid, uuid, uuid[]) to service_role;
grant execute on function fn_apply_qr_redeem(uuid, uuid) to service_role;

notify pgrst, 'reload schema';
