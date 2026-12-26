-- SEGURIDAD (sigue de 0089): borrar las versiones que podía llamar el cliente.
--
-- ⚠️ Aplicar DESPUÉS de deployar las Edge Functions open_pack y redeem_qr que
-- usan las versiones con p_user: si no, no se pueden abrir sobres ni canjear QR.

drop function if exists fn_apply_pack_open(uuid, uuid[]);
drop function if exists fn_apply_qr_redeem(uuid, text, timestamptz);

notify pgrst, 'reload schema';
