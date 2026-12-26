// Serializa las texturas de hoja (react-native-svg) a texto SVG, para dibujar
// en el PDF exactamente las mismas que en la app sin duplicar las definiciones.

import { Children, isValidElement, type ReactNode } from 'react';
import { Circle, Line, Path, Pattern } from 'react-native-svg';

import { patternDefs, TEXTURE_COLOR, TEXTURE_OPACITY } from '@/components/page-texture';

const TAGS = new Map<unknown, string>([
  [Pattern, 'pattern'],
  [Path, 'path'],
  [Circle, 'circle'],
  [Line, 'line'],
]);

// Atributos que SVG escribe en camelCase; el resto va en kebab-case
// (strokeWidth → stroke-width).
const CAMEL_ATTRS = new Set(['patternUnits']);

function serialize(node: ReactNode): string {
  return Children.toArray(node)
    .map((el) => {
      if (!isValidElement<Record<string, unknown>>(el)) return '';
      const { children, ...attrs } = el.props;
      const inner = serialize(children as ReactNode);
      const tag = TAGS.get(el.type);
      if (!tag) return inner;
      const attrText = Object.entries(attrs)
        .map(([k, v]) => {
          const name = CAMEL_ATTRS.has(k) ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
          return ` ${name}="${String(v)}"`;
        })
        .join('');
      return `<${tag}${attrText}>${inner}</${tag}>`;
    })
    .join('');
}

// SVG que cubre la hoja con la textura. width/height van en las unidades de la
// app; el viewBox lo escala al tamaño real de la página. id único por hoja:
// todos los SVG comparten el documento.
export function textureSvg(texture: string, id: string, width: number, height: number): string {
  const defs = serialize(patternDefs(texture, TEXTURE_COLOR, id));
  if (!defs) return '';
  return (
    `<svg class="texture" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none">` +
    `<defs>${defs}</defs>` +
    `<rect width="${width}" height="${height}" fill="url(#${id})" opacity="${TEXTURE_OPACITY}"/></svg>`
  );
}
