// HTML del PDF del álbum: portada + una página por cada hoja, con el mismo
// diseño que el AlbumPager (forma, color, textura, título, composición y lugar
// de cada figurita).
//
// Las medidas se piensan en px de la app (una hoja de REF_WIDTH) y `pt()` las
// escala a puntos, que es la unidad en la que expo-print recibe el tamaño de
// página. Acá no hay JS embebido: el WebView de impresión no lo ejecuta.

import { Colors, FontSize, Radius, RarityFrame, Spacing } from '@/constants/theme';
import {
  buildPages,
  DEFAULT_CELL_ASPECT,
  DEFAULT_PAGE_COLOR,
  DEFAULT_PAGE_LAYOUT,
  DEFAULT_PAGE_TEXTURE,
  fitPageGrid,
  NO_PAGE_OVERRIDES,
  pageHeightFor,
  resolveColor,
  resolveTitleColor,
  resolveTitleSize,
  type BuiltPage,
  type PageOverride,
} from '@/lib/page-config';
import { getPreset } from '@/lib/presets';
import { albumNumberStart, type Album, type Sticker } from '@/lib/queries/albums';
import { isPreset, presetIdFromKey, r2Url } from '@/lib/storage';
import { padStickerNumber, stripAccents } from '@/lib/text';
import { textureSvg } from '@/lib/texture-svg';

// Ancho de referencia: la hoja en un teléfono típico.
const REF_WIDTH = 390;
const REF_HEIGHT = pageHeightFor(REF_WIDTH);

// Tamaño de página en puntos: ancho A4, alto según la proporción de la hoja.
export const PDF_PAGE_WIDTH = 595;
const SCALE = PDF_PAGE_WIDTH / REF_WIDTH;
export const PDF_PAGE_HEIGHT = Math.round(REF_HEIGHT * SCALE);

const TITLE_MARGIN = 6;
const TITLE_LETTER_SPACING = 2;

function pt(px: number): string {
  return `${(px * SCALE).toFixed(2)}pt`;
}

export interface PdfFonts {
  // Valores para `src: url(...)`. null = usar la fuente del sistema.
  display: string | null;
  mono: string | null;
}

interface HtmlOptions {
  album: Album;
  // Las que se dibujan; el resto de los números queda como hueco.
  stickers: Sticker[];
  subtitle: string;
  fonts: PdfFonts;
}

// Escapa texto para incrustar seguro en el HTML (nombres, títulos).
function esc(s: string | null | undefined): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Fondo de una "media" (carátula o celda): imagen R2 si hay, gradiente si es
// preset, o un bloque de color con la inicial como último recurso.
function mediaBackground(key: string | null | undefined, seed: string): string {
  const url = r2Url(key);
  if (url) return `<img class="media" src="${esc(url)}" />`;
  if (isPreset(key)) {
    const preset = getPreset(presetIdFromKey(key as string));
    if (preset) {
      return `<div class="media" style="background:linear-gradient(180deg, ${preset.colors[0]}, ${preset.colors[1]})"></div>`;
    }
  }
  const initial = esc((seed.trim()[0] ?? '?').toUpperCase());
  return `<div class="media media-fallback">${initial}</div>`;
}

// Renglones que ocupa el título (1 o 2). No se puede medir sin JS, así que se
// estima con anchos de Anton redondeados hacia arriba: si le erra, reserva un
// renglón de más (celdas apenas más chicas) y nunca corta la grilla.
function titleLines(title: string, fontSize: number): number {
  let width = 0;
  for (const c of stripAccents(title).toUpperCase()) {
    const em = /[MW]/.test(c) ? 0.76 : /[I .,:;!'|]/.test(c) ? 0.25 : /[ -~¿¡Ñ]/.test(c) ? 0.53 : 1.2;
    width += em * fontSize + TITLE_LETTER_SPACING;
  }
  return width > REF_WIDTH - 2 * Spacing.screenX ? 2 : 1;
}

// ¿El fondo pide texto claro? Luminancia percibida, corte medio.
function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
}

function cellHtml(n: number, sticker: Sticker | undefined): string {
  const num = padStickerNumber(n);
  if (!sticker) {
    return `<div class="cell missing"><span class="missing-num">${num}</span><i></i></div>`;
  }
  const border = RarityFrame[sticker.rarity] ?? RarityFrame.common;
  return (
    `<div class="cell" style="border-color:${border}">` +
    mediaBackground(sticker.large_key ?? sticker.thumb_key, sticker.name) +
    `<span class="num">${num}</span></div>`
  );
}

function pageHtml(page: BuiltPage, byNumber: Map<number, Sticker>): string {
  let title = '';
  let titleHeight = 0;
  if (page.title) {
    const size = resolveTitleSize(page.titleSizeKey);
    titleHeight = titleLines(page.title, size.fontSize) * size.lineHeight + TITLE_MARGIN;
    const under = page.titleVAlign === 'below' || page.titleVAlign === 'bottom';
    title =
      `<div class="title" style="color:${resolveTitleColor(page.titleColorKey)};` +
      `font-size:${pt(size.fontSize)};line-height:${pt(size.lineHeight)};` +
      `max-height:${pt(size.lineHeight * 2)};text-align:${page.titleAlign};` +
      `margin-${under ? 'top' : 'bottom'}:${pt(TITLE_MARGIN)}">${esc(page.title)}</div>`;
  }
  const at = (pos: BuiltPage['titleVAlign']) => (page.titleVAlign === pos ? title : '');

  const { cellW, aspect } = fitPageGrid(page, REF_WIDTH, REF_HEIGHT, titleHeight);
  const { cols, rows } = page.layout;
  // Filas explícitas: una última hoja incompleta conserva la grilla entera.
  const grid =
    `<div class="grid" style="grid-template-columns:repeat(${cols}, ${pt(cellW)});` +
    `grid-template-rows:repeat(${rows}, ${pt(cellW / aspect)})">` +
    page.numbers.map((n) => cellHtml(n, byNumber.get(n))).join('') +
    `</div>`;

  return (
    `<section class="page" style="background:${resolveColor(page.colorKey)}">` +
    textureSvg(page.textureKey, `tex-${page.index}`, REF_WIDTH, REF_HEIGHT) +
    `${at('top')}<div class="spacer"></div>${at('above')}${grid}${at('below')}` +
    `<div class="spacer"></div>${at('bottom')}</section>`
  );
}

function coverHtml(album: Album, subtitle: string): string {
  const bg = resolveColor(album.page_bg_color ?? DEFAULT_PAGE_COLOR);
  const dark = isDark(bg);
  const titleSize = album.name.length <= 18 ? 40 : album.name.length <= 36 ? 32 : 24;
  return (
    `<section class="page cover" style="background:${bg};color:${dark ? Colors.paper : Colors.ink}">` +
    textureSvg(album.page_texture ?? DEFAULT_PAGE_TEXTURE, 'tex-cover', REF_WIDTH, REF_HEIGHT) +
    `<div class="cover-media">${mediaBackground(album.cover_large_key ?? album.cover_thumb_key, album.name)}</div>` +
    `<div class="cover-title" style="font-size:${pt(titleSize)}">${esc(album.name)}</div>` +
    `<div class="cover-sub">${esc(subtitle)}</div>` +
    `<div class="cover-brand">Mi Álbum de Figuritas</div></section>`
  );
}

function fontFace(family: string, src: string | null): string {
  return src ? `@font-face { font-family: "${family}"; src: url("${src}") format("truetype"); }` : '';
}

export function buildAlbumHtml({ album, stickers, subtitle, fonts }: HtmlOptions): string {
  const byNumber = new Map(stickers.map((s) => [s.number, s]));
  const pages = buildPages(
    album.total_stickers,
    album.page_bg_color ?? DEFAULT_PAGE_COLOR,
    album.page_texture ?? DEFAULT_PAGE_TEXTURE,
    (album.page_overrides as unknown as PageOverride[] | null) ?? NO_PAGE_OVERRIDES,
    albumNumberStart(album),
    album.page_cell_aspect ?? DEFAULT_CELL_ASPECT,
    album.page_layout ?? DEFAULT_PAGE_LAYOUT,
  );

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${esc(album.name)}</title>
<style>
  ${fontFace('Anton', fonts.display)}
  ${fontFace('SpaceMono', fonts.mono)}
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @page { size: ${PDF_PAGE_WIDTH}pt ${PDF_PAGE_HEIGHT}pt; margin: 0; }
  html, body { margin: 0; padding: 0; }

  .page {
    position: relative;
    display: flex;
    flex-direction: column;
    width: ${PDF_PAGE_WIDTH}pt;
    height: ${PDF_PAGE_HEIGHT}pt;
    padding: ${pt(Spacing.md)} ${pt(Spacing.screenX)};
    overflow: hidden;
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
  }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .texture { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  .page > :not(.texture) { position: relative; }
  .spacer { flex: 1; }
  .title { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
  .title, .cover-title {
    font-family: "Anton", Impact, sans-serif;
    letter-spacing: ${pt(TITLE_LETTER_SPACING)};
    text-transform: uppercase;
    overflow: hidden;
    overflow-wrap: anywhere;
    flex-shrink: 0;
  }

  .grid { display: grid; gap: ${pt(Spacing.gridGap)}; justify-content: center; flex-shrink: 0; }
  .cell {
    position: relative;
    overflow: hidden;
    border: ${pt(2)} solid;
    border-radius: ${pt(Radius.cell)};
    background: ${Colors.paper2};
  }
  .num {
    position: absolute;
    top: ${pt(4)}; left: ${pt(6)};
    padding: ${pt(2)} ${pt(6)};
    border-radius: ${pt(4)};
    background: rgba(42,30,22,0.65);
    color: ${Colors.paper};
    font: 700 ${pt(FontSize.monoLabelSmall)}/1.4 "SpaceMono", monospace;
    letter-spacing: ${pt(1)};
  }
  .missing {
    display: flex; align-items: center; justify-content: center;
    border: ${pt(1)} solid ${Colors.border};
    background: ${Colors.paper3};
  }
  .missing i {
    width: 50%; height: 50%;
    border-radius: 999pt;
    background: ${Colors.mutedWarm};
    opacity: 0.35;
  }
  .missing-num {
    position: absolute;
    top: ${pt(4)}; left: ${pt(6)};
    font: 400 ${pt(18)}/1.4 "Anton", Impact, sans-serif;
    letter-spacing: ${pt(1)};
    color: ${Colors.mutedWarm};
    opacity: 0.5;
  }

  .media { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; }
  .media-fallback {
    display: flex; align-items: center; justify-content: center;
    background: ${Colors.goldDark}; color: ${Colors.paper};
    font: 400 ${pt(36)} "Anton", Impact, sans-serif;
  }

  .cover { align-items: center; justify-content: center; text-align: center; }
  .cover-media {
    width: ${pt(230)}; height: ${pt(287.5)};
    margin-bottom: ${pt(24)};
    border: ${pt(3)} solid ${Colors.gold};
    border-radius: ${pt(Radius.cardLg)};
    overflow: hidden;
    background: ${Colors.paper2};
    flex-shrink: 0;
  }
  .cover-title { line-height: 1.2; }
  .cover-sub, .cover-brand {
    font-family: "SpaceMono", monospace;
    font-weight: 700;
    letter-spacing: ${pt(1)};
    text-transform: uppercase;
  }
  .cover-sub { margin-top: ${pt(12)}; font-size: ${pt(12)}; }
  .cover-brand { margin-top: ${pt(24)}; font-size: ${pt(9)}; opacity: 0.7; }
</style>
</head>
<body>${coverHtml(album, subtitle)}${pages.map((p) => pageHtml(p, byNumber)).join('')}</body>
</html>`;
}
