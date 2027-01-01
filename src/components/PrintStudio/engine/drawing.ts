/* eslint-disable max-lines -- Emit a single ordered stream of marks. */
/* eslint-disable react-func/max-lines-per-function */
import { headerMeter } from './header';
import { printedPage, surahHeading } from './labels';
import {
  first,
  heading,
  hasBismillah,
  intro,
  opening,
  Page,
  prayer,
  openingSettings,
} from './paginate';
import { compact, separator, geometry, pt, Settings } from './settings';
import { latinBaseline } from './surahCalligraphy';
import { v2 } from './v2';

type TextKind = 'surah' | 'ar' | 'sq' | 'label' | 'number' | 'title' | 'verse' | 'borderLabel';
export type Mark = [
  TextKind | 'bismillah' | 'ring' | 'box' | 'frame' | 'divider',
  number,
  number,
  number,
  string,
  number?,
  string?,
  number?,
];
const digits = (v: number) => String(v).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
export const basmala = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';
export function draw(
  page: Page,
  base: Settings,
  box = geometry(page.local ?? base, page.n),
): Mark[] {
  const settings = page.local ?? base;
  const local = page.spacing ? { ...settings, ...page.spacing } : settings;
  const s = page.dedicated ? openingSettings(local) : local;
  const { x, y, width, w, h, bleed, innerRight, headerTop, frameHeight } = box;
  const center = x + width / 2;
  const area = page.dedicated ? width * (s.openingWidth / 100) : width;
  const origin = x + (width - area) * { Left: 0, Center: 0.5, Right: 1 }[s.openingHorizontal]!;
  const aligned = (align: string, extent: number) =>
    origin +
    area / 2 +
    ({ Left: -1, Center: 0, Right: 1 }[align]! * Math.max(0, area - extent)) / 2;
  const marks: Mark[] = [];
  const encoded = s.arabic === v2;
  if (page.blank) return marks;
  const classic = compact(s);
  if (classic && s.frame !== 'None') {
    marks.push(['frame', x, headerTop, width, String(frameHeight)]);
  } else if (
    page.dedicated && s.openingFrame !== 'Inherit'
      ? s.openingFrame === 'Fine border'
      : !classic && s.border
  ) {
    const b = bleed + pt(s.borderInset);
    marks.push(['box', b, b, w - b * 2, String(h - b * 2)]);
  }
  page.header?.border.forEach((r) =>
    marks.push(['borderLabel', x + r.x, headerTop + r.y, r.size, r.text]),
  );
  page.header?.runs.forEach((r) =>
    marks.push([r.arabic ? 'title' : 'label', x + r.x, headerTop + r.y, r.size, r.text]),
  );
  if (s.headerRule && (s.running || s.juz) && !(classic && s.frame === 'Quran border')) {
    marks.push(['divider', x, headerTop + pt(s.head) + (page.header?.extra || 0) + 1, width, '']);
  }
  if (s.number !== 'Off') {
    const digitsText = printedPage(s, page.n);
    const label = {
      Dashes: `– ${digitsText} –`,
      Parentheses: `(${digitsText})`,
      Plain: digitsText,
    }[s.footerStyle]!;
    const pos = (s.number === 'Inner') === innerRight ? x + width - 9 : x + 9;
    marks.push([
      'label',
      s.number === 'Center' ? center : pos,
      h - bleed - pt(s.bottom + s.foot / 2) + 3,
      s.footerSize,
      label,
    ]);
  }
  page.rows.forEach((row, k) => {
    const word = first(row);
    const top = y + row.y;
    let cursor = top - intro(s, word);
    if (k && separator(s) && !intro(s, word)) {
      const previous = page.rows[k - 1];
      marks.push(['divider', x, (y + previous.y + previous.height + cursor) / 2, width, '']);
    }
    if (s.headers && opening(word)) {
      const name = surahHeading(s, word.c);
      // Measure the full Latin caption in em and reserve space for the bar and Arabic glyph.
      const em = typeof document === 'undefined' ? name.length : headerMeter(s)(name).width / 8.5;
      const size = Math.min(
        s.titleSize,
        s.titleSize === 13 ? s.size * 0.78 : s.titleSize,
        area / (em + 4),
      );
      if (size < 5) {
        throw Error(`Page ${page.n} is too narrow for the surah heading. Increase the page width.`);
      }
      const cy = cursor + (heading(s) + s.titleTop - s.titleBottom) / 2;
      marks.push([
        'surah',
        aligned(s.titleAlign, size * (em + 4)),
        cy + size * latinBaseline,
        size,
        name,
        word.c,
      ]);
      cursor += heading(s);
    }
    if (s.bismillah && hasBismillah(word)) {
      const band = prayer(s);
      // Match the Arabic letter height independently of the space reserved for the opening.
      const size = Math.min(s.size * 1.3 * (s.prayerScale / 100), area / 7);
      marks.push([
        'bismillah',
        aligned(s.prayerAlign, 7 * size),
        cursor + (band + s.prayerTop - s.prayerBottom) / 2,
        size,
        basmala,
      ]);
    }
    row.cells.forEach((cell) => {
      const mid = x + cell.x + (cell.width + cell.marker) / 2;
      const arabic: Mark = [
        'ar',
        mid,
        top + row.baseline,
        s.size,
        cell.word.ar,
        encoded ? cell.word.page : undefined,
        encoded ? cell.word.glyph : undefined,
      ];
      if (classic) arabic[7] = cell.word.index;
      marks.push(arabic);
      cell.lines.forEach((line, i) => {
        const translation: Mark = [
          'sq',
          mid +
            ({ Left: -1, Center: 0, Right: 1 }[s.translationAlign]! * (cell.width - cell.marker)) /
              2,
          top + row.translationY + i * row.advance,
          s.translation,
          line,
        ];
        if (classic) translation[7] = cell.word.index;
        marks.push(translation);
      });
      if (cell.marker) {
        const mx = x + cell.x + cell.marker / 2;
        if (cell.caption) {
          marks.push(['verse', mx, top + row.translationY, cell.caption.size, cell.caption.text]);
        }
        if (encoded) {
          marks.push([
            'number',
            mx,
            top + row.baseline,
            s.size,
            digits(cell.word.v),
            cell.word.page,
            cell.word.markerGlyph,
          ]);
          return;
        }
        const my = top + (row.translationY - s.gap - s.translation * 0.95) / 2;
        marks.push(
          ['ring', mx, my, s.size * 0.55, ''],
          ['number', mx, my + s.size * 0.17, s.size * 0.61, digits(cell.word.v)],
        );
      }
    });
  });
  return marks;
}
