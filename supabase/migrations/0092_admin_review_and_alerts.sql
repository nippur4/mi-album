-- Admin: revisar cualquier álbum y enterarse de lo que necesita atención.
--
-- 1. fn_admin_album_review: el álbum con todas sus figuritas. "Ver álbum" fallaba
--    en los privados ajenos (albums_select no contempla al admin) y en los
--    públicos mostraba la vista de jugador, con siluetas. Va por RPC y no
--    abriendo la RLS para no cambiar qué ve el admin en el resto de la app.
-- 2. fn_admin_pending_counts: el numerito del avatar y del panel.
-- 3. _fn_notify_admins + push cuando reportan un álbum o piden ser público.
-- 4. fn_report_album: volver a reportar un álbum ya resuelto lo reabre. Antes
--    actualizaba la fila sin limpiar resolved_at y el reporte nunca aparecía.

-- ============================================================================
-- 1. Revisión de un álbum
-- ============================================================================

create or replace function fn_admin_album_review(p_album_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_is_admin boolean;
  v_result jsonb;
begin
  select is_admin into v_is_admin from profiles where id = auth.uid();
  if not coalesce(v_is_admin, false) then
    raise exception 'admin_required' using errcode = 'P0070';
  end if;

  select jsonb_build_object(
    'id', a.id,
    'name', a.name,
    'status', a.status,
    'owner_name', p.display_name,
    'is_public', a.is_public,
    'blocked_at', a.blocked_at,
    'total_stickers', a.total_stickers,
    'cover_thumb_key', a.cover_thumb_key,
    'pack_thumb_key', a.pack_thumb_key,
    'member_count', (select count(*) from user_album_membership m where m.album_id = a.id),
    'stickers', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', s.id, 'number', s.number, 'name', s.name, 'rarity', s.rarity,
          'thumb_key', s.thumb_key, 'large_key', s.large_key
        ) order by s.number
      )
      from stickers s where s.album_id = a.id
    ), '[]'::jsonb)
  )
  into v_result
  from albums a
  left join profiles p on p.id = a.owner_id
  where a.id = p_album_id;

  if v_result is null then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;
  return v_result;
end;
$$;

-- ============================================================================
-- 2. Pendientes. Mismos criterios que las listas del panel (que dejan afuera los
--    álbumes sin dueño y los archivados): si no, el numerito no bajaría nunca.
-- ============================================================================

create or replace function fn_admin_pending_counts()
returns table(reports integer, public_requests integer)
language plpgsql stable security definer set search_path = public as $$
declare
  v_is_admin boolean;
begin
  select p.is_admin into v_is_admin from profiles p where p.id = auth.uid();
  if not coalesce(v_is_admin, false) then
    raise exception 'admin_required' using errcode = 'P0070';
  end if;
  return query
  select
    (select count(distinct r.album_id)::int
       from album_reports r join albums a on a.id = r.album_id
      where r.resolved_at is null and a.owner_id is not null),
    (select count(*)::int
       from albums a
      where a.public_requested_at is not null and a.is_public = false
        and a.status <> 'archived' and a.owner_id is not null);
end;
$$;

-- ============================================================================
-- 3. Push a los admins (interna; _send_push nunca lanza)
-- ============================================================================

create or replace function _fn_notify_admins(p_title text, p_body text, p_data jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_admin uuid;
begin
  for v_admin in select id from profiles where is_admin loop
    perform _send_push(v_admin, p_title, p_body, p_data);
  end loop;
end;
$$;
revoke execute on function _fn_notify_admins(text, text, jsonb) from public, anon, authenticated;

-- ============================================================================
-- 4. fn_report_album (recrea la 0072)
-- ============================================================================

create or replace function fn_report_album(
  p_album uuid, p_reason text, p_details text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_name text;
  v_had_open boolean;
begin
  if v_uid is null then raise exception 'auth_required' using errcode = 'P0010'; end if;
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'reason_required' using errcode = 'P0301';
  end if;
  select name into v_name from albums where id = p_album;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0303';
  end if;

  select exists (
    select 1 from album_reports where album_id = p_album and resolved_at is null
  ) into v_had_open;

  insert into album_reports (album_id, reporter_id, reason, details)
  values (p_album, v_uid, p_reason, nullif(trim(p_details), ''))
  on conflict (album_id, reporter_id) do update
    set reason = excluded.reason, details = excluded.details, created_at = now(),
        resolved_at = null;

  -- Un aviso por álbum hasta que se resuelva, no uno por reporte.
  if not v_had_open then
    perform _fn_notify_admins(
      'Reportaron un álbum',
      format('"%s": %s', v_name, p_reason),
      jsonb_build_object('kind', 'admin_report', 'album_id', p_album)
    );
  end if;
end $$;

-- ============================================================================
-- 5. fn_request_album_public (recrea la 0075)
-- ============================================================================

create or replace function fn_request_album_public(p_album_id uuid, p_note text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_owner uuid;
  v_status album_status;
  v_is_public boolean;
  v_name text;
  v_requested_at timestamptz;
begin
  select owner_id, status, is_public, name, public_requested_at
    into v_owner, v_status, v_is_public, v_name, v_requested_at
    from albums where id = p_album_id;
  if not found then
    raise exception 'album_not_found' using errcode = 'P0002';
  end if;
  if v_owner <> auth.uid() then
    raise exception 'not_album_owner' using errcode = 'P0003';
  end if;
  if v_status <> 'published' then
    raise exception 'album_not_published' using errcode = 'P0071';
  end if;
  if coalesce(v_is_public, false) then
    raise exception 'album_already_public' using errcode = 'P0072';
  end if;
  if coalesce(trim(p_note), '') = '' then
    raise exception 'public_reason_required' using errcode = 'P0074';
  end if;

  update albums
    set public_requested_at = now(),
        public_request_note = trim(p_note)
    where id = p_album_id;

  if v_requested_at is null then
    perform _fn_notify_admins(
      'Piden ser público',
      format('"%s" quiere aparecer en los álbumes públicos.', v_name),
      jsonb_build_object('kind', 'admin_public_request', 'album_id', p_album_id)
    );
  end if;
end;
$$;

-- ============================================================================
-- Grants (las nuevas nacen cerradas desde la 0089)
-- ============================================================================

grant execute on function fn_admin_album_review(uuid) to authenticated;
grant execute on function fn_admin_pending_counts() to authenticated;
grant execute on function fn_report_album(uuid, text, text) to authenticated;
grant execute on function fn_request_album_public(uuid, text) to authenticated;

notify pgrst, 'reload schema';
