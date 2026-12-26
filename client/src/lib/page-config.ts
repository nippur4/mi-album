// Configuración de hojas del álbum: paleta de colores + layouts disponibles,
// helpers de build y persistencia.

import { Layout, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export interface PageColor {
  key: string;
  name: string;
  bg: string;
}

// Paleta predefinida. Las keys se guardan en DB; el bg se resuelve en cliente.
// Si en el futuro cambiamos el hex, los álbumes existentes se actualizan automáticamente.
// El default es blanco para que la hoja destaque sobre el fondo cream del body.
export const PAGE_COLORS: PageColor[] = [
  { key: 'white',    name: 'Blanco',   bg: '#FFFFFF' },
  { key: 'paper',    name: 'Paper',    bg: '#FBF3E2' },
  { key: 'cream',    name: 'Crema',    bg: '#F7EDD9' },
  { key: 'butter',   name: 'Manteca',  bg: '#F4E8B0' },
  { key: 'lemon',    name: 'Limón',    bg: '#F1F0B4' },
  { key: 'sun',      name: 'Sol',      bg: '#F6E38F' },
  { key: 'ocre',     name: 'Ocre',     bg: '#F0E4C8' },
  { key: 'peach',    name: 'Durazno',  bg: '#FCDDC5' },
  { key: 'mandarin', name: 'Mandarina', bg: '#F6C289' },
  { key: 'coral',    name: 'Coral',    bg: '#F5C8A8' },
  { key: 'salmon',   name: 'Salmón',   bg: '#F5B7A3' },
  { key: 'rose',     name: 'Rosa',     bg: '#F4DDDD' },
  { key: 'flamingo', name: 'Flamenco', bg: '#F3C3D3' },
  { key: 'plum',     name: 'Ciruela',  bg: '#D2BCE0' },
  { key: 'lavender', name: 'Lavanda',  bg: '#E2D9F1' },
  { key: 'sky',      name: 'Cielo',    bg: '#D9E8F4' },
  { key: 'ice',      name: 'Hielo',    bg: '#E4F0F2' },
  { key: 'aqua',     name: 'Agua',     bg: '#C7E6EA' },
  { key: 'teal',     name: 'Turquesa', bg: '#B8E0DA' },
  { key: 'mint',     name: 'Menta',    bg: '#D5EBDC' },
  { key: 'sage',     name: 'Salvia',   bg: '#C8D8B5' },
  { key: 'fern',     name: 'Helecho',  bg: '#B2D4A4' },
  { key: 'olive',    name: 'Oliva',    bg: '#C9C98F' },
  { key: 'moss',     name: 'Musgo',    bg: '#9FB784' },
  { key: 'slate',    name: 'Pizarra',  bg: '#DDE2E6' },
  { key: 'stone',    name: 'Piedra',   bg: '#C9C2BC' },
  // Tonos un escalón más oscuros que el resto de la paleta.
  { key: 'clay',     name: 'Arcilla',  bg: '#C49A6C' },
  { key: 'rust',     name: 'Óxido',    bg: '#B5715A' },
  { key: 'cocoa',    name: 'Cacao',    bg: '#8D6E58' },
  { key: 'grape',    name: 'Uva',      bg: '#9A87B8' },
  { key: 'fig',      name: 'Higo',     bg: '#7E6480' },
  { key: 'pine',     name: 'Pino',     bg: '#8FAF97' },
  { key: 'jungle',   name: 'Selva',    bg: '#77A06B' },
  { key: 'bottle',   name: 'Botella',  bg: '#4F6B57' },
  { key: 'swamp',    name: 'Pantano',  bg: '#8E9A6D' },
  { key: 'wine',     name: 'Vino',     bg: '#A86B7E' },
  { key: 'eggplant', name: 'Berenjena', bg: '#6B5470' },
  { key: 'ocean',    name: 'Océano',   bg: '#7D93B5' },
  { key: 'navy',     name: 'Marino',   bg: '#5C6E96' },
  { key: 'storm',    name: 'Tormenta', bg: '#75818F' },
  { key: 'graphite', name: 'Grafito',  bg: '#8A8D94' },
  { key: 'charcoal', name: 'Carbón',   bg: '#5C5852' },
];

export const DEFAULT_PAGE_COLOR = 'white';

export function resolveColor(key: string | null | undefined): string {
  if (!key) return PAGE_COLORS[0].bg;
  const found = PAGE_COLORS.find((c) => c.key === key);
  return found?.bg ?? PAGE_COLORS[0].bg;
}

// Colores para el título de la hoja. Paleta aparte de PAGE_COLORS: acá van
// tonos saturados/oscuros que lean bien como texto sobre los fondos pastel
// (+ crema para las hojas oscuras tipo Selva/Grafito).
export const PAGE_TITLE_COLORS: PageColor[] = [
  { key: 'black',      name: 'Negro',     bg: '#141210' },
  { key: 'ink',        name: 'Tinta',     bg: '#2A1E16' },
  { key: 'brown',      name: 'Marrón',    bg: '#6F4E2F' },
  { key: 'terracotta', name: 'Terracota', bg: '#B4552D' },
  { key: 'orange',     name: 'Naranja',   bg: '#CE6A1F' },
  { key: 'red',        name: 'Rojo',      bg: '#C2372C' },
  { key: 'burgundy',   name: 'Bordó',     bg: '#7A2430' },
  { key: 'pink',       name: 'Rosa',      bg: '#C2557E' },
  { key: 'forest',     name: 'Verde',     bg: '#3E6B3E' },
  { key: 'lime',       name: 'Lima',      bg: '#8FAE2B' },
  { key: 'olive',      name: 'Oliva',     bg: '#6B7A3A' },
  { key: 'teal',       name: 'Petróleo',  bg: '#1F6F6B' },
  { key: 'cyan',       name: 'Cian',      bg: '#2A8FA3' },
  { key: 'blue',       name: 'Azul',      bg: '#2F5A8F' },
  { key: 'navy',       name: 'Marino',    bg: '#22406B' },
  { key: 'plum',       name: 'Ciruela',   bg: '#6E4A8C' },
  { key: 'gray',       name: 'Gris',      bg: '#6E6E6E' },
  { key: 'gold',       name: 'Dorado',    bg: '#C98F2A' },
  { key: 'cream',      name: 'Crema',     bg: '#FBF3E2' },
  { key: 'white',      name: 'Blanco',    bg: '#FFFFFF' },
];

export const DEFAULT_PAGE_TITLE_COLOR = 'ink';

// Claros: el check de selección y otros contrastes van en tinta, no blanco.
export const LIGHT_TITLE_COLORS = new Set(['cream', 'white', 'gold']);

export type PageTitleAlign = 'left' | 'center' | 'right';
export const DEFAULT_PAGE_TITLE_ALIGN: PageTitleAlign = 'center';

// Posición del título dentro de la hoja. Importa cuando la grilla no llena
// la hoja (queda espacio libre): 'top'/'bottom' anclan al borde de la hoja,
// 'above'/'below' quedan pegados a la grilla. Sin espacio libre, las cuatro
// convergen.
export type PageTitleVAlign = 'top' | 'above' | 'below' | 'bottom';
export const DEFAULT_PAGE_TITLE_VALIGN: PageTitleVAlign = 'above';

const TITLE_VALIGNS: PageTitleVAlign[] = ['top', 'above', 'below', 'bottom'];

export function resolveTitleVAlign(v: string | null | undefined): PageTitleVAlign {
  return TITLE_VALIGNS.includes(v as PageTitleVAlign)
    ? (v as PageTitleVAlign)
    : DEFAULT_PAGE_TITLE_VALIGN;
}

export interface PageTitleSize {
  key: string;
  name: string;
  fontSize: number;
  lineHeight: number;
}

// Tamaños de letra del título. El pager reserva lineHeight + margen y el fit
// achica las celdas lo necesario, así que cualquier composición los soporta.
export const PAGE_TITLE_SIZES: PageTitleSize[] = [
  { key: 'sm', name: 'Chica',   fontSize: 16, lineHeight: 20 },
  { key: 'md', name: 'Mediana', fontSize: 22, lineHeight: 28 },
  { key: 'lg', name: 'Grande',  fontSize: 30, lineHeight: 36 },
  { key: 'xl', name: 'Gigante', fontSize: 38, lineHeight: 44 },
];

export const DEFAULT_PAGE_TITLE_SIZE = 'md';

export function resolveTitleSize(key: string | null | undefined): PageTitleSize {
  return (
    PAGE_TITLE_SIZES.find((s) => s.key === (key ?? DEFAULT_PAGE_TITLE_SIZE)) ??
    PAGE_TITLE_SIZES[1]
  );
}

export function resolveTitleColor(key: string | null | undefined): string {
  if (!key) return PAGE_TITLE_COLORS[0].bg;
  const found = PAGE_TITLE_COLORS.find((c) => c.key === key);
  return found?.bg ?? PAGE_TITLE_COLORS[0].bg;
}

export type PageOrientation = 'portrait' | 'landscape';

export interface PageLayout {
  key: string;
  name: string;
  cols: number;
  rows: number;
  capacity: number;
  // Los layouts en formato retrato profundo (más filas que columnas o muy
  // apretados) no tienen sentido con figuritas apaisadas: la página se estira
  // hacia abajo y las figus quedan chatas. Se ofrece la opción de orientación
  // solo en layouts cuadrados o con pocas celdas.
  supportsLandscape?: boolean;
}

// Layouts disponibles. capacity = cols * rows. El cliente calcula el tamaño
// efectivo de cada celda según el espacio que cada layout deja disponible
// dentro de la hoja (que tiene tamaño constante).
export const PAGE_LAYOUTS: PageLayout[] = [
  { key: '3x4', name: '3 × 4', cols: 3, rows: 4, capacity: 12 },
  { key: '2x2', name: '2 × 2', cols: 2, rows: 2, capacity: 4,  supportsLandscape: true },
  { key: '2x3', name: '2 × 3', cols: 2, rows: 3, capacity: 6 },
  { key: '3x3', name: '3 × 3', cols: 3, rows: 3, capacity: 9,  supportsLandscape: true },
  { key: '2x4', name: '2 × 4', cols: 2, rows: 4, capacity: 8 },
  { key: '4x4', name: '4 × 4', cols: 4, rows: 4, capacity: 16, supportsLandscape: true },
];

export const DEFAULT_PAGE_LAYOUT = '3x4';
export const DEFAULT_PAGE_ORIENTATION: PageOrientation = 'portrait';

export function resolveLayout(key: string | null | undefined): PageLayout {
  return (
    PAGE_LAYOUTS.find((l) => l.key === (key ?? DEFAULT_PAGE_LAYOUT)) ?? PAGE_LAYOUTS[0]
  );
}

export interface PageTexture {
  key: string;
  name: string;
}

// Texturas que se aplican sobre el color de la hoja, debajo de las celdas.
// El render real lo hace components/page-texture.tsx con react-native-svg.
export const PAGE_TEXTURES: PageTexture[] = [
  { key: 'none',       name: 'Sin textura' },
  { key: 'dots',       name: 'Puntos' },
  { key: 'lines',      name: 'Líneas' },
  { key: 'grid',       name: 'Cuadrícula' },
  { key: 'crosshatch', name: 'Tramado' },
  { key: 'diagonals',  name: 'Diagonales' },
  { key: 'rings',      name: 'Anillos' },
  { key: 'triangles',  name: 'Triángulos' },
  { key: 'stars',      name: 'Estrellas' },
  { key: 'plus',       name: 'Cruces' },
  { key: 'waves',      name: 'Olas' },
  { key: 'zigzag',     name: 'Zigzag' },
  { key: 'honeycomb',  name: 'Panal' },
  { key: 'checker',    name: 'Damero' },
  { key: 'bubbles',    name: 'Burbujas' },
  { key: 'confetti',   name: 'Confeti' },
  { key: 'flowers',    name: 'Flores' },
  { key: 'hearts',     name: 'Corazones' },
  { key: 'bolts',      name: 'Rayos' },
  { key: 'sparkles',   name: 'Destellos' },
  { key: 'moons',      name: 'Lunas' },
  { key: 'suns',       name: 'Soles' },
  { key: 'drops',      name: 'Gotas' },
  { key: 'mountains',  name: 'Montañas' },
  // Tanda "prehistórica" (pensada para álbumes de dinosaurios).
  { key: 'paws',       name: 'Huellas' },
  { key: 'scales',     name: 'Escamas' },
  { key: 'bones',      name: 'Huesitos' },
  { key: 'ferns',      name: 'Helechos' },
];

export const DEFAULT_PAGE_TEXTURE = 'none';

export interface CellAspect {
  key: string;
  name: string;
  // Relación w/h de la celda (antes de aplicar orientation landscape).
  ratio: number;
  // Par [w,h] para el crop del ImagePicker al subir la foto de una figurita.
  crop: [number, number];
}

// Proporciones de figurita disponibles. La key se guarda en DB (default a
// nivel álbum + override por hoja); el ratio se resuelve en cliente.
// 'tall' existe porque las imágenes generadas tipo carta (2:3) se recortaban
// en la celda clásica. 'sheet' es para fichas informativas casi cuadradas
// (ej. fichas de dinosaurios ~1181×1333) que la clásica recortaba.
export const CELL_ASPECTS: CellAspect[] = [
  { key: 'classic', name: 'Clásica',  ratio: 0.82,  crop: [4, 5] },
  { key: 'tall',    name: 'Carta',    ratio: 2 / 3, crop: [2, 3] },
  { key: 'square',  name: 'Cuadrada', ratio: 1,     crop: [1, 1] },
  { key: 'sheet',   name: 'Ficha',    ratio: 8 / 9, crop: [8, 9] },
];

export const DEFAULT_CELL_ASPECT = 'classic';

export function resolveCellAspect(key: string | null | undefined): number {
  return (
    CELL_ASPECTS.find((a) => a.key === (key ?? DEFAULT_CELL_ASPECT))?.ratio ??
    CELL_ASPECTS[0].ratio
  );
}

export function cellAspectCrop(key: string | null | undefined): [number, number] {
  return (
    CELL_ASPECTS.find((a) => a.key === (key ?? DEFAULT_CELL_ASPECT))?.crop ??
    CELL_ASPECTS[0].crop
  );
}

export interface PageOverride {
  page: number;            // 0-indexed
  color?: string;
  layout?: string;
  texture?: string;
  // Título visible arriba de la hoja. Viaja dentro del jsonb de overrides,
  // así que no necesitó migración (el server lo guarda pasante).
  title?: string;
  // Color / alineación / tamaño del título (keys de PAGE_TITLE_COLORS,
  // PageTitleAlign y PAGE_TITLE_SIZES). Solo se persisten si hay título y
  // no son los defaults.
  titleColor?: string;
  titleAlign?: PageTitleAlign;
  titleVAlign?: PageTitleVAlign;
  titleSize?: string;
  // Proporción de figurita de esta hoja (key de CELL_ASPECTS).
  cellAspect?: string;
  // Solo aplica si el layout soporta landscape (ver supportsLandscape).
  // Cuando se persiste 'portrait' es equivalente a no persistirlo (default).
  orientation?: PageOrientation;
}

// Identidad estable para "este álbum no tiene overrides". `?? []` al hilo en
// un render devuelve un array nuevo cada vez, lo que invalidaba los useMemo
// que dependen de los overrides y hacía re-ejecutar buildPages (hasta 84
// hojas) en cada render de la vista del álbum.
export const NO_PAGE_OVERRIDES: PageOverride[] = [];

export interface BuiltPage {
  index: number;
  layout: PageLayout;
  colorKey: string;        // resuelto (default si no hay override)
  textureKey: string;
  cellAspectKey: string;
  orientation: PageOrientation;
  title?: string;          // solo si la hoja tiene título (no hay default)
  titleColorKey: string;   // resuelto (default 'ink')
  titleAlign: PageTitleAlign;
  titleVAlign: PageTitleVAlign;
  titleSizeKey: string;    // resuelto (default 'md')
  numbers: number[];
}

// Asigna sticker numbers a páginas según los layouts (con overrides).
// Cada página llena su capacidad y la siguiente sigue desde el último número.
// startNumber: primer número del álbum (1 salvo el álbum especial 0..1000).
export function buildPages(
  totalStickers: number,
  defaultColor: string,
  defaultTexture: string,
  overrides: PageOverride[],
  startNumber = 1,
  defaultCellAspect = DEFAULT_CELL_ASPECT,
  defaultLayout = DEFAULT_PAGE_LAYOUT,
): BuiltPage[] {
  const overrideByPage = new Map<number, PageOverride>();
  for (const o of overrides) overrideByPage.set(o.page, o);

  const pages: BuiltPage[] = [];
  const lastNumber = startNumber + totalStickers - 1;
  let n = startNumber;
  let pageIdx = 0;

  while (n <= lastNumber) {
    const ov = overrideByPage.get(pageIdx);
    const layout = resolveLayout(ov?.layout ?? defaultLayout);
    const cap = layout.capacity;
    const nums: number[] = [];
    for (let i = 0; i < cap && n <= lastNumber; i++) {
      nums.push(n++);
    }
    // Solo respetamos landscape si el layout lo soporta — evita quedar con
    // valores viejos guardados en overrides si el owner cambia el layout.
    const orientation: PageOrientation =
      ov?.orientation === 'landscape' && layout.supportsLandscape
        ? 'landscape'
        : DEFAULT_PAGE_ORIENTATION;
    const title = ov?.title?.trim();
    pages.push({
      index: pageIdx,
      layout,
      colorKey: ov?.color ?? defaultColor,
      textureKey: ov?.texture ?? defaultTexture,
      cellAspectKey: ov?.cellAspect ?? defaultCellAspect,
      orientation,
      title: title || undefined,
      titleColorKey: ov?.titleColor ?? DEFAULT_PAGE_TITLE_COLOR,
      titleAlign: ov?.titleAlign ?? DEFAULT_PAGE_TITLE_ALIGN,
      titleVAlign: resolveTitleVAlign(ov?.titleVAlign),
      titleSizeKey: ov?.titleSize ?? DEFAULT_PAGE_TITLE_SIZE,
      numbers: nums,
    });
    pageIdx++;
  }

  return pages;
}

// ---- Geometría de la hoja ----
// La comparten el pager (app) y el PDF descargable (album-pdf-html.ts): vive
// acá para que las dos versiones de la hoja no puedan divergir.

// Alto de la hoja para un ancho dado. Es FIJO para todas las composiciones: lo
// define la grilla clásica 3×4 y cada layout ajusta sus celdas a ese espacio.
export function pageHeightFor(pageWidth: number): number {
  const innerWidth = pageWidth - 2 * Spacing.screenX;
  const defaultCellWidth = (innerWidth - 2 * Spacing.gridGap) / 3;
  const defaultCellHeight = defaultCellWidth / Layout.gridCellAspect;
  return defaultCellHeight * 4 + Spacing.gridGap * 3 + Spacing.md * 2;
}

// Tamaño de celda que hace entrar la grilla de la hoja. titleHeight = alto
// total que ocupa el título con su margen (0 si no hay).
export function fitPageGrid(
  page: Pick<BuiltPage, 'layout' | 'orientation' | 'cellAspectKey'>,
  pageWidth: number,
  pageHeight: number,
  titleHeight: number,
): { cellW: number; aspect: number; gridW: number } {
  const { layout, orientation } = page;
  // Portrait: la proporción configurada de la hoja (clásica 0.82, carta 2:3,
  // cuadrada 1:1). Landscape: invertida. La hoja mantiene su tamaño fijo:
  // si el grid no entra, se achican las celdas.
  const baseAspect = resolveCellAspect(page.cellAspectKey);
  const aspect = orientation === 'landscape' ? 1 / baseAspect : baseAspect;
  const SAFETY_MARGIN = 4;
  const innerWidth = pageWidth - 2 * Spacing.screenX;
  const availW = innerWidth - Spacing.gridGap * (layout.cols - 1) - SAFETY_MARGIN;
  const availH = pageHeight - Spacing.md * 2 - Spacing.gridGap * (layout.rows - 1) - titleHeight;
  let cellW = Math.floor(availW / layout.cols);
  if ((cellW / aspect) * layout.rows > availH) {
    const cellH = Math.floor(availH / layout.rows);
    cellW = Math.floor(cellH * aspect);
  }
  return { cellW, aspect, gridW: cellW * layout.cols + Spacing.gridGap * (layout.cols - 1) };
}

export async function updateAlbumPages(
  albumId: string,
  bgColor: string,
  texture: string,
  overrides: PageOverride[],
  cellAspect: string = DEFAULT_CELL_ASPECT,
  layout: string = DEFAULT_PAGE_LAYOUT,
) {
  return supabase.rpc('fn_update_album_pages', {
    p_album_id: albumId,
    p_bg_color: bgColor,
    p_texture: texture,
    p_cell_aspect: cellAspect,
    p_layout: layout,
    p_overrides: overrides as any,
  } as any);
}
