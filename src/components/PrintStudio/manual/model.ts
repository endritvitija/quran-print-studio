/* eslint-disable no-bitwise, max-lines, react-func/max-lines-per-function -- Non-cryptographic content fingerprints and metadata validation. */
import type { Page, Placed } from '../engine/paginate';
import type { Settings } from '../engine/settings';
import type { Word } from '../engine/source';

export const groups = {
  Typography: ['size', 'leading', 'translation', 'line', 'wrap'],
  Margins: ['top', 'bottom', 'inner', 'outer', 'head', 'foot'],
  Spacing: [
    'minGap',
    'preferredGap',
    'maxGap',
    'space',
    'gap',
    'surahSpace',
    'prayerTop',
    'prayerBottom',
  ],
  Alignment: [
    'justify',
    'rows',
    'vertical',
    'offset',
    'maxStretch',
    'contentWidth',
    'contentHeight',
  ],
  Decorations: [
    'border',
    'headers',
    'bismillah',
    'titleAlign',
    'prayerAlign',
    'prayerScale',
    'titleSize',
    'borderInset',
    'borderWeight',
  ],
  Labels: ['running', 'juz', 'number', 'headerSize', 'footerSize', 'headerRule', 'footerStyle'],
} as const;
export type Key = (typeof groups)[keyof typeof groups][number];
export type Style = Partial<Pick<Settings, Extract<keyof Settings, Key>>> & {
  vertical?: string;
  offset?: number;
  maxStretch?: number;
  contentWidth?: number;
  contentHeight?: number;
};
export interface Span {
  start: number;
  end: number;
  first: string;
  last: string;
  signature: string;
}
export interface WordStyle {
  before?: number;
  after?: number;
  width?: number;
  lines?: number;
  cuts?: number[];
}
export interface RowStyle {
  end: number;
  above?: number;
  below?: number;
  gap?: number;
  align?: string;
  locked?: boolean;
}
export interface AyahStyle {
  together?: boolean;
  before?: boolean;
  after?: boolean;
  width?: number;
}
export type Lock = 'Content' | 'Layout' | 'Full';
export type Snapshot = {
  rows: Omit<Placed, 'cells'>[];
  cells: number[][][];
  used: number;
  style: Settings;
  dedicated?: boolean;
};
export interface Patch extends Span {
  style: Style;
  lock?: Lock;
  frozen?: Snapshot;
  pageBreak?: 'Fixed' | 'Locked';
  original: number;
  dedicated?: boolean;
  recompose?: boolean;
}
export type Status = 'Unreviewed' | 'Edited' | 'Reviewed' | 'Approved' | 'Needs review' | 'Errors';
export interface Note {
  id: string;
  index: number;
  anchor: string;
  kind: string;
  text: string;
  resolved: boolean;
}
export interface Manual {
  schema: 1;
  pages: Patch[];
  chapters: Record<number, Style>;
  words: Record<number, WordStyle>;
  rows: Record<number, RowStyle>;
  ayahs: Record<number, AyahStyle>;
  breaks: Record<number, 'Fixed' | 'Locked'>;
  reviews: Record<number, { status: Status; fingerprint: string; anchor: string }>;
  notes: Note[];
}
export const empty = (): Manual => ({
  schema: 1,
  pages: [],
  chapters: {},
  words: {},
  rows: {},
  ayahs: {},
  breaks: {},
  reviews: {},
  notes: [],
});
export function clean(s: Settings): Settings {
  if (!s.manual) return s;
  const base = { ...s };
  delete base.manual;
  return base;
}
export const start = (p: Page) => p.rows[0]?.cells[0].word;
export const end = (p: Page) => p.rows.at(-1)?.cells.at(-1)?.word;
export const content = (p: Page) => p.rows.flatMap((r) => r.cells.map((c) => c.word));
export const mm = (points: number) => +((points * 25.4) / 72).toFixed(3);
export const ayah = (w: Word) => w.index - w.p + 1;
export const styleFor = (p: Page, s: Settings) => p.local ?? clean(s);
export const patchFor = (m: Manual, p: Page) => m.pages.find((a) => a.start === start(p)?.index);
export function digest(value: unknown) {
  const text = JSON.stringify(value);
  let a = 0x811c9dc5;
  let b = 5381;
  for (let i = 0; i < text.length; i += 1) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return [a, b].join('.');
}
export function span(words: Word[]): Span {
  const head = words[0];
  const tail = words.at(-1);
  if (!head || !tail) throw Error('This would leave an empty page. Move a smaller range.');
  return {
    start: head.index,
    end: tail.index,
    first: head.id,
    last: tail.id,
    signature: digest(words.map((w) => [w.id, w.ar, w.sq, w.glyph, w.markerGlyph, w.end])),
  };
}
export const makePatch = (page: Page, words = content(page)): Patch => ({
  ...span(words),
  style: {},
  original: page.n,
  dedicated: page.dedicated,
});
export function assertManual(m: Manual) {
  if (
    !m ||
    m.schema !== 1 ||
    !Array.isArray(m.pages) ||
    !Array.isArray(m.notes) ||
    [m.rows, m.ayahs, m.breaks, m.words, m.chapters, m.reviews].some(
      (v) =>
        !v ||
        typeof v !== 'object' ||
        Array.isArray(v) ||
        Object.keys(v).some((k) => !/^\d+$/.test(k)),
    )
  ) {
    throw Error('Invalid manual editing data. Check the project version.');
  }
  const keys: string[] = Object.values(groups).flat();
  Object.entries(m.rows).forEach(([key, r]) => {
    if (
      !Number.isInteger(r.end) ||
      r.end < Number(key) ||
      r.end >= 77429 ||
      [r.above, r.below, r.gap].some((v) => v !== undefined && (!Number.isFinite(v) || v < 0)) ||
      (r.align && !['Smart', 'Right', 'Center'].includes(r.align))
    ) {
      throw Error(`Invalid row override at source word ${key}.`);
    }
  });
  Object.values(m.words).forEach((w) => {
    if (w.lines !== undefined && (!Number.isInteger(w.lines) || w.lines < 0 || w.lines > 3)) {
      throw Error('Invalid translation line preference.');
    }
  });
  if (
    m.notes.some(
      (n) =>
        typeof n.text !== 'string' || !Number.isInteger(n.index) || n.index < 0 || n.index >= 77429,
    )
  ) {
    throw Error('Invalid editorial note.');
  }
  if (Object.keys(m.chapters).some((c) => Number(c) < 1 || Number(c) > 114)) {
    throw Error('Invalid Surah anchor.');
  }
  [...m.pages.map((p) => p.style), ...Object.values(m.chapters)].forEach((style) => {
    if (!style || Object.keys(style).some((key) => !keys.includes(key))) {
      throw Error('Unsupported manual setting. Check the project version.');
    }
  });
  let last = -1;
  [...m.pages]
    .sort((a, b) => a.start - b.start)
    .forEach((p) => {
      if (
        !Number.isInteger(p.start) ||
        !Number.isInteger(p.end) ||
        p.start <= last ||
        p.start > p.end ||
        p.end >= 77429 ||
        !p.first ||
        !p.last ||
        !!p.frozen !== (p.lock === 'Layout' || p.lock === 'Full') ||
        (p.lock && !['Content', 'Layout', 'Full'].includes(p.lock))
      ) {
        throw Error('Conflicting page anchors. Review manual changes.');
      }
      last = p.end;
    });
}
