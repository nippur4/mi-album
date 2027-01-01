// Mi Álbum de Figuritas — Edge Function: canjear QR de sobres
//
// Responsabilidad: parsear el token del QR, validar su firma HMAC con el
// qr_secret del álbum, y delegar la persistencia a fn_apply_qr_redeem
// (migración 0005).
//
// Contrato:
//   POST  body: { token: string }
//   200   { packs, next_available_at, joined, welcome_packs, special, album_id }
//   4xx   { error: string }

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { decodeQrToken } from '../_shared/qr.ts';
import { adminClient, CORS, getCallerId, jsonError, jsonOk, userClient } from '../_shared/http.ts';

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS });
  }
  if (req.method !== 'POST') {
    return jsonError('method_not_allowed', 405);
  }

  let token: string | undefined;
  try {
    const body = await req.json();
    token = body?.token;
  } catch {
    return jsonError('invalid_body', 400);
  }
  if (!token || typeof token !== 'string') {
    return jsonError('token_required', 400);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonError('auth_required', 401);
  }
  const callerId = await getCallerId(userClient(authHeader));
  if (!callerId) return jsonError('auth_required', 401);

  // Parsear el album_id del token sin validar firma todavía (necesitamos saber
  // qué álbum es para buscar su qr_secret). Después validamos.
  const albumIdGuess = peekAlbumId(token);
  if (!albumIdGuess) {
    return jsonError('invalid_token', 400);
  }

  // Service-role: para leer el álbum + su qr_secret (en la tabla aparte
  // album_qr_secrets, sin acceso para anon/authenticated).
  const adminSupabase = adminClient();

  const { data: album, error: albErr } = await adminSupabase
    .from('albums')
    .select('id, status')
    .eq('id', albumIdGuess)
    .maybeSingle();

  if (albErr) return jsonError(albErr.message, 500);
  if (!album) return jsonError('album_not_found', 404);
  if (album.status !== 'published') {
    return jsonError(`album_not_available_${album.status}`, 403);
  }

  const { data: secretRow, error: secErr } = await adminSupabase
    .from('album_qr_secrets')
    .select('qr_secret')
    .eq('album_id', album.id)
    .maybeSingle();

  if (secErr) return jsonError(secErr.message, 500);
  if (!secretRow?.qr_secret) return jsonError('qr_not_configured', 422);

  // Validar firma HMAC.
  const payload = await decodeQrToken(token, secretRow.qr_secret);
  if (!payload) return jsonError('invalid_signature', 401);
  if (payload.album_id !== album.id) return jsonError('token_album_mismatch', 400);

  // Con service_role: si el jugador pudiera llamarla, canjearía sin tener el QR.
  const { data: result, error: rpcErr } = await adminSupabase.rpc(
    'fn_apply_qr_redeem',
    {
      p_user: callerId,
      p_album_id: payload.album_id,
      // Va dentro de lo firmado: el jugador no puede convertir un QR en otro.
      p_special: payload.kind === 'special',
    },
  );

  if (rpcErr) {
    const status = rpcErr.code === 'P0097' ? 429
      : rpcErr.code === 'P0095' ? 403
      : rpcErr.code === 'P0096' ? 422
      : rpcErr.code === 'P0220' ? 422
      : rpcErr.code === 'P0082' ? 403
      : rpcErr.code === 'P0002' ? 404
      : 500;
    return jsonError(rpcErr.message, status);
  }

  return jsonOk({ ...result, album_id: payload.album_id });
});

// ---------------------------------------------------------------------------

// Intenta extraer album_id sin validar firma. Si el formato está mal, null.
// La validación real (HMAC) ocurre después.
function peekAlbumId(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  try {
    const payloadStr = atob(
      parts[0].replaceAll('-', '+').replaceAll('_', '/')
        + '='.repeat((4 - (parts[0].length % 4)) % 4),
    );
    const obj = JSON.parse(payloadStr);
    return typeof obj?.album_id === 'string' ? obj.album_id : null;
  } catch {
    return null;
  }
}
