/* eslint-disable i18next/no-literal-string -- Print Studio uses English controls. */
import {
  DEFAULT_SMART_PAGINATION as recommended,
  modes,
  SmartPaginationSettings,
} from './engine/smartSettings';
import paginationFields from './paginationFields';
import css from './Studio.module.scss';
import type { Store } from './usePresets';

export default function SmartPagination({ store }: { store: Store }) {
  const p = store.s.pagination;
  const change = (patch: Partial<SmartPaginationSettings>) =>
    store.edit({ pagination: { ...p, ...patch } });
  const { toggle, number } = paginationFields(p, change);
  return (
    <>
      {toggle('enabled', 'Enable Smart Pagination', 'Use measured page breaks.')}
      <label
        className={css.smartField}
        htmlFor="smart-mode"
        title="Strict allows no extra pages. Balanced allows 2% and Readability allows 5%."
      >
        Optimization Mode
        <select
          id="smart-mode"
          aria-label="Optimization Mode"
          value={p.mode}
          onChange={(e) => {
            const mode = e.target.value as SmartPaginationSettings['mode'];
            change({
              mode,
              maxPageIncreasePercent: mode === 'custom' ? p.maxPageIncreasePercent : modes[mode],
            });
          }}
        >
          <option value="strict">Strict</option>
          <option value="balanced">Balanced</option>
          <option value="readability">Readability</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {number(
        'maxPageIncreasePercent',
        'Maximum Page Increase',
        'Editing this limit selects Custom. Only whole additional pages are allowed.',
        '%',
      )}
      {toggle('keepAyahsTogether', 'Keep Ayahs Together', 'Prefer complete ayahs at page breaks.')}
      {toggle(
        'keepShortSurahsTogether',
        'Keep Short Surahs Together',
        'Keep short surahs on one page when space permits.',
      )}
      {toggle('preventOrphanRows', 'Prevent Orphan Rows', 'Avoid isolated continuations.')}
      {toggle(
        'preferSurahEndings',
        'Prefer Surah Page Endings',
        'Favor a surah boundary when the page is sufficiently full.',
      )}
      <details className={css.wide}>
        <summary>Advanced</summary>
        <div className={css.advanced}>
          {number(
            'minContinuationRows',
            'Minimum Continuation Rows',
            'Preferred minimum rows after an unavoidable split.',
          )}
          {number(
            'lookbackRows',
            'Lookback Rows',
            'Rows to reconsider near a break. Difficult splits get a second search up to ten rows.',
          )}
          {number(
            'lookaheadPages',
            'Lookahead Pages',
            'Compare the next one to five pages. Larger windows take longer.',
          )}
          {number(
            'shortSurahThreshold',
            'Short Surah Threshold',
            'Maximum share of one page for strong surah protection.',
            '%',
          )}
          {number(
            'preferredMinPageUtilization',
            'Preferred Minimum Page Utilization',
            'Penalize excess whitespace below this fill level.',
            '%',
          )}
          {toggle(
            'adaptiveHorizontalSpacing',
            'Adaptive Horizontal Spacing',
            'Tighten gaps when needed. Short surah openings can exceed the usual maximum gap to fill the row.',
          )}
          {toggle(
            'adaptiveVerticalSpacing',
            'Adaptive Vertical Spacing',
            'Reduce spacing evenly across a page only when needed.',
          )}
          {toggle(
            'adaptiveTranslationWrapping',
            'Adaptive Translation Wrapping',
            'Reconsider line breaks at spaces in the Albanian translation.',
          )}
          <strong className={css.wide}>Spacing limits</strong>
          {number(
            'minWordGap',
            'Minimum Word Gap',
            'Smallest permitted adaptive gap between word blocks.',
            'mm',
          )}
          {number(
            'minRowGap',
            'Minimum Row Gap',
            'Minimum gap between rows, excluding separators.',
            'mm',
          )}
          {number(
            'minTranslationGap',
            'Minimum Translation Gap',
            'Minimum space between Arabic and Albanian.',
            'mm',
          )}
          {number('minSurahGap', 'Minimum Surah Gap', 'Minimum space after a surah opening.', 'mm')}
          <strong className={css.wide}>Locked settings</strong>
          {toggle(
            'lockArabicFontSize',
            'Lock Arabic Font Size',
            'Keep the Arabic font size when optimizing.',
          )}
          {toggle(
            'lockTranslationFontSize',
            'Lock Translation Font Size',
            'Keep the Albanian font size when optimizing.',
          )}
          {toggle('lockMargins', 'Lock Margins', 'Keep all paper margins when optimizing.')}
          {toggle(
            'lockPageSize',
            'Lock Physical Page Size',
            'Keep the selected dimensions. Automatic pagination always preserves paper size.',
          )}
        </div>
      </details>
      <button type="button" className={css.wide} onClick={() => change(recommended)}>
        Reset to Recommended Settings
      </button>
    </>
  );
}
