// Festejo de álbum completado: detecta el momento y avisa al popup global
// (components/album-completed-modal.tsx, montado en el layout raíz).
//
// Es global porque se puede pegar la última figurita desde tres pantallas (la
// vista del álbum, la figurita grande y la apertura de sobres) y el popup tiene
// que sobrevivir a la navegación entre ellas.

import { useSyncExternalStore } from 'react';

import { fetchAlbumRow } from '@/lib/queries/albums';
import { fetchPlayerSideData } from '@/lib/queries/player-album';
import { supabase } from '@/lib/supabase';

export interface CompletedAlbum {
  id: string;
  name: string;
  total: number;
  coverKey: string | null;
}

// Aire para que se vea la animación de pegar antes de taparla con el popup.
const PASTE_ANIM_MS = 800;

let current: CompletedAlbum | null = null;
const listeners = new Set<() => void>();
// Ya festejados en esta sesión (uid:álbum). "Pegar nuevas" de la apertura de
// sobres sigue disponible aunque la última ya se haya pegado desde la vista
// grande; sin esto el popup saldría dos veces.
const celebrated = new Set<string>();

function set(next: CompletedAlbum | null) {
  current = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useAlbumCelebration(): CompletedAlbum | null {
  return useSyncExternalStore(subscribe, () => current, () => null);
}

export const showAlbumCelebration = (album: CompletedAlbum) => set(album);
export const dismissAlbumCelebration = () => set(null);

// Llamar DESPUÉS de pegar con éxito y de invalidar el side data del álbum. Solo
// se llega al total pegando la última (una pegada nunca se despega), así que
// alcanza con mirar el estado posterior. Nunca lanza: es un festejo, no puede
// romper el pegado.
export async function celebrateIfCompleted(albumId: string): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    const uid = data.session?.user.id;
    if (!uid || celebrated.has(`${uid}:${albumId}`)) return;

    const [album, side] = await Promise.all([
      fetchAlbumRow(albumId),
      fetchPlayerSideData(albumId, uid),
    ]);
    if (!album || album.total_stickers <= 0) return;
    const pasted = side.collection.filter((e) => e.pasted).length;
    if (pasted < album.total_stickers || celebrated.has(`${uid}:${albumId}`)) return;

    celebrated.add(`${uid}:${albumId}`);
    setTimeout(
      () =>
        showAlbumCelebration({
          id: album.id,
          name: album.name,
          total: album.total_stickers,
          coverKey: album.cover_large_key ?? album.cover_thumb_key,
        }),
      PASTE_ANIM_MS,
    );
  } catch {
    // Sin red para confirmar: no hay festejo, el pegado ya quedó hecho.
  }
}
