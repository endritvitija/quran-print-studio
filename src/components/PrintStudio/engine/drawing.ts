/* eslint-disable react-func/max-lines-per-function */
import { headerMeter } from './header';
import { printedPage, surahHeading } from './labels';
import { first, heading, hasBismillah, intro, opening, Page, prayer } from './paginate';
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
export function draw(page: Page, settings: Settings, box = geometry(settings, page.n)): Mark[] {
  const s = page.spacing ? { ...settings, ...page.spacing } : settings;
  const { x, y, width, w, h, bleed, innerRight, headerTop, frameHeight } = box;
  const center = x + width / 2;
  const marks: Mark[] = [];
  const encoded = s.arabic === v2;
  if (page.blank) return marks;
  const classic = compact(s);
  if (classic && s.frame !== 'None') {
    marks.push(['frame', x, headerTop, width, String(frameHeight)]);
  } else if (!classic && s.border) {
    const b = bleed + pt(2.2);
    marks.push(['box', b, b, w - b * 2, String(h - b * 2)]);
  }
  page.header?.border.forEach((r) =>
    marks.push(['borderLabel', x + r.x, headerTop + r.y, r.size, r.text]),
  );
  page.header?.runs.forEach((r) =>
    marks.push([r.arabic ? 'title' : 'label', x + r.x, headerTop + r.y, r.size, r.text]),
  );
  if (s.number !== 'Off') {
    const pos = (s.number === 'Inner') === innerRight ? x + width - 9 : x + 9;
    marks.push([
      'label',
      s.number === 'Center' ? center : pos,
      h - bleed - pt(s.bottom + s.foot / 2) + 3,
      9,
      printedPage(s, page.n),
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
      const size = Math.min(13, s.size * 0.78, width / (em + 4));
      if (size < 5) {
        throw Error(`Page ${page.n} is too narrow for the surah heading. Increase the page width.`);
      }
      const cy = cursor + heading(s) / 2;
      marks.push(['surah', center, cy + size * latinBaseline, size, name, word.c]);
      cursor += heading(s);
    }
    if (s.bismillah && hasBismillah(word)) {
      const band = prayer(s);
      // Match the Arabic letter height independently of the space reserved for the opening.
      marks.push(['bismillah', center, cursor + band / 2, s.size * 1.3, basmala]);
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
          mid,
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
