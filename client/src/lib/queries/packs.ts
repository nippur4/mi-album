// Wrapper sobre la Edge Function open_pack + helpers.

import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { callEdgeFunction } from '@/lib/edge';
import { supabase } from '@/lib/supabase';

export interface OpenedSticker {
  sticker_id: string;
  number: number;
  name: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  large_key: string;
  was_new: boolean;
}

export interface UnopenedPack {
  id: string;
  // Sobre especial: trae solo figuritas especiales.
  special: boolean;
}

// Trae el próximo pack sin abrir del user en un álbum: el más viejo, o primero
// los especiales si se piden (recién escaneó un QR especial).
export async function fetchNextUnopenedPack(
  albumId: string,
  specialFirst = false,
): Promise<UnopenedPack | null> {
  let query = supabase
    .from('packs')
    .select('id, special')
    .eq('album_id', albumId)
    .is('opened_at', null);
  if (specialFirst) query = query.order('special', { ascending: false });
  const { data } = await query
    .order('granted_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

export async function openPack(packId: string): Promise<OpenedSticker[]> {
  const body = await callEdgeFunction<{ stickers?: OpenedSticker[] }>('open_pack', {
    pack_id: packId,
  });
  return body.stickers ?? [];
}

// --- Sobres por publicidad (solo álbumes especiales, Android) ---------------

export interface AdPackStatus {
  enabled: boolean;   // false si el álbum no ofrece ads o no sos miembro
  used: number;       // ads usados hoy (global entre los álbumes con ads)
  remaining: number;
  limit: number;
}

export function useAdPackStatus(albumId: string | undefined, enabled = true) {
  const q = useQuery({
    queryKey: ['ad-packs', 'status', albumId],
    enabled: !!albumId && enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_ad_pack_status', {
        p_album_id: albumId!,
      });
      if (error) throw error;
      return data as unknown as AdPackStatus;
    },
  });
  return { adStatus: q.data ?? null, refetchAdStatus: q.refetch };
}

// El server valida elegibilidad + tope 2/día (fn_claim_ad_pack).
export async function claimAdPack(albumId: string) {
  return supabase.rpc('fn_claim_ad_pack', { p_album_id: albumId });
}

// Resumen batch para el tab Sobres: qué álbumes del caller ofrecen ads +
// el cupo global restante de hoy, en 1 solo round trip (evita N+1 por fila).
export interface AdPackSummary {
  albumIds: Set<string>;
  used: number;
  remaining: number;
  limit: number;
}

// Lo que se CACHEA: album_ids como ARRAY, no Set. Un Set NO sobrevive la
// serialización a disco del persister (PersistQueryClientProvider): se guarda
// como `{}` y al rehidratar en frío `albumIds.has()` queda undefined → crash
// "undefined is not a function" en PacksTab (bug real del tab Sobres). El Set se
// reconstruye en memoria con useMemo, nunca se persiste.
interface AdPackSummaryCache {
  albumIds: string[];
  used: number;
  remaining: number;
  limit: number;
}

export function useAdPackSummary(enabled = true) {
  const q = useQuery({
    queryKey: ['ad-packs', 'summary'],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<AdPackSummaryCache> => {
      const { data, error } = await supabase.rpc('fn_ad_pack_summary');
      if (error) throw error;
      const raw = data as unknown as {
        album_ids: string[];
        used: number;
        remaining: number;
        limit: number;
      };
      return {
        albumIds: raw.album_ids ?? [],
        used: raw.used,
        remaining: raw.remaining,
        limit: raw.limit,
      };
    },
  });
  // Reconstruimos el Set desde el array cacheado. Array.isArray protege el cache
  // viejo/roto (albumIds guardado como {}), que si no reventaría en new Set({}).
  const adSummary = useMemo<AdPackSummary | null>(() => {
    if (!q.data) return null;
    const ids = Array.isArray(q.data.albumIds) ? q.data.albumIds : [];
    return {
      albumIds: new Set(ids),
      used: q.data.used,
      remaining: q.data.remaining,
      limit: q.data.limit,
    };
  }, [q.data]);
  return { adSummary, refetchAdSummary: q.refetch };
}

export async function pasteSticker(stickerId: string) {
  return supabase.rpc('fn_paste_sticker', { p_sticker_id: stickerId });
}

// Mutation wrapper: al pegar, invalida el side data del álbum (colección y
// progreso cambiaron) + el listado de sobres pendientes por si el flujo
// venía desde /pack/open y ya no queda ninguno.
export function usePasteSticker(albumId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: pasteSticker,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['player-album', 'sidedata', albumId] });
      qc.invalidateQueries({ queryKey: ['albums', 'progress'] });
      // Pegar en el álbum de avatares puede desbloquear un avatar.
      qc.invalidateQueries({ queryKey: ['avatars', 'unlocks'] });
      // Y completar el álbum → logro de completado.
      qc.invalidateQueries({ queryKey: ['achievements'] });
    },
  });
}
