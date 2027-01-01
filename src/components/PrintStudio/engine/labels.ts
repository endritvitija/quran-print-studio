import type { Row } from './compose';
import type { Measure } from './measure';
import type { Settings } from './settings';
import { title, juz, names } from './source';

import chapters from '@/data/chapters/ar.json';

const arabicNames = Object.values(chapters);
export const arabicSurahName = (chapter: number): string =>
  arabicNames[chapter - 1].transliteratedName;

// surah-name-v4 maps s001 through s114 consecutively from U+E001 to U+E072.
export function surahGlyph(chapter: number): string {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > 114) {
    throw Error('Invalid surah number.');
  }
  return String.fromCodePoint(0xe000 + chapter);
}

export const surahName = (s: Settings, chapter: number): string =>
  s.surahNames[chapter]?.trim() || title(chapter);

export const surahCaption = (s: Settings, chapter: number): string =>
  `${chapter}. ${surahName(s, chapter)}`;

export function surahHeading(s: Settings, chapter: number): string {
  const { translatedName, revelationPlace } = names[chapter - 1];
  const place = revelationPlace === 'makkah' ? 'Mekke' : 'Medine';
  return [
    s.titleName ? surahCaption(s, chapter) : `${String(chapter)}.`,
    s.titleMeaning ? `(${translatedName})` : '',
    s.titlePlace ? `— ${place}` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

// Keep each number and name together, including when a custom name needs its own line.
export function captionLines(captions: string[], available: number, measure: Measure): string[] {
  const lines: string[] = [];
  captions.forEach((caption) => {
    const previous = lines[lines.length - 1];
    const combined = `${previous} — ${caption}`;
    if (previous && combined.length <= 200 && measure(combined).width <= available) {
      lines[lines.length - 1] = combined;
    } else {
      lines.push(caption);
    }
  });
  return lines;
}

export const xhuzName = (s: Settings, from: number, to = from): string => {
  const first = s.xhuzNames[from]?.trim();
  if (from === to) return first || `Xhuzi ${from}`;
  const last = s.xhuzNames[to]?.trim();
  if (!first && !last) return `Xhuzi ${from}–${to}`;
  return `${first || `Xhuzi ${from}`} – ${last || `Xhuzi ${to}`}`;
};

export const printedPage = (s: Settings, page: number): string => String(s.firstPage + page - 1);

export function sectionName(s: Settings, rows: Row[]): string {
  const first = rows[0].cells[0].word;
  const last = rows[rows.length - 1].cells;
  return xhuzName(s, juz(first), juz(last[last.length - 1].word));
}
