// Descarga del PDF con sus avisos (límite semanal, propaganda sin terminar,
// error). La usan la vista del owner y la del jugador; cada una decide qué
// figuritas pasa.

import { useState } from 'react';

import { Alert } from '@/lib/alert';
import { downloadAlbumPdf } from '@/lib/album-pdf';
import { useSession } from '@/lib/auth';
import { nextDownloadLabel } from '@/lib/download-limit';
import { errorMessage } from '@/lib/errors';
import type { Album, Sticker } from '@/lib/queries/albums';

export function useAlbumDownload(album: Album) {
  const { session } = useSession();
  const [downloading, setDownloading] = useState(false);

  async function download(stickers: Sticker[], subtitle: string) {
    if (downloading) return;
    setDownloading(true);
    try {
      const res = await downloadAlbumPdf({
        album,
        stickers,
        subtitle,
        userId: session?.user.id ?? '',
      });
      if (res.status === 'rate-limited') {
        Alert.alert(
          'Ya lo descargaste esta semana',
          `Podés volver a descargar este álbum ${nextDownloadLabel(res.nextAt)}.`,
        );
      } else if (res.status === 'ad-skipped') {
        Alert.alert('Descarga cancelada', 'Mirá la propaganda completa para descargar el álbum.');
      }
    } catch (err: any) {
      Alert.alert('No se pudo descargar', errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return { downloading, download };
}
