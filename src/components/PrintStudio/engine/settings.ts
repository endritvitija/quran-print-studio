/* eslint-disable @typescript-eslint/naming-convention -- Format and typeface names are display strings. */
/* eslint-disable max-lines */
import { assertManual } from '../manual/model';

import { checkSmart, DEFAULT_SMART_PAGINATION, modes } from './smartSettings';
import { v2 } from './v2';

export const formats = {
  A4: [210, 297],
  A5: [148, 210],
  'ISO B5': [176, 250],
  'JIS B5': [182, 257],
  B6: [125, 176],
  'US Letter': [215.9, 279.4],
  '6 × 9 in': [152.4, 228.6],
  '7 × 10 in': [177.8, 254],
  '8 × 10 in': [203.2, 254],
  Custom: [176, 250],
};
export type Format = keyof typeof formats;
export const units = { mm: 72 / 25.4, in: 72, pt: 1 };
export const pt = (mm: number) => mm * units.mm;
export const pixels = (points: number) => (points * 96) / 72;
export const pageDefaults = (format: Format) => {
  const [width, height] = formats[format];
  let margins = [12, 14, 16, 10];
  if (width >= 200) margins = [15, 15, 18, 12];
  if (width < 160) margins = [10, 11, 14, 9];
  const [top, bottom, inner, outer] = margins;
  return { format, width, height, top, bottom, inner, outer };
};
export const traditional = 'Traditional Compact Mushaf';
export const quranBorder = 'Quran border';
const bookDefaults = {
  openingLayout: 'Rounded',
  openingVertical: 'Center',
  openingHorizontal: 'Center',
  openingWidth: 100,
  openingOffset: 0,
  openingGap: 0,
  openingFrame: 'Inherit',
  openingTitle: 'Inherit',
  openingScale: 100,
  titleArabic: true,
  titleMeaning: true,
  titlePlace: true,
  titleName: true,
  titleSize: 13,
  titleWeight: 600,
  titleAlign: 'Center',
  titleTop: 0,
  titleBottom: 0,
  prayerScale: 100,
  prayerAlign: 'Center',
  prayerTop: 0,
  prayerBottom: 0,
  translationAlign: 'Center',
  arabicInk: '#101010',
  headingInk: '#101010',
  headerInk: '#101010',
  footerInk: '#101010',
  markerInk: '#101010',
  borderInk: '#777777',
  borderInset: 2.2,
  borderWeight: 0.45,
  footerSize: 9,
  footerStyle: 'Plain',
  headerSize: 10,
  headerRule: false,
  headerReverse: false,
  pagination: DEFAULT_SMART_PAGINATION,
  separateOpening: true,
  surahNames: {} as Record<number, string>,
  xhuzNames: {} as Record<number, string>,
  firstPage: 1,
};
export const traditionalFields = {
  preferredGap: pt(1.5),
  palette: 'Black and dark gold',
  primaryInk: '#171717',
  secondaryInk: '#80602D',
  divider: 'Dotted',
  dividerInk: '#C8C3B6',
  thickness: 0.3,
  frame: quranBorder,
  markerStyle: 'Medallion',
  arabicTitle: false,
  surahNumber: false,
  ayahRange: false,
  headerPage: true,
  autoRows: true,
};
export const compactStyle = {
  mode: traditional,
  line: 1.15,
  leading: 1.25,
  minGap: pt(1),
  ...traditionalFields,
  maxGap: pt(3),
  space: pt(1.2),
  gap: pt(0.7),
};
export const defaults = {
  ...bookDefaults,
  ...traditionalFields,
  ...pageDefaults('ISO B5'),
  landscape: false,
  rtl: true,
  duplex: true,
  gutter: 2,
  bleed: 0,
  head: 6,
  foot: 7,
  arabic: v2,
  size: 16,
  leading: 1.42,
  align: 'Middle',
  latin: 'Source Serif 4',
  translation: 8.5,
  weight: 400,
  color: '#141414',
  line: 1.22,
  wrap: 78,
  gap: 2,
  minGap: 5,
  maxGap: 20,
  space: 6,
  surahSpace: 6,
  mode: 'Smart',
  rows: 12,
  strict: false,
  justify: 'Smart',
  start: 'Continue',
  headers: true,
  bismillah: true,
  markers: true,
  running: true,
  juz: true,
  number: 'Center',
  border: false,
  goal: 'Balanced',
  target: 800,
  minSize: 14,
  minTranslation: 8,
  minMargin: 9,
  minWord: 3,
  minSpace: 3,
  allowFonts: false,
  allowMargins: false,
  lockArabic: false,
  lockLatin: false,
  lockSpace: false,
  lockMargins: false,
  lockWrap: false,
  lockGap: false,
  lockSurah: false,
};
export type Settings = typeof defaults & { manual?: import('../manual/model').Manual };
export const traditionalPreset = {
  ...defaults,
  ...compactStyle,
  top: 10,
  bottom: 10,
  inner: 15,
  outer: 9,
  gutter: 0,
  head: 7,
  foot: 0,
  number: 'Off',
  size: 17,
  translation: 8,
  rows: 15,
  surahSpace: 3,
  minWord: pt(1),
  minSpace: pt(1),
};
export const compact = (s: Settings) => s.mode === traditional;
export const separator = (s: Settings) => (compact(s) && s.divider !== 'None' ? s.thickness : 0);
export const presets: Record<string, Settings> = {
  'B5 — Book Edition': defaults,
  'B5 — Traditional Word-by-Word': traditionalPreset,
  'A4 — Balanced': { ...defaults, ...pageDefaults('A4'), size: 18, translation: 9 },
  'A4 — Large Print': {
    ...defaults,
    ...pageDefaults('A4'),
    size: 22,
    translation: 11,
    space: 9,
    goal: 'Maximum readability',
  },
  'B5 — Compact Edition': {
    ...defaults,
    size: 15,
    translation: 8,
    space: 4,
    gap: 1.5,
    minGap: 4,
    goal: 'Compact',
  },
};
const alignment = ['Left', 'Center', 'Right'];
export const options = {
  openingLayout: ['Rounded', 'Standard'],
  openingVertical: ['Center', 'Top', 'Bottom', 'Custom'],
  openingHorizontal: alignment,
  openingFrame: ['Inherit', 'Fine border', 'None'],
  openingTitle: ['Inherit', 'Name only', 'Hidden'],
  titleWeight: [400, 500, 600, 700],
  titleAlign: alignment,
  prayerAlign: alignment,
  translationAlign: alignment,
  footerStyle: ['Plain', 'Parentheses', 'Dashes'],
  format: Object.keys(formats),
  arabic: [v2, 'Naskh', 'Hafs + Naskh'],
  latin: ['Source Serif 4', 'Figtree'],
  weight: [400, 500, 600, 700],
  align: ['Top', 'Middle', 'Bottom'],
  palette: ['Black only', 'Black and dark gold', 'Black and olive', 'Custom'],
  divider: ['Dotted', 'Solid', 'None'],
  frame: ['None', 'Minimal double line', quranBorder],
  markerStyle: ['Black', 'Dark gold', 'Medallion'],
  mode: ['Smart', traditional, 'Fixed lines', 'Original Mushaf'],
  justify: ['Smart', 'Right', 'Center'],
  start: ['Continue', 'New page', 'Left page', 'Right page'],
  number: ['Center', 'Outer', 'Inner', 'Off'],
  goal: ['Maximum readability', 'Balanced', 'Compact', 'Minimum pages', 'Target pages'],
};
export const limits: Partial<Record<keyof Settings, number[]>> = {
  titleWeight: [400, 700],
  openingWidth: [45, 100],
  openingScale: [50, 160],
  openingGap: [0, 30],
  titleSize: [7, 20],
  prayerScale: [50, 160],
  footerSize: [6, 12],
  headerSize: [6, 12],
  borderInset: [1, 12],
  borderWeight: [0.1, 2],
  firstPage: [1, 99999],
  weight: [400, 700],
  width: [70, 600],
  height: [70, 600],
  size: [8, 60],
  translation: [5, 30],
  leading: [1, 3],
  line: [1.1, 3],
  thickness: [0.1, 3],
  preferredGap: [1, 150],
  minSize: [8, 60],
  minTranslation: [5, 30],
  rows: [1, 60],
  target: [1, 30000],
  wrap: [15, 500],
  minGap: [1, 100],
  maxGap: [1, 150],
  minWord: [1, 100],
  space: [1, 100],
  minSpace: [1, 100],
  bleed: [0, 20],
};
function contrast(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.05 + 0.2126 * r + 0.7152 * g + 0.0722 * b);
}
function checkCompact(s: Settings) {
  if (s.preferredGap < s.minGap || s.preferredGap > s.maxGap) {
    throw Error('Keep the preferred gap between the minimum and maximum.');
  }
  if (s.palette === 'Custom' && Math.min(contrast(s.primaryInk), contrast(s.secondaryInk)) < 4.5) {
    throw Error('Select darker word colors for at least 4.5 to 1 contrast on white.');
  }
  if (s.frame !== 'None' && Math.min(s.inner + s.gutter, s.outer, s.top, s.bottom) < 6) {
    throw Error('Allow at least 6 mm on each side for the frame and safe padding.');
  }
  if (
    (s.running || s.juz || s.headerPage || s.arabicTitle || s.surahNumber || s.ayahRange) &&
    s.head < 6
  ) {
    throw Error('Allow at least 6 mm for the traditional header.');
  }
}
function checkFields(s: Settings) {
  (Object.keys(defaults) as (keyof typeof defaults)[]).forEach((k) => {
    const v = s[k];
    const [low, high] = limits[k] || [0, 200];
    const allowed = options[k as keyof typeof options] as (number | string)[] | undefined;
    if (
      typeof v !== typeof defaults[k] ||
      (typeof v === 'number' && (!Number.isFinite(v) || v < low || v > high)) ||
      (allowed && !allowed.includes(v as string)) ||
      ((k === 'color' || k.endsWith('Ink')) && !/^#[0-9a-f]{6}$/i.test(String(v)))
    ) {
      throw Error(`Invalid ${k}. Check the setting and try again.`);
    }
  });
}
export const maxNameLength = 40;
function checkNames(names: Record<number, string>, count: number) {
  if (
    !names ||
    Array.isArray(names) ||
    Object.entries(names).some(
      ([id, value]) =>
        !/^[1-9]\d*$/.test(id) ||
        Number(id) > count ||
        typeof value !== 'string' ||
        value.length > maxNameLength ||
        /[\r\n]/.test(value),
    )
  ) {
    throw Error('Invalid printed names. Check the book labels.');
  }
}
// eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
function checkPreset(s: Settings): void {
  checkFields(s);
  checkSmart(s.pagination);
  checkNames(s.surahNames, 114);
  checkNames(s.xhuzNames, 30);
  if (!Number.isInteger(s.firstPage)) {
    throw Error('The starting page number must be a whole number.');
  }
  if (!Number.isInteger(s.rows) || !Number.isInteger(s.target)) {
    throw Error('Rows and target pages must be whole numbers.');
  }
  if (
    s.format !== 'Custom' &&
    (s.width !== formats[s.format][0] || s.height !== formats[s.format][1])
  ) {
    throw Error('Paper dimensions do not match the format. Choose Custom for other sizes.');
  }
  if (s.minGap > s.maxGap) throw Error('Increase the maximum word gap or lower the minimum.');
  if (compact(s)) checkCompact(s);
  if ((s.running || s.juz) && s.head < 4) {
    throw Error('Reserve at least 4 mm for the running header.');
  }
  if (s.number !== 'Off' && s.foot < 4) throw Error('Reserve at least 4 mm for the page number.');
  if (s.number !== 'Off' && s.footerSize > pt(s.foot)) {
    throw Error('Increase footer height to fit the page number.');
  }
  if (
    (s.border || s.openingFrame === 'Fine border') &&
    s.borderInset + 1 > Math.min(s.inner + s.gutter, s.outer, s.top, s.bottom)
  ) {
    throw Error('Decrease border inset or increase margins.');
  }
  if (s.border && Math.min(s.inner + s.gutter, s.outer, s.top, s.bottom) < 4) {
    throw Error('The border needs 4 mm of margin on each side.');
  }
}
export function checkSettings(s: Settings): void {
  checkPreset(s);
  if (s.inner + s.gutter <= s.outer) {
    throw Error('The inner margin plus the binding gutter must be wider than the outer margin.');
  }
}
export function upgradeSettings(value: Settings): Settings {
  const settings: Settings = {
    manual: undefined,
    ...bookDefaults,
    ...traditionalFields,
    ...value,
    pagination: {
      ...DEFAULT_SMART_PAGINATION,
      ...value.pagination,
      weights: { ...DEFAULT_SMART_PAGINATION.weights, ...value.pagination?.weights },
    },
  };
  const { pagination } = settings;
  if (pagination.mode !== 'custom') pagination.maxPageIncreasePercent = modes[pagination.mode];
  if (['Traditional geometric', 'Floral border'].includes(settings.frame)) {
    settings.frame = traditionalFields.frame;
    if (compact(settings) && settings.number === 'Center') {
      settings.headerPage = true;
      settings.number = 'Off';
    }
  }
  if (compact(settings) && settings.frame !== quranBorder && settings.headerPage) {
    settings.headerPage = false;
    settings.number = 'Center';
    settings.foot = Math.max(4, settings.foot);
  }
  // Keep older presets editable even when their binding margins need adjustment.
  if (settings.manual !== undefined) assertManual(settings.manual);
  checkPreset(settings);
  return settings;
}
export const isLeft = (s: Settings, n: number) => s.rtl === (n % 2 === 1);
const labelGap = 2; // mm between the running labels and the text block
export function geometry(s: Settings, n = 1, leftPage = isLeft(s, n)) {
  const w = pt(s.landscape ? s.height : s.width);
  const h = pt(s.landscape ? s.width : s.height);
  const bleed = pt(s.bleed);
  const innerRight = s.duplex ? leftPage : s.rtl;
  const x = bleed + pt(innerRight ? s.outer : s.inner + s.gutter);
  const borderHeader = compact(s) && s.frame === quranBorder;
  const headerGap = !borderHeader && (s.running || s.juz) ? labelGap : 0;
  const footerGap = s.number === 'Off' ? 0 : labelGap;
  const headerTop = bleed + pt(s.top);
  const frameHeight = h - pt(s.top + s.bottom);
  const y = headerTop + pt(s.head + headerGap);
  const width = w - pt(s.inner + s.outer + s.gutter);
  const height = frameHeight - pt(s.head + headerGap + s.foot + footerGap);
  if (width < 30 || height < 30) {
    throw Error('The margins leave too little room. Reduce the margins or enlarge the paper.');
  }
  return {
    w: w + 2 * bleed,
    h: h + 2 * bleed,
    bleed,
    x,
    y,
    width,
    height,
    innerRight,
    headerTop,
    frameHeight,
  };
}
