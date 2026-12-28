import artwork from '../../../../exports/print-studio/Floral-Border.svg?raw';

import { pt, Settings } from './settings';

// The source defines two complete runs, each terminating half a panel before
// the corner. Reuse them along either axis, filling each join with one flower.
const definitions = artwork.match(/<defs>[\s\S]*?<\/defs>/)?.[0];
const runs = [
  { name: 'horizontal', length: 12 * 44 },
  { name: 'vertical', length: 18 * 44 },
];
const use = (name: string, transform: string) => `<use href="#${name}" transform="${transform}"/>`;

function side(span: number) {
  const options = runs.map(({ name, length }) => {
    const copies = Math.max(1, Math.round(span / length));
    return { name, length, copies, scale: span / (copies * length) };
  });
  const [best] = options.sort((a, b) => Math.abs(a.scale - 1) - Math.abs(b.scale - 1));
  const parts = Array.from({ length: best.copies }, (unused, i) => {
    const pos = `translate(${i * best.length} 0)`;
    const join = i ? use('panel', pos) + use('petals', pos) : '';
    return join + use(best.name, pos);
  });
  return `<g transform="scale(${best.scale} 1)">${parts.join('')}</g>`;
}

function lining(w: number, h: number) {
  const rect = (dx: number, dy: number, color: string, weight: number) =>
    `<rect x="${dx}" y="${dy}" width="${w - 2 * dx}" height="${
      h - 2 * dy
    }" fill="none" stroke="${color}" stroke-width="${weight}"/>`;
  return (
    rect(9, 8, '#362116', 3.2) +
    rect(9, 8, '#fff1bc', 2) +
    rect(9, 8, '#9d713e', 0.47) +
    rect(12, 10, '#362116', 0.85)
  );
}

export default function floralFrame(
  s: Settings,
  x: number,
  y: number,
  width: number,
  height: number,
  page: number,
) {
  if (!definitions) throw Error('Missing Floral-Border.svg definitions.');
  // The artwork extends 30 units outward and 13 inward from each corner.
  // Keep an additional clear strip on both sides of the painted border.
  const margin = pt(Math.min(s.outer, s.inner + s.gutter, s.top, s.bottom));
  const padding = pt(1.25);
  const scale = Math.min(0.55, (margin - 2 * padding) / 43);
  const offset = padding + 13 * scale;
  const w = (width + 2 * offset) / scale;
  const h = (height + 2 * offset) / scale;
  const horizontal = side(w);
  const vertical = side(h);
  const body = `<g transform="translate(${x - offset} ${
    y - offset
  }) scale(${scale})" stroke-linecap="round" stroke-linejoin="round">
    ${definitions}
    ${horizontal}
    <g transform="translate(0 ${h}) scale(1 -1)">${horizontal}</g>
    <g transform="matrix(0 1 1 0 0 0)">${vertical}</g>
    <g transform="matrix(0 1 -1 0 ${w} 0)">${vertical}</g>
    ${use('corner', 'translate(0 0)')}
    ${use('corner', `translate(${w} 0) scale(-1 1)`)}
    ${use('corner', `translate(0 ${h}) scale(1 -1)`)}
    ${use('corner', `translate(${w} ${h}) scale(-1 -1)`)}
    ${lining(w, h)}
  </g>`;
  // Inline SVG IDs are document-wide, including across pages of a PDF batch.
  return body.replace(/xlink:href=/g, 'href=').replace(/(id="|href="#)/g, `$1floral-${page}-`);
}
