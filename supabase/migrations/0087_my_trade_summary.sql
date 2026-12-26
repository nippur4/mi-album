-- fn_my_trade_summary: resumen de cambios de TODOS los álbumes que juega el
-- caller, para el selector de "Proponer cambio" (tab Cambios).
--
-- Por álbum: las reglas y el cupo que le queda (mismo jsonb que
-- fn_trade_limit_status) y cuántas coincidencias tiene.
--
--   - Reusa fn_album_matches con el mismo tope que la pantalla (100), así el
--     número del selector es el que después se ve en Coincidencias.
--   - Descuenta a los usuarios bloqueados: la pantalla los filtra en el cliente.
--   - Una sola llamada en vez de dos por álbum. Las coincidencias no se calculan
--     donde no se puede cambiar (cambios apagados o álbum no publicado).

create or replace function fn_my_trade_summary()
returns table (album_id uuid, trade_limit jsonb, matches int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = 'P0010';
  end if;

  return query
  select
    a.id,
    case when a.status = 'published'
      then fn_trade_limit_status(a.id)
      else jsonb_build_object('enabled', false, 'unlimited', true)
    end,
    case when a.status = 'published'
          and coalesce((a.trade_config ->> 'enabled')::boolean, true)
      then (
        select count(*)::int
          from fn_album_matches(a.id, 100) m
         where not exists (
           select 1 from user_blocks ub
            where ub.blocker_id = v_uid and ub.blocked_id = m.other_user_id
         )
      )
      else 0
    end
  from user_album_membership uam
  join albums a on a.id = uam.album_id
  where uam.user_id = v_uid and a.status <> 'archived';
end;
$$;

revoke execute on function fn_my_trade_summary() from public;
grant execute on function fn_my_trade_summary() to authenticated;

notify pgrst, 'reload schema';
