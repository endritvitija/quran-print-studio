import quranFrame from './quranBorder';
import { quranBorder, Settings } from './settings';

const gold = '#97733B';
const olive = '#63663C';
export function ink(s: Settings, index?: number) {
  if (index === undefined) return '#171717';
  if (s.palette === 'Custom') return index % 2 ? s.secondaryInk : s.primaryInk;
  if (index % 2 === 0 || s.palette === 'Black only') return '#171717';
  return s.palette === 'Black and olive' ? '#515D32' : '#80602D';
}
export function divider(s: Settings, x: number, y: number, width: number) {
  const dots =
    s.divider === 'Dotted'
      ? `stroke-linecap="round" stroke-dasharray="${s.thickness * 0.65} ${Math.max(
          1.1,
          s.thickness * 3.5,
        )}"`
      : '';
  return `<path d="M${x} ${y}h${width}" stroke="${s.dividerInk}" stroke-width="${s.thickness}" ${dots}/>`;
}
export function frame(
  s: Settings,
  x: number,
  y: number,
  width: number,
  height: number,
  page: number,
) {
  if (s.frame === quranBorder) return quranFrame(s, x, y, width, height, page);
  const rect = (d: number, color: string, weight: number) =>
    `<rect x="${-d}" y="${-d}" width="${width + d * 2}" height="${
      height + d * 2
    }" stroke="${color}" stroke-width="${weight}"/>`;
  const lines = rect(9, gold, 0.8) + rect(7, olive, 0.38);
  return `<g transform="translate(${x} ${y})" fill="none">${lines}</g>`;
}
