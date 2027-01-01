/* eslint-disable react-func/max-lines-per-function */
import { Measure, arabicInk } from './measure';
import { markerWidth, verseCaption } from './metrics';
import { first, intro, Page, openingSettings, separateOpening } from './paginate';
import { geometry, separator, Settings } from './settings';
import { floors } from './smart/fit';
import { Word } from './source';

export interface Issue {
  n: number;
  id: string;
  message: string;
}
export function validate(
  pages: Page[],
  words: Word[],
  settings: Settings,
  measure: Measure,
  complete: boolean,
  manualPage?: number,
) {
  const warnings: Issue[] = [];
  const { height, width } = geometry(settings);
  const minimum = floors(settings);
  let i = 0;
  pages.forEach(({ n, rows, blank, used }, index) => {
    const { spacing } = pages[index];
    if (spacing) {
      (Object.keys(minimum) as (keyof typeof minimum)[]).forEach((key) => {
        if (
          !Number.isFinite(spacing[key]) ||
          spacing[key] < minimum[key] - 0.001 ||
          spacing[key] > settings[key] + 0.001
        ) {
          throw Error(`Unsafe spacing on page ${n}.`);
        }
      });
    }
    const local = spacing ? { ...settings, ...spacing } : settings;
    const s = pages[index].dedicated ? openingSettings(local) : local;
    if (
      !Number.isFinite(used) ||
      n !== (manualPage ?? index + 1) ||
      (!rows.length && !blank) ||
      used > height + 0.01
    ) {
      throw Error(`Invalid page ${n}. Check page height or spacing.`);
    }
    if (blank) {
      if (rows.length || !['Left page', 'Right page'].includes(s.start)) {
        throw Error(`Unexpected blank on page ${n}. Check the opening side.`);
      }

      warnings.push({ n, id: '', message: 'Intentional blank for the selected opening side.' });
      return;
    }
    let bottom = pages[index].header?.extra ?? 0;
    rows.forEach((row, rowIndex) => {
      const { id } = first(row);
      if (
        row.y - intro(s, first(row)) <
          bottom + (rowIndex ? (manualPage ? 0 : s.space) + separator(s) : 0) - 0.01 ||
        row.y + row.height > height + 0.01
      ) {
        throw Error(`Overlapping rows on page ${n}, ${id}. Increase page height.`);
      }
      bottom = row.y + row.height;
      let right = width;
      row.cells.forEach((cell) => {
        const { word, x, marker, lines } = cell;
        const src = words[i];
        if (
          !src ||
          src.id !== word.id ||
          src.index !== word.index ||
          src.c !== word.c ||
          src.v !== word.v ||
          src.p !== word.p ||
          src.end !== word.end ||
          src.page !== word.page ||
          src.sq !== word.sq ||
          src.ar !== word.ar ||
          src.glyph !== word.glyph ||
          src.markerGlyph !== word.markerGlyph ||
          !word.ar ||
          !word.sq.trim() ||
          src.sq !== lines.join(' ') ||
          Boolean(marker) !== (src.end && s.markers)
        ) {
          throw Error(`Content mismatch on page ${n} at ${src?.id || id}. Verify source mapping.`);
        }
        const { ink, marker: base } = arabicInk(word, s, measure);
        const expectedMarker = base ? markerWidth(base, word.v, s, measure) : 0;
        const caption = marker ? verseCaption(word.v, marker, s, measure) : undefined;
        let previousBottom = row.baseline + ink.down;
        const fits = lines.every((line, k) => {
          const t = measure(line);
          const baseline = row.translationY + k * row.advance;
          const gap = baseline - t.up - previousBottom;
          previousBottom = baseline + t.down;
          return (
            t.width <= cell.width - marker &&
            gap >= (k ? 0 : s.gap) - 0.01 &&
            baseline + t.down <= row.height + 0.1
          );
        });
        if (
          !fits ||
          marker !== expectedMarker ||
          cell.caption?.text !== caption?.text ||
          cell.caption?.size !== caption?.size ||
          word.c !== first(row).c ||
          ![x, cell.width, row.y, row.height, row.translationY, row.baseline].every(
            Number.isFinite,
          ) ||
          ink.width > cell.width - marker ||
          ink.up > row.baseline ||
          x < -0.01 ||
          x + cell.width > right + 0.01
        ) {
          throw Error(
            `Unsafe glyph spacing on page ${n} at ${word.id}. Increase leading or paper width.`,
          );
        }
        right = x - (manualPage ? 1 : s.minGap);
        i += 1;
      });
    });
    if (
      used < height * 0.5 &&
      !(separateOpening(s, words[0]) && n <= 2) &&
      index < pages.length - 1 &&
      s.mode === 'Smart' &&
      s.start === 'Continue'
    ) {
      warnings.push({
        n,
        id: first(rows[0]).id,
        message: 'Less than half full. Check spacing or the following opening.',
      });
    }
  });
  if (!pages.length || (complete && i !== words.length)) {
    throw Error('Incomplete layout. Check the selection and recalculate.');
  }
  return { warnings, count: i };
}
