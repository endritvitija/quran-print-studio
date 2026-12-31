/* eslint-disable max-lines */
/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import {
  ArrowDownUp,
  BookOpen,
  ChevronDown,
  FileText,
  Tags,
  Languages,
  LayoutList,
  Scan,
  SlidersHorizontal,
  Type,
  MoveVertical,
  LucideIcon,
  Save,
  Download,
  LockKeyhole,
} from 'lucide-react';

import BookLabels from './BookLabels';
import {
  compact,
  quranBorder,
  compactStyle,
  traditional,
  defaults,
  Settings,
  options,
  pageDefaults,
  Format,
  limits,
  units,
  checkSettings,
} from './engine/settings';
import type { MarginField } from './guides/geometry';
import Numeric from './Numeric';
import SmartPagination from './SmartPagination';
import css from './Studio.module.scss';
import { download, Store } from './usePresets';

type Key = keyof Settings;
const physical: Key[] = [
  'width',
  'height',
  'top',
  'bottom',
  'inner',
  'outer',
  'gutter',
  'bleed',
  'head',
  'foot',
  'minMargin',
];
interface SettingsPanelProps {
  store: Store;
  panel: 'book' | 'page';
  onGuideFocus?: (key?: MarginField) => void;
  unit: keyof typeof units;
  setUnit: (unit: keyof typeof units) => void;
}

export default function SettingsPanel({
  store,
  panel,
  onGuideFocus,
  unit,
  setUnit,
}: SettingsPanelProps): JSX.Element {
  const { s, edit, save, restore, remove, name, custom, list } = store;
  const classic = compact(s);
  const field = (key: Key, label: string, onFocusChange?: (focused: boolean) => void) => {
    const value = s[key];
    const choices = options[key as keyof typeof options];
    const change = (v: string | number | boolean) => edit({ [key]: v });
    if (typeof value === 'boolean') {
      return (
        <label htmlFor={`print-${key}`} key={key} className={css.check}>
          <input
            id={`print-${key}`}
            type="checkbox"
            checked={value}
            onChange={() => {
              if (key === 'headerPage' && !value) edit({ headerPage: true, number: 'Off' });
              else change(!value);
            }}
          />
          {label}
        </label>
      );
    }
    if (choices) {
      return (
        <label
          htmlFor={`print-${key}`}
          key={key}
          className={['mode', 'frame', 'palette'].includes(key) ? css.wide : undefined}
        >
          {label}
          <select
            id={`print-${key}`}
            aria-label={label}
            value={String(value)}
            onChange={(e) => {
              const v = e.target.value;
              if (key === 'format') edit(pageDefaults(v as Format));
              else if (key === 'mode' && v === traditional) {
                edit({
                  ...compactStyle,
                  head: Math.max(6, s.head),
                  headerPage: ['Off', 'Center'].includes(s.number),
                  number: s.number === 'Center' ? 'Off' : s.number,
                });
              } else if (key === 'mode' && classic) {
                edit({
                  mode: v,
                  line: defaults.line,
                  leading: defaults.leading,
                  minGap: defaults.minGap,
                  maxGap: defaults.maxGap,
                  space: defaults.space,
                  gap: defaults.gap,
                  number: s.headerPage ? 'Center' : s.number,
                  foot: s.headerPage ? Math.max(4, s.foot) : s.foot,
                });
              } else if (key === 'frame' && v === quranBorder && s.number === 'Center') {
                edit({ frame: v, number: 'Off', headerPage: true });
              } else if (key === 'frame' && v !== quranBorder && s.headerPage) {
                edit({ frame: v, number: 'Center', headerPage: false, foot: Math.max(4, s.foot) });
              } else if (key === 'number' && classic && v !== 'Off') {
                edit({ number: v, foot: Math.max(4, s.foot), headerPage: false });
              } else change(typeof value === 'number' ? +v : v);
            }}
          >
            {choices.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      );
    }
    if (key === 'color' || key.endsWith('Ink')) {
      return (
        <label htmlFor={`print-${key}`} key={key}>
          {label}
          <input
            id={`print-${key}`}
            type="color"
            value={String(value)}
            onChange={(e) => change(e.target.value)}
          />
        </label>
      );
    }
    const length = physical.includes(key);
    const distance =
      classic &&
      [
        'minGap',
        'preferredGap',
        'maxGap',
        'gap',
        'space',
        'surahSpace',
        'minWord',
        'minSpace',
      ].includes(key);
    let factor = length ? units.mm / units[unit] : 1;
    if (distance) factor = 1 / units[unit];
    const dimensionless = ['rows', 'target', 'firstPage', 'leading', 'line'].includes(key);
    let suffix = dimensionless ? '' : 'pt';
    if (length || distance) suffix = unit;
    const [min, max] = limits[key] || [0, 200];
    let step = 0.5;
    if (distance || key === 'thickness') step = 0.1;
    if ((length || distance) && unit === 'in') step = 0.01;
    if (['rows', 'target', 'firstPage'].includes(key)) step = 1;
    if (['line', 'leading'].includes(key)) step = 0.05;
    return (
      <Numeric
        key={key + unit}
        id={`print-${key}`}
        label={label}
        value={Number(value) * factor}
        unit={suffix}
        low={min * factor}
        high={max * factor}
        step={step}
        onFocusChange={onFocusChange}
        onChange={(v) => change(+(v / factor).toFixed(5))}
      />
    );
  };
  const group = (Icon: LucideIcon, title: string, children: React.ReactNode) => (
    <details name={panel === 'book' ? 'book-settings' : undefined}>
      <summary>
        <Icon size={16} />
        {title}
        <ChevronDown size={15} />
      </summary>
      <div className={css.fields}>{children}</div>
    </details>
  );
  if (panel === 'page') {
    const margin = (key: MarginField, label: string) =>
      field(key, label, (focused) => onGuideFocus?.(focused ? key : undefined));
    return (
      <div className={css.sections}>
        {group(
          FileText,
          'Document',
          <>
            {field('format', 'Book format')}
            <label htmlFor="print-orientation">
              Orientation
              <select
                id="print-orientation"
                value={s.landscape ? 'Landscape' : 'Portrait'}
                onChange={(e) => edit({ landscape: e.target.value === 'Landscape' })}
              >
                <option>Portrait</option>
                <option>Landscape</option>
              </select>
            </label>
            <label htmlFor="print-units">
              Units
              <select
                id="print-units"
                value={unit}
                onChange={(e) => setUnit(e.target.value as keyof typeof units)}
              >
                {Object.keys(units).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label htmlFor="print-binding">
              Binding
              <select
                id="print-binding"
                aria-label="Binding"
                value={s.rtl ? 'Right to left' : 'Left to right'}
                onChange={(e) => edit({ rtl: e.target.value === 'Right to left' })}
              >
                <option>Right to left</option>
                <option>Left to right</option>
              </select>
            </label>
            {s.format === 'Custom' && (
              <>
                {field('width', 'Width')}
                {field('height', 'Height')}
              </>
            )}
            {field('duplex', 'Mirror margins for two-sided printing')}
          </>,
        )}
        {group(
          Scan,
          'Margins',
          <>
            {margin('top', 'Top')}
            {margin('bottom', 'Bottom')}
            {margin('inner', 'Inner')}
            {margin('outer', 'Outer')}
            {margin('gutter', 'Binding gutter')}
            {margin('bleed', 'Bleed')}
            {margin('head', 'Header height')}
            {margin('foot', 'Footer height')}
          </>,
        )}
        {group(
          MoveVertical,
          'Spacing',
          <>
            {field('minGap', 'Min word gap')}
            {classic && field('preferredGap', 'Preferred gap')}
            {field('maxGap', 'Max word gap')}
            {field('space', 'Row gap')}
            {field('gap', 'Text gap')}
            {field('surahSpace', 'Surah gap')}
          </>,
        )}
      </div>
    );
  }
  return (
    <div className={css.sections}>
      {classic &&
        group(
          BookOpen,
          'Traditional style',
          <>
            {field('palette', 'Word colors')}
            {field('markerStyle', 'Ayah style')}
            {s.palette === 'Custom' && (
              <>
                {field('primaryInk', 'First color')}
                {field('secondaryInk', 'Second color')}
              </>
            )}
            {field('frame', 'Page frame')}
            {field('divider', 'Separators')}
            {s.divider !== 'None' && (
              <>
                {field('dividerInk', 'Rule color')}
                {field('thickness', 'Thickness')}
              </>
            )}
            {field('autoRows', 'Optimize rows automatically')}
            {!s.autoRows && field('rows', 'Max rows per page')}
          </>,
        )}
      {group(
        Tags,
        'Book labels',
        <>
          <BookLabels store={store} />
          <div className={css.wide}>{field('firstPage', 'Starting page number')}</div>
        </>,
      )}
      {group(
        Type,
        'Arabic typography',
        <>
          {field('arabic', 'Typeface')}
          {field('size', 'Arabic size')}
          {field('leading', 'Line height')}
          {field('align', 'Vertical align')}
        </>,
      )}
      {group(
        Languages,
        'Albanian typography',
        <>
          {field('latin', 'Font family')}
          {field('translation', 'Albanian size')}
          {field('line', 'Line height')}
          {field('weight', 'Weight')}
          {!classic && field('color', 'Text color')}
          {field('wrap', 'Preferred width')}
        </>,
      )}
      {group(
        LayoutList,
        'Layout',
        <>
          {field('mode', 'Layout mode')}
          {field('justify', 'Alignment')}
          {s.mode === 'Fixed lines' && (
            <>
              {field('rows', 'Rows per page')}
              {field('strict', 'Require the chosen row count')}
            </>
          )}
          {s.mode === 'Original Mushaf' ? (
            <p>
              Preserves source word lines and pages. Markers stay with their final word. Calculate
              the exact count to check compatibility or optimize to fit within your limits.
            </p>
          ) : (
            <>
              {field('start', 'Surah start')}
              {field('separateOpening', 'Separate opening pages')}
              {s.separateOpening && (
                <p>
                  When starting at 1:1, page 1 contains El-Fatiha and page 2 contains El-Bekare 1–5.
                </p>
              )}
            </>
          )}
        </>,
      )}
      {group(
        BookOpen,
        'Book elements',
        <>
          {field('headers', 'Surah headings')}
          {field('bismillah', 'Opening Bismillah')}
          {field('markers', 'Ayah markers')}
          {field('running', classic ? 'Albanian surah name' : 'Running surah name')}
          {classic && (
            <>
              {field('arabicTitle', 'Arabic surah name')}
              {field('surahNumber', 'Surah number')}
              {field('ayahRange', 'Ayah range')}
              {s.frame === quranBorder && field('headerPage', 'Page number in border')}
            </>
          )}
          {field('juz', 'Show xhuz name')}
          {field('number', classic ? 'Footer numbers' : 'Page numbers')}
          {!classic && field('border', 'Fine border')}
        </>,
      )}
      {group(SlidersHorizontal, 'Smart Pagination', <SmartPagination store={store} />)}
      {group(
        SlidersHorizontal,
        'Optimization',
        <>
          {field('goal', 'Objective')}
          {field('target', 'Target pages')}
          {field('minWord', 'Min word gap')}
          {field('minSpace', 'Min row gap')}
          {field('allowFonts', 'Allow font reduction')}
          {field('minSize', 'Min Arabic')}
          {field('minTranslation', 'Min Albanian')}
          {field('allowMargins', 'Allow margin reduction')}
          {field('minMargin', 'Min margin')}
          <p>
            <LockKeyhole size={12} /> Lock settings · paper size always stays fixed
          </p>
          {field('lockArabic', 'Arabic size')}
          {field('lockLatin', 'Albanian size')}
          {field('lockMargins', 'Margins')}
          {field('lockWrap', 'Wrapping')}
          {field('lockSpace', 'Word and row spacing')}
          {field('lockGap', 'Text gap')}
          {field('lockSurah', 'Surah gap')}
        </>,
      )}
      {group(
        Save,
        'Presets',
        <>
          <button type="button" onClick={() => save('Duplicate')}>
            Duplicate
          </button>
          <button type="button" disabled={!custom[name]} onClick={() => save('Rename')}>
            Rename
          </button>
          <button type="button" onClick={() => edit(list[name])}>
            <ArrowDownUp size={13} /> Reset
          </button>
          <button type="button" disabled={!custom[name]} onClick={remove}>
            Delete
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                checkSettings(s);
                download(new Blob([JSON.stringify(s, null, 2)]), 'print-settings.json');
              } catch (e) {
                window.alert((e as Error).message);
              }
            }}
          >
            <Download size={14} /> JSON
          </button>
          <label htmlFor="print-import-json" className={css.upload}>
            Import JSON
            <input
              id="print-import-json"
              type="file"
              accept=".json"
              onChange={(e) => {
                restore(e.target.files?.[0]);
                const input = e.target;
                input.value = '';
              }}
            />
          </label>
        </>,
      )}
    </div>
  );
}
