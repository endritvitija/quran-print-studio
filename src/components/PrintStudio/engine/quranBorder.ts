import artwork from '../../../../exports/print-studio/quran-border.svg?raw';

import { borderScale, innerWidth, innerHeight } from './borderLayout';
import type { Settings } from './settings';

// The supplied B5 artwork ends with three sample labels. The print engine
// draws their live replacements with the same embedded fonts as the book.
const body = artwork
  .match(/<defs>[\s\S]*?(?=<g id="labels")/)?.[0]
  .replace(/xlink:href=/g, 'href=');

export default function quranFrame(
  s: Settings,
  x: number,
  y: number,
  width: number,
  height: number,
  page: number,
): string {
  if (!body) throw Error('Missing Quran border artwork.');
  const scale = borderScale(s, width, height);
  // Keep the four corners proportional and stretch only the sides between
  // them. The opening follows the text block, including mirrored gutters.
  const segments = (size: number, source: number) => [
    { start: -120, length: 120, offset: 0, factor: scale },
    { start: 0, length: source, offset: 0, factor: size / source },
    { start: source, length: 120, offset: size, factor: scale },
  ];
  const slices: string[] = [];
  segments(width, innerWidth).forEach((col, i) => {
    segments(height, innerHeight).forEach((row, j) => {
      if (i === 1 && j === 1) return;
      const id = `slice-${i}-${j}`;
      const left = 120 + col.start;
      const top = 135 + row.start;
      const tx = col.offset - (i === 0 ? 120 : left) * col.factor;
      const ty = row.offset - (j === 0 ? 135 : top) * row.factor;
      slices.push(`<clipPath id="${id}"><rect x="${left - 0.5}" y="${top - 0.5}" width="${
        col.length + 1
      }" height="${row.length + 1}"/></clipPath>
        <g transform="translate(${tx} ${ty}) scale(${col.factor} ${
        row.factor
      })" clip-path="url(#${id})"><use href="#art"/></g>`);
    });
  });
  const frame = `<g transform="translate(${x} ${y})" stroke-linejoin="round" stroke-linecap="round">
    <defs><g id="art">${body}</g></defs>${slices.join('')}</g>`;
  // Inline IDs, gradient paints and clip paths share a document in PDF batches.
  return frame.replace(/(id="|href="#|url\(#)/g, `$1quran-${page}-`);
}
