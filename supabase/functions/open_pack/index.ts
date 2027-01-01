// Mi Álbum de Figuritas — Edge Function: abrir sobre
//
// Responsabilidad: sortear los stickers de un sobre y delegar la persistencia
// a la RPC fn_apply_pack_open (migración 0004). La lógica de aleatoriedad
// vive acá para que sea fácil versionarla.
//
// Contrato:
//   POST  body: { pack_id: string }
//   200   { stickers: [{ sticker_id, number, name, rarity, large_key, was_new }] }
//   4xx   { error: string }

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { adminClient, CORS, getCallerId, jsonError, jsonOk, userClient } from '../_shared/http.ts';

type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

// Modelo "caja de figuritas": cada figurita entra a la caja con N copias según
// su rareza. Sortear un pick = agarrar una copia al azar de la caja.
// Con estos pesos, en un álbum bien poblado (proporcional a los ratios), el
// pack se siente:
//   ~80% comunes, ~14% raras, ~4% épicas, ~0.7% legendarias.
// Cada legendaria específica es rara pero conseguible (~2 meses con daily
// para un álbum realista de 100 figuritas con 2 legendarias).
//
// Si el owner desbalancea el álbum (ej. muchas comunes vs pocas legendarias),
// el resultado degrada de forma natural: hay menos "copias" de la rareza
// escasa relativa a las abundantes, entonces sale menos. Sin dominar el pack
// como pasaba con el algoritmo anterior (peso-por-rareza total).
const STICKER_WEIGHTS: Record<Rarity, number> = {
  common: 40,
  rare: 25,
  epic: 18,
  legendary: 12,
};

const DEFAULT_PACK_SIZE = 5;
const PACK_SIZE_MIN = 1;
const PACK_SIZE_MAX = 10;

interface Sticker {
  id: string;
  number: number;
  name: string;
  rarity: Rarity;
  large_key: string;
  qr_only: boolean;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS });
  }
  if (req.method !== 'POST') {
    return jsonError('method_not_allowed', 405);
  }

  let pack_id: string | undefined;
  try {
    const body = await req.json();
    pack_id = body?.pack_id;
  } catch {
    return jsonError('invalid_body', 400);
  }
  if (!pack_id || typeof pack_id !== 'string') {
    return jsonError('pack_id_required', 400);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonError('auth_required', 401);
  }

  const supabase = userClient(authHeader);
  const callerId = await getCallerId(supabase);
  if (!callerId) return jsonError('auth_required', 401);

  // 1. Cargar el pack (RLS asegura que sea del caller).
  const { data: pack, error: packErr } = await supabase
    .from('packs')
    .select('id, album_id, opened_at, special')
    .eq('id', pack_id)
    .maybeSingle();

  if (packErr) return jsonError(packErr.message, 500);
  if (!pack) return jsonError('pack_not_found', 404);
  if (pack.opened_at) return jsonError('pack_already_opened', 409);

  // 2. Validar status del álbum y leer pack_config.
  const { data: album, error: albErr } = await supabase
    .from('albums')
    .select('status, pack_config')
    .eq('id', pack.album_id)
    .maybeSingle();

  if (albErr) return jsonError(albErr.message, 500);
  if (!album) return jsonError('album_not_found', 404);
  if (album.status !== 'published') {
    return jsonError(`album_not_available_${album.status}`, 403);
  }

  // 3. Cargar todos los stickers del álbum.
  const { data: stickers, error: stkErr } = await supabase
    .from('stickers')
    .select('id, number, name, rarity, large_key, qr_only')
    .eq('album_id', pack.album_id);

  if (stkErr) return jsonError(stkErr.message, 500);
  if (!stickers || stickers.length === 0) {
    return jsonError('no_stickers_in_album', 422);
  }

  // 4. Sortear N stickers ÚNICOS dentro del sobre: sampling ponderado por
  //    rareza pero SIN reemplazo, así una misma figurita no se repite en el
  //    mismo sobre. Si el álbum tuviera menos figuritas que el tamaño del sobre,
  //    se entregan tantas únicas como haya.
  //    Los sobres especiales sortean solo entre las especiales; el resto, solo
  //    entre las normales.
  const { pool, size } = poolFor(stickers as Sticker[], pack.special === true, album.pack_config);
  if (pool.length === 0) return jsonError('no_stickers_in_album', 422);
  const picked = pickPack(pool, size);

  // 5. Persistir transaccionalmente vía RPC. Con service_role: si el jugador
  //    pudiera llamarla, elegiría qué figuritas le tocan. La RPC igual valida
  //    que el sobre sea de p_user.
  const { data: applied, error: applyErr } = await adminClient().rpc(
    'fn_apply_pack_open',
    {
      p_user: callerId,
      p_pack_id: pack_id,
      p_sticker_ids: picked.map((s) => s.id),
    },
  );

  if (applyErr) {
    // Errores de negocio del RPC vienen con SQLSTATE P00XX y mensaje legible.
    const status = applyErr.code === 'P0103' ? 409
      : applyErr.code === 'P0102' ? 403
      : applyErr.code === 'P0101' ? 404
      : 500;
    return jsonError(applyErr.message, status);
  }

  // 6. Merge: combinar info del sticker con was_new del RPC (en orden).
  const appliedArr = applied as Array<{ sticker_id: string; was_new: boolean }>;
  const result = picked.map((s, i) => ({
    sticker_id: s.id,
    number: s.number,
    name: s.name,
    rarity: s.rarity,
    large_key: s.large_key,
    was_new: appliedArr[i].was_new,
  }));

  return jsonOk({ stickers: result });
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Entre qué figuritas se sortea y cuántas trae el sobre. Si un sobre especial no
// encuentra especiales es que el dueño las liberó recién: se abre como común.
function poolFor(
  stickers: Sticker[],
  special: boolean,
  // deno-lint-ignore no-explicit-any
  packConfig: any,
): { pool: Sticker[]; size: number } {
  if (special) {
    const pool = stickers.filter((s) => s.qr_only);
    if (pool.length > 0) return { pool, size: clampPackSize(packConfig?.special?.pack_size ?? 1) };
  }
  return {
    pool: stickers.filter((s) => !s.qr_only),
    size: clampPackSize(packConfig?.pack_size),
  };
}

function clampPackSize(configured: unknown): number {
  if (typeof configured !== 'number' || !Number.isFinite(configured)) {
    return DEFAULT_PACK_SIZE;
  }
  const n = Math.floor(configured);
  if (n < PACK_SIZE_MIN) return PACK_SIZE_MIN;
  if (n > PACK_SIZE_MAX) return PACK_SIZE_MAX;
  return n;
}

// Arma el sobre eligiendo `count` figuritas ÚNICAS. En cada extracción sortea
// ponderado por rareza y RETIRA la elegida del pool, para que no pueda volver a
// salir en el mismo sobre (weighted sampling sin reemplazo). Modelo "caja de
// figuritas" pero sacando de a una sin reponer.
function pickPack(stickers: Sticker[], count: number): Sticker[] {
  const pool = stickers.slice();
  const n = Math.min(count, pool.length);
  const out: Sticker[] = [];
  for (let i = 0; i < n; i++) {
    const idx = pickWeightedIndex(pool);
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}

function pickWeightedIndex(stickers: Sticker[]): number {
  let total = 0;
  for (const s of stickers) total += STICKER_WEIGHTS[s.rarity];

  let r = Math.random() * total;
  for (let i = 0; i < stickers.length; i++) {
    r -= STICKER_WEIGHTS[stickers[i].rarity];
    if (r <= 0) return i;
  }
  // Fallback numérico: por floating-point puede que r > 0 al final.
  return stickers.length - 1;
}
