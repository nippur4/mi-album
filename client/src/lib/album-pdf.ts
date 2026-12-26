// PDF descargable del álbum: portada + una página por hoja, con el diseño del
// álbum. El documento lo arma lib/album-pdf-html.ts; acá está la entrega.
//
// Dos usos (el caller decide qué figuritas pasar):
//   - Vista jugador  → solo las pegadas al momento.
//   - Vista owner/editor → todas las cargadas.
//
// Nativo (Android/iOS): expo-print arma el PDF desde HTML, lo renombramos al
// nombre del álbum y lo abrimos con expo-sharing (el user elige guardar o
// compartir). Web: diálogo de impresión del browser ("Guardar como PDF") sobre
// ese mismo HTML, ver lib/print-html.web.ts.
//
// Las imágenes se referencian por URL pública de R2: se bajan al renderizar
// (requiere red).

import { Anton_400Regular } from '@expo-google-fonts/anton';
import { SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { Platform } from 'react-native';

import type { Album, Sticker } from '@/lib/queries/albums';
import { buildAlbumHtml, PDF_PAGE_HEIGHT, PDF_PAGE_WIDTH } from '@/lib/album-pdf-html';
import { canDownloadAlbum, recordAlbumDownload } from '@/lib/download-limit';
import { printHtml } from '@/lib/print-html';
import { ADS_SUPPORTED, showRewardedAd } from '@/lib/rewarded-ad';
import { stripAccents } from '@/lib/text';

interface Options {
  album: Album;
  // Ya filtradas por el caller (pegadas / todas). Los números que no estén salen
  // como hueco, en su lugar de la hoja.
  stickers: Sticker[];
  // Línea bajo el título en la portada (ej. "Mi colección · 12 / 50").
  subtitle: string;
  // Usuario actual: para el límite de 1 descarga por álbum por semana.
  userId: string;
}

// Resultado de intentar una descarga:
//   - ok: se descargó (o se abrió el diálogo en web).
//   - ad-skipped: no completó la propaganda → no se descargó.
//   - rate-limited: ya lo descargó esta semana → nextAt = cuándo vuelve.
export type DownloadOutcome =
  | { status: 'ok' }
  | { status: 'ad-skipped' }
  | { status: 'rate-limited'; nextAt: number };

// Nombre de archivo seguro para el PDF a partir del nombre del álbum.
// stripAccents y no normalize('NFD') al hilo: si la build de Hermes no trae
// normalize, tirar acá rompía la descarga entera por el nombre del archivo.
function safeFileName(name: string): string {
  const base = stripAccents(name || 'album')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'album';
}

// Fuente como data URI (nativo: el WebView de impresión no ve las que registró
// expo-font) o como URL del asset (web). Best-effort: si falla, null y el PDF
// sale con la fuente del sistema.
async function fontSource(moduleId: number): Promise<string | null> {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports -- requires perezosos a propósito */
    const { Asset } = require('expo-asset') as typeof import('expo-asset');
    const asset = Asset.fromModule(moduleId);
    if (Platform.OS === 'web') return new URL(asset.uri, window.location.href).href;
    await asset.downloadAsync();
    if (!asset.localUri) return null;
    const { File } = require('expo-file-system') as typeof import('expo-file-system');
    /* eslint-enable @typescript-eslint/no-require-imports */
    return `data:font/ttf;base64,${await new File(asset.localUri).base64()}`;
  } catch {
    return null;
  }
}

// Genera y ofrece el PDF. Ver DownloadOutcome. Lanza solo si algo falla de
// verdad (el caller muestra el error); rate-limit y ad-skip son estados, no
// errores.
export async function downloadAlbumPdf(opts: Options): Promise<DownloadOutcome> {
  // Límite: 1 descarga por álbum por semana (client-side). Se chequea ANTES de
  // la propaganda para no hacerlo mirar un ad y después bloquearlo.
  const gate = await canDownloadAlbum(opts.userId, opts.album.id);
  if (!gate.allowed && gate.nextAt != null) {
    return { status: 'rate-limited', nextAt: gate.nextAt };
  }

  // Propaganda antes de descargar (rewarded ad). Solo donde hay ads reales
  // (Android): si el user la cierra antes de terminar o no hay inventario,
  // showRewardedAd resuelve false → no descargamos. En web/iOS no hay rewarded
  // ad (ADS_SUPPORTED=false), así que la descarga sigue directo.
  if (ADS_SUPPORTED) {
    const rewarded = await showRewardedAd();
    if (!rewarded) return { status: 'ad-skipped' };
  }

  const [display, mono] = await Promise.all([
    fontSource(Anton_400Regular),
    fontSource(SpaceMono_700Bold),
  ]);
  const html = buildAlbumHtml({ ...opts, fonts: { display, mono } });

  // Web: el diálogo de impresión del browser permite "Guardar como PDF".
  if (Platform.OS === 'web') {
    await printHtml(html);
    await recordAlbumDownload(opts.userId, opts.album.id);
    return { status: 'ok' };
  }

  // expo-print es un módulo nativo: require perezoso (igual que expo-sharing /
  // expo-file-system abajo) para que IMPORTAR este archivo —lo hacen
  // album-user-view y album-owner-view al montar— nunca evalúe el nativo. Solo
  // se toca al descargar de verdad. Si un build no lo tiene linkeado, falla acá
  // (dentro del try/catch del caller) en vez de tirar la pantalla del álbum.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- perezoso a propósito
  const Print = require('expo-print') as typeof import('expo-print');

  // Módulos nativos (no existen en web): require perezoso para que el bundle
  // web nunca los evalúe. Solo llegamos acá en Android/iOS.
  /* eslint-disable @typescript-eslint/no-require-imports -- requires perezosos a propósito */
  const Sharing = require('expo-sharing') as typeof import('expo-sharing');
  const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
  /* eslint-enable @typescript-eslint/no-require-imports */

  const { uri } = await Print.printToFileAsync({
    html,
    width: PDF_PAGE_WIDTH,
    height: PDF_PAGE_HEIGHT,
  });

  // Renombramos el PDF temporal al nombre del álbum para que el share/guardado
  // muestre un nombre lindo. Best-effort: si falla, compartimos el original.
  let shareUri = uri;
  try {
    const generated = new File(uri);
    const targetName = `${safeFileName(opts.album.name)}.pdf`;
    const existing = new File(Paths.cache, targetName);
    if (existing.exists) existing.delete();
    generated.rename(targetName);
    shareUri = generated.uri;
  } catch {
    shareUri = uri;
  }

  if (!(await Sharing.isAvailableAsync())) {
    // Sin capa de share (raro en Android/iOS reales): al menos no rompemos.
    throw new Error('Compartir no está disponible en este dispositivo.');
  }
  await Sharing.shareAsync(shareUri, {
    mimeType: 'application/pdf',
    UTI: 'com.adobe.pdf',
    dialogTitle: 'Descargar álbum',
  });
  await recordAlbumDownload(opts.userId, opts.album.id);
  return { status: 'ok' };
}
