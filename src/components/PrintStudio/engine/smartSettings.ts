export const modes = { strict: 0, balanced: 2, readability: 5, custom: 2 };
// Point costs are relative to one physical page. Fractions are measured on fresh pages.
export const defaultWeights = {
  page: 2000,
  ayah: [500, 350, 200, 80, 20],
  thresholds: [0.1, 0.25, 0.5, 1],
  isolatedSurah: 450,
  word: 400,
  continuation: 160,
  shortSurah: 180,
  naturalEnding: 45,
  whitespace: 4400,
  compression: 110,
  variation: 90,
};

function checkWeights(weights: typeof defaultWeights) {
  (Object.keys(defaultWeights) as (keyof typeof defaultWeights)[]).forEach((key) => {
    const v = weights?.[key];
    const expected = defaultWeights[key];
    const valid = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1000000;
    if (Array.isArray(expected)) {
      if (!Array.isArray(v) || v.length !== expected.length || !v.every(valid)) {
        throw Error(`Invalid pagination weights for ${key}.`);
      }
    } else if (typeof v !== 'number' || !valid(v)) {
      throw Error(`Invalid pagination weight for ${key}.`);
    }
  });
  const { thresholds } = weights;
  if (thresholds[3] !== 1 || thresholds.some((n, i) => n <= (thresholds[i - 1] ?? 0))) {
    throw Error('Ayah height thresholds must increase up to one full page.');
  }
}
export interface SmartPaginationSettings {
  weights: typeof defaultWeights;
  enabled: boolean;
  mode: keyof typeof modes;
  maxPageIncreasePercent: number;
  keepAyahsTogether: boolean;
  keepShortSurahsTogether: boolean;
  preventOrphanRows: boolean;
  preferSurahEndings: boolean;
  minContinuationRows: number;
  lookbackRows: number;
  maxLookbackRows: number;
  lookaheadPages: number;
  shortSurahThreshold: number;
  preferredMinPageUtilization: number;
  adaptiveHorizontalSpacing: boolean;
  adaptiveVerticalSpacing: boolean;
  adaptiveTranslationWrapping: boolean;
  minWordGap: number;
  minRowGap: number;
  minTranslationGap: number;
  minSurahGap: number;
  lockArabicFontSize: boolean;
  lockTranslationFontSize: boolean;
  lockMargins: boolean;
  lockPageSize: boolean;
}

export const DEFAULT_SMART_PAGINATION: SmartPaginationSettings = {
  weights: defaultWeights,
  enabled: true,
  mode: 'balanced',
  maxPageIncreasePercent: 2,
  keepAyahsTogether: true,
  keepShortSurahsTogether: true,
  preventOrphanRows: true,
  preferSurahEndings: true,
  minContinuationRows: 2,
  lookbackRows: 5,
  maxLookbackRows: 10,
  lookaheadPages: 2,
  shortSurahThreshold: 0.4,
  preferredMinPageUtilization: 0.85,
  adaptiveHorizontalSpacing: true,
  adaptiveVerticalSpacing: true,
  adaptiveTranslationWrapping: true,
  minWordGap: 0.8,
  minRowGap: 0.6,
  minTranslationGap: 0.5,
  minSurahGap: 2,
  lockArabicFontSize: true,
  lockTranslationFontSize: true,
  lockMargins: true,
  lockPageSize: true,
};

export const smartLimits = {
  maxPageIncreasePercent: [0, 100],
  minContinuationRows: [1, 10],
  lookbackRows: [1, 10],
  maxLookbackRows: [1, 10],
  lookaheadPages: [1, 5],
  shortSurahThreshold: [0.01, 1],
  preferredMinPageUtilization: [0.01, 1],
  minWordGap: [0.1, 20],
  minRowGap: [0.1, 20],
  minTranslationGap: [0.1, 20],
  minSurahGap: [0.1, 20],
};
export function checkSmart(p: SmartPaginationSettings): void {
  if (!p || !Object.keys(modes).includes(p.mode)) throw Error('Invalid Smart Pagination mode.');
  const keys = Object.keys(DEFAULT_SMART_PAGINATION) as (keyof SmartPaginationSettings)[];
  keys.forEach((key) => {
    const v = p[key];
    if (typeof v !== typeof DEFAULT_SMART_PAGINATION[key]) throw Error(`Invalid ${key}.`);
    if (typeof v === 'number') {
      const [min, max] = smartLimits[key as keyof typeof smartLimits];
      if (
        !Number.isFinite(v) ||
        v < min ||
        v > max ||
        (/(Rows|Pages)$/.test(key) && !Number.isInteger(v))
      ) {
        throw Error(`Invalid ${key}. Choose a value between ${min} and ${max}.`);
      }
    }
  });
  checkWeights(p.weights);
  if (p.lookbackRows > p.maxLookbackRows) throw Error('Reduce the lookback row count.');
}

export function maximumPages(count: number, p: SmartPaginationSettings): number {
  const percent = p.mode === 'custom' ? p.maxPageIncreasePercent : modes[p.mode];
  return count + Math.floor((count * percent) / 100);
}
