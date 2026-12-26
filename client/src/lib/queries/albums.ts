// Queries y mutations sobre la tabla albums.
//
// Convención del proyecto:
//   - LECTURAS van directo a supabase.from() (RLS filtra por owner/membership).
//   - MUTACIONES pasan por supabase.rpc() (las RPC tienen toda la lógica + gates).
//
// Todos los hooks de lectura usan @tanstack/react-query — se comparten
// resultados entre callers del mismo queryKey (dedup), cache con staleTime,
// refetch on window focus, e invalidación selectiva desde mutations.

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/auth';
import { toAppError, type AppError } from '@/lib/errors';
import { qk, queryClient } from '@/lib/query-client';
import type { Database } from '@/lib/database.types';

export type Album = Database['public']['Tables']['albums']['Row'];
export type Sticker = Database['public']['Tables']['stickers']['Row'];

// Primer número de figurita del álbum. Casi siempre 1; el álbum especial de
// 1001 figuritas usa 0 (números 0..1000) — ver migración 0041.
export function albumNumberStart(album: Album): number {
  return album.number_start ?? 1;
}

export interface AlbumProgress {
  album_id: string;
  total_stickers: number;
  stickers_loaded: number;
  my_pasted_count: number;
}

// Devuelve un map albumId → progress. Como es data batch, empty ids devuelve
// mapa vacío sin llamar al server. Compat con la API anterior (progress,
// refetch) para los callers actuales.
export function useAlbumsProgress(ids: string[]) {
  const q = useQuery({
    queryKey: qk.albums.progress(ids),
    enabled: ids.length > 0,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('fn_album_progress', { p_album_ids: ids });
      if (error) throw toAppError(error);
      const map: Record<string, AlbumProgress> = {};
      for (const row of (data ?? []) as AlbumProgress[]) {
        map[row.album_id] = row;
      }
      return map;
    },
  });
  return { progress: q.data ?? {}, refetch: q.refetch };
}

// Los listados del Home (owned + joined + públicos) salen de useHomeBundle
// (lib/queries/home.ts). Los hooks individuales que hacían esas queries por
// separado (usePublicAlbums, useMyMemberAlbums) se eliminaron al quedar sin
// callers.

// Los álbumes que el usuario actual creó (es decir, donde es owner).
// includeHidden=true trae también los que el owner archivó (owner_hidden=true).
// Se usa en el tab "Gestionar" cuando el toggle "mostrar archivados" está activo.
export function useMyOwnedAlbums(options?: { includeHidden?: boolean }) {
  const includeHidden = options?.includeHidden ?? false;
  const { session } = useSession();
  const ownerId = session?.user.id;

  const q = useQuery({
    queryKey: [...qk.albums.owned({ includeHidden }), ownerId ?? 'anon'] as const,
    enabled: !!ownerId,
    queryFn: async () => {
      let query = supabase
        .from('albums')
        .select('*')
        .eq('owner_id', ownerId!)
        .neq('status', 'archived');
      if (!includeHidden) query = query.eq('owner_hidden', false);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw toAppError(error);
      return (data ?? []) as Album[];
    },
  });
  return {
    albums: q.data ?? [],
    isLoading: q.isLoading,
    isRefetching: q.isRefetching,
    error: (q.error as AppError | null) ?? null,
    refetch: q.refetch,
  };
}

// ¿El caller es miembro de este álbum? Lee su propia fila de membership
// (RLS membership_select_own). Se usa en la vista user para distinguir
// "miembro jugando" de "visitante de un álbum público" (que ve el CTA Unirme).
export function useIsMember(albumId: string | undefined) {
  const { session } = useSession();
  const uid = session?.user.id;
  const q = useQuery({
    queryKey: ['albums', 'membership', albumId, uid ?? 'anon'] as const,
    enabled: !!uid && !!albumId,
    staleTime: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_album_membership')
        .select('album_id')
        .eq('album_id', albumId!)
        .eq('user_id', uid!)
        .maybeSingle();
      if (error) throw toAppError(error);
      return !!data;
    },
  });
  return { isMember: q.data ?? false, isLoading: q.isLoading, refetch: q.refetch };
}

// Detalle de un álbum: el album + sus stickers cargados (por número).
//
// El grueso del payload son los stickers (hasta 1001 filas con sus keys de
// imagen en el álbum especial). Una vez publicado, el contenido del álbum es
// INMUTABLE (decisión #11): ni las figuritas ni sus keys de imagen vuelven a
// cambiar — solo el estado de colección del jugador (pegada/repes), que vive
// aparte en `fn_player_album_sidedata`. Por eso, para un álbum no-draft
// congelamos el cache (`staleTime: Infinity`): abrir un álbum que ya estás
// jugando NO vuelve a bajar la grilla entera. El `useFocusRefetchStale` del
// router respeta este staleTime, así que "volver" al álbum es gratis.
//   - Draft: el owner lo está editando → 30s (que refresque al enfocar).
//   - Cualquier mutación del owner (editar hojas/nombre/etc.) llama refetch()
//     directo, que IGNORA staleTime → sus cambios se ven al instante igual.
// El gcTime largo (24h, default global) + la persistencia en disco hacen que
// la grilla sobreviva la navegación entre pantallas Y el arranque en frío.
export function useAlbumDetail(id: string | undefined) {
  const q = useQuery({
    queryKey: qk.albums.detail(id),
    enabled: !!id,
    staleTime: (query) =>
      query.state.data?.album && query.state.data.album.status !== 'draft'
        ? Infinity
        : 30_000,
    queryFn: async () => {
      const [albumRes, stickersRes] = await Promise.all([
        supabase.from('albums').select('*').eq('id', id!).maybeSingle(),
        supabase.from('stickers').select('*').eq('album_id', id!).order('number', { ascending: true }),
      ]);
      if (albumRes.error) throw toAppError(albumRes.error);
      if (stickersRes.error) throw toAppError(stickersRes.error);
      return {
        album: (albumRes.data ?? null) as Album | null,
        stickers: (stickersRes.data ?? []) as Sticker[],
      };
    },
  });
  return {
    album: q.data?.album ?? null,
    stickers: q.data?.stickers ?? [],
    isLoading: q.isLoading,
    error: (q.error as AppError | null) ?? null,
    refetch: q.refetch,
  };
}

// Solo la fila del álbum (sin stickers). Para pantallas que necesitan los
// metadatos del álbum (nombre, pack_config, keys del sobre) pero NO la grilla
// completa — ej. /pack/open, que solo pinta el sobre. useAlbumDetail traía
// además TODOS los stickers (1001 en el álbum especial), un costo inútil ahí.
// Si el detail ya está cacheado (venís de la vista del álbum) lo reusamos como
// initialData: cero fetch. Si no (venís del tab Sobres), es 1 fila liviana.
// Misma fila fuera de un componente: usa el cache si está fresco.
export function fetchAlbumRow(id: string): Promise<Album | null> {
  return queryClient.fetchQuery({
    queryKey: ['albums', 'row', id] as const,
    staleTime: 60_000,
    queryFn: () => loadAlbumRow(id),
  });
}

async function loadAlbumRow(id: string): Promise<Album | null> {
  const { data, error } = await supabase.from('albums').select('*').eq('id', id).maybeSingle();
  if (error) throw toAppError(error);
  return (data ?? null) as Album | null;
}

export function useAlbumRow(id: string | undefined) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ['albums', 'row', id] as const,
    enabled: !!id,
    staleTime: 60_000,
    initialData: () => {
      const detail = qc.getQueryData<{ album: Album | null }>(qk.albums.detail(id));
      return detail?.album ?? undefined;
    },
    queryFn: () => loadAlbumRow(id!),
  });
  return { album: q.data ?? null, isLoading: q.isLoading, refetch: q.refetch };
}

// ============================================================================
// Mutations
// ============================================================================
//
// Los helpers `createAlbum`/`updateAlbumContent`/etc son funciones sueltas
// (sin hook) para que los callers en formularios usen el mismo await pattern.
// Después de mutar, cada caller refresca lo que le toca: `refetch()` del
// detalle (ignora staleTime) o `qc.invalidateQueries` del listado que cambió.

export async function createAlbum(name: string, totalStickers: number) {
  return supabase.rpc('fn_create_album', {
    p_name: name,
    p_total_stickers: totalStickers,
  });
}

export interface UpdateAlbumContentPatch {
  name?: string;
  total_stickers?: number;
  cover_thumb_key?: string;
  cover_large_key?: string;
  pack_thumb_key?: string;
  pack_large_key?: string;
}

export async function updateAlbumContent(albumId: string, patch: UpdateAlbumContentPatch) {
  // undefined omite el param en el POST → el default null del RPC aplica
  // ("no tocar"). Mismo comportamiento que pasar null, sin pelear con los
  // tipos generados (que marcan los params con default como opcionales).
  return supabase.rpc('fn_update_album_content', {
    p_album_id: albumId,
    p_name: patch.name ?? undefined,
    p_total_stickers: patch.total_stickers ?? undefined,
    p_cover_thumb_key: patch.cover_thumb_key ?? undefined,
    p_cover_large_key: patch.cover_large_key ?? undefined,
    p_pack_thumb_key: patch.pack_thumb_key ?? undefined,
    p_pack_large_key: patch.pack_large_key ?? undefined,
  });
}

export async function publishAlbum(albumId: string) {
  return supabase.rpc('fn_publish_album', { p_album_id: albumId });
}

// Solicitar / retirar que el álbum sea público (owner de un álbum publicado).
// El admin aprueba desde el panel (fn_set_album_public). Ver migración 0074.
export async function requestAlbumPublic(albumId: string, note: string) {
  return supabase.rpc('fn_request_album_public', {
    p_album_id: albumId,
    p_note: note,
  });
}
export async function cancelAlbumPublicRequest(albumId: string) {
  return supabase.rpc('fn_cancel_album_public_request', { p_album_id: albumId });
}

// Archivar/des-archivar como owner (setea albums.owner_hidden).
// Los jugadores no ven diferencia — siguen abriendo sobres y pegando normal.
export async function archiveAlbumByOwner(albumId: string) {
  return supabase.rpc('fn_archive_album_by_owner', { p_album_id: albumId });
}
export async function unarchiveAlbumByOwner(albumId: string) {
  return supabase.rpc('fn_unarchive_album_by_owner', { p_album_id: albumId });
}

// El owner free elige cuál de sus álbumes queda activo (migr. 0084). Al vencer
// el Pro, los gates conservan el publicado más viejo y pausan el resto; esto
// deja mover esa elección. Solo aplica a los pausados POR LA BAJA — los que el
// owner cerró a mano (retired_at) se reactivan con unarchiveAlbumByOwner.
export async function setFreeActiveAlbum(albumId: string) {
  return supabase.rpc('fn_set_free_active_album', { p_album_id: albumId });
}

// Pausado por la baja de Pro (reactivable eligiéndolo) vs. cerrado por el
// owner (retired_at, se reactiva desarchivando). Los dos son `read_only`, y
// confundirlos fue el bug que arregló la 0080 — por eso el helper.
export function isPausedByDowngrade(album: Pick<Album, 'status' | 'retired_at'>): boolean {
  return album.status === 'read_only' && album.retired_at == null;
}

// Álbumes que NUNCA se pueden eliminar (curados por admin). El botón se oculta
// en el cliente y el server igual rechaza con P0201. Ver migraciones 0046/0058.
export const PROTECTED_ALBUM_IDS = new Set<string>([
  '55fce726-d398-491f-9a92-06ee2e6c8d96', // histórico, sin identificar
  '29a1fa90-85b3-48fc-b452-2b7f64bd327b', // avatares
  'ecbf4497-e5d7-4732-88a2-75f7b39a2749', // 0..1000 (1001 figuritas)
  'd1227449-f10c-41e6-8483-5bef42b9fb0a', // dinosaurios
]);

// Eliminar/retirar el álbum (RPC fn_delete_album). El server decide:
//   - Sin otros jugadores → hard delete (exige confirmEmail == JWT). data='deleted'.
//   - Con jugadores → RETIRA (read_only + owner_hidden, reversible), conservando
//     todo lo de los jugadores. Ignora el email. data='retired'.
export async function deleteAlbum(albumId: string, confirmEmail: string) {
  return supabase.rpc('fn_delete_album', {
    p_album_id: albumId,
    p_confirm_email: confirmEmail,
  });
}

// Conteo de OTROS jugadores del álbum (owner-only). Lo usa el modal de eliminar
// para mostrar el copy correcto (retirar vs borrar) antes de actuar.
export async function albumPlayerCount(albumId: string) {
  return supabase.rpc('fn_album_player_count', { p_album_id: albumId });
}

// Ocultar/des-ocultar como jugador (setea user_album_membership.hidden).
// Solo afecta la UI de ese jugador; otros no ven diferencia.
export async function hideAlbumByPlayer(albumId: string) {
  return supabase.rpc('fn_hide_album_by_player', { p_album_id: albumId });
}
export async function unhideAlbumByPlayer(albumId: string) {
  return supabase.rpc('fn_unhide_album_by_player', { p_album_id: albumId });
}

// Unirse a un álbum por código. Acepta el código solo o el deep link completo.
export async function joinAlbumByCode(rawInput: string) {
  const code = extractShareCode(rawInput);
  if (!code) return { data: null, error: { code: 'P0080', message: 'share_code_required' } as any };
  return supabase.rpc('fn_join_album', { p_share_code: code });
}

// Dominio público de la app web (Cloudflare Pages). Si algún día migramos a
// dominio propio, actualizar acá — es la única fuente del link de invitación.
export const WEB_APP_URL = 'https://mi-album.pages.dev';

// Link de invitación para compartir. SIEMPRE https: los custom schemes
// (mialbum://) no se vuelven clickeables en WhatsApp/Telegram/etc. La ruta
// /join/<code> existe en la app web y extractShareCode también la parsea.
export function joinLinkFor(code: string): string {
  return `${WEB_APP_URL}/join/${code}`;
}

function extractShareCode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // mialbum://join/CODE  or  https://.../join/CODE
  const m = trimmed.match(/(?:join\/)([A-Z0-9]+)/i);
  if (m) return m[1].toUpperCase();
  // Código suelto: chars válidos del alfabeto definido en fn_gen_share_code
  if (/^[A-Z0-9]+$/i.test(trimmed)) return trimmed.toUpperCase();
  return null;
}

