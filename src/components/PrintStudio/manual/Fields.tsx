/* eslint-disable no-param-reassign, no-nested-ternary, max-lines -- Shared controls dispatch to a scoped draft. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
/* eslint-disable react/no-multi-comp, @typescript-eslint/naming-convention */
import { useState } from 'react';

import { RotateCcw } from 'lucide-react';

import { Page } from '../engine/paginate';
import { geometry, pt, options, Settings } from '../engine/settings';

import { reflow, resetPages, touch } from './actions';
import { useManual } from './editor';
import css from './Manual.module.scss';
import { groups, Key, mm, start, Style, styleFor } from './model';

const labels: Record<Key, string> = {
  size: 'Arabic size',
  translation: 'Albanian size',
  leading: 'Arabic leading',
  line: 'Albanian leading',
  wrap: 'Translation width',
  top: 'Top',
  bottom: 'Bottom',
  inner: 'Inner',
  outer: 'Outer',
  head: 'Header height',
  foot: 'Footer height',
  space: 'Row gap',
  gap: 'Translation gap',
  minGap: 'Min word gap',
  preferredGap: 'Preferred gap',
  maxGap: 'Max word gap',
  surahSpace: 'Surah gap',
  prayerTop: 'Bismillah above',
  prayerBottom: 'Bismillah below',
  vertical: 'Vertical alignment',
  offset: 'Offset',
  maxStretch: 'Max distribution',
  justify: 'Justification',
  rows: 'Preferred rows',
  contentWidth: 'Content width',
  contentHeight: 'Content height',
  running: 'Surah label',
  juz: 'Xhuz label',
  number: 'Page number position',
  headerSize: 'Header size',
  footerSize: 'Footer size',
  headerRule: 'Header rule',
  footerStyle: 'Number format',
  border: 'Border',
  headers: 'Surah title',
  bismillah: 'Bismillah',
  titleAlign: 'Surah alignment',
  prayerAlign: 'Bismillah alignment',
  prayerScale: 'Bismillah scale',
  titleSize: 'Title size',
  borderInset: 'Border inset',
  borderWeight: 'Border weight',
};
export function Field({
  name,
  value,
  unit = '',
  change,
  reset,
  choices,
}: {
  name: string;
  value: number | boolean | string;
  unit?: string;
  change: (v: any) => void;
  reset?: () => void;
  choices?: readonly string[];
}) {
  const [raw, set] = useState<string>();
  const shown = typeof value === 'number' ? +value.toFixed(3) : value;
  return (
    <div className={css.field} data-changed={!!reset}>
      <div>
        {name}
        {reset && (
          <button
            type="button"
            title={`Reset ${name}`}
            aria-label={`Reset ${name}`}
            onClick={reset}
          >
            <RotateCcw size={12} />
          </button>
        )}
      </div>
      {choices ? (
        <select aria-label={name} value={String(value)} onChange={(ev) => change(ev.target.value)}>
          {choices.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      ) : typeof value === 'boolean' ? (
        <input
          type="checkbox"
          aria-label={name}
          checked={value}
          onChange={(ev) => change(ev.target.checked)}
        />
      ) : (
        <label htmlFor={`manual-${name.replaceAll(' ', '-')}`}>
          <input
            id={`manual-${name.replaceAll(' ', '-')}`}
            type="number"
            aria-label={name}
            step={unit === 'mm' ? 0.1 : unit === 'pt' ? 0.5 : 0.05}
            value={raw ?? String(shown)}
            onChange={(ev) => set(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') ev.currentTarget.blur();
              if (ev.key === 'Escape') set(undefined);
            }}
            onBlur={() => {
              if (raw !== undefined && raw !== '' && Number.isFinite(+raw) && +raw !== shown) {
                change(+raw);
              }
              set(undefined);
            }}
          />
          {unit && <span>{unit}</span>}
        </label>
      )}
    </div>
  );
}
export function values(p: Page, s: Settings, style: Style): Required<Style> {
  const local = styleFor(p, s);
  const box = geometry(local);
  return {
    ...local,
    ...p.spacing,
    contentWidth: mm(box.width),
    contentHeight: mm(box.height),
    maxStretch: pt(1.5),
    vertical: p.dedicated ? local.openingVertical : 'Natural',
    offset: 0,
    ...style,
  };
}
export function Fields() {
  const e = useManual();
  const { page, s, m, patch, mode, from, to, book } = e;
  const chapter = mode === 'Current Surah' ? e.word.c : start(page).c;
  const chapterScope = mode === 'Current Surah';
  const range = mode === 'Selected page range';
  const global = mode === 'Entire book';
  const own = chapterScope ? m.chapters[chapter] ?? {} : patch?.style ?? {};
  const style = { ...m.chapters[chapter], ...own };
  const shown = global
    ? s
    : chapterScope
    ? { ...values(page, s, {}), ...s, ...style }
    : values(page, s, style);
  const targets = range ? e.pages.filter((p) => p.n >= from && p.n <= to && !p.blank) : [page];
  const change = (key: Key, value?: unknown) => {
    if (global) {
      e.store.edit({ [key]: value });
      return;
    }
    e.run((next) => {
      if (
        !targets.length ||
        (range &&
          (!Number.isInteger(from) ||
            !Number.isInteger(to) ||
            from < e.pages[0].n ||
            to > e.pages.at(-1)!.n))
      ) {
        throw Error('Choose a range within the generated pages.');
      }
      const set = (v: Style) => {
        if (value === undefined) Reflect.deleteProperty(v, key);
        else Object.assign(v, { [key]: value });
      };
      if (chapterScope) {
        const v = { ...next.chapters[chapter] };
        set(v);
        if (Object.keys(v).length) next.chapters[chapter] = v;
        else delete next.chapters[chapter];
      } else {
        targets.forEach((p) => set(touch(next, p).style));
        if (!range && e.flow !== 'Current page only') {
          reflow(
            book,
            next,
            page,
            e.flow.includes('previous') ? -1 : 1,
            e.flow === 'Local reflow' ? e.span : 2,
          );
        }
      }
    });
  };
  const reset = () =>
    e.run((next) => {
      if (chapterScope) {
        delete next.chapters[chapter];
        resetPages(
          next,
          e.pages.filter((p) => start(p)?.c === chapter),
        );
      } else resetPages(next, targets);
    });
  return (
    <>
      {chapterScope && (
        <p>
          Surah {chapter} · Applies to pages beginning in this Surah. Page overrides take priority.
        </p>
      )}
      {range && <p>{targets.length} generated pages · changes apply together</p>}
      {global && <p>These edits change the entire book. Existing overrides take priority.</p>}
      {(['Spacing', 'Typography', 'Margins', 'Alignment', 'Decorations', 'Labels'] as const).map(
        (group) => (
          <details key={group} open={group === 'Spacing'}>
            <summary>{group}</summary>
            <div className={css.fields}>
              {groups[group].map((key) => {
                const value = shown[key as keyof typeof shown] as number | string | boolean;
                if (value === undefined) return null;
                const distance = [
                  'space',
                  'gap',
                  'minGap',
                  'maxGap',
                  'preferredGap',
                  'surahSpace',
                  'prayerTop',
                  'prayerBottom',
                  'offset',
                  'maxStretch',
                ].includes(key);
                let unit = ['leading', 'line', 'rows'].includes(key) ? '' : 'pt';
                if (
                  distance ||
                  [
                    'top',
                    'bottom',
                    'outer',
                    'inner',
                    'head',
                    'foot',
                    'contentWidth',
                    'contentHeight',
                    'borderInset',
                  ].includes(key)
                ) {
                  unit = 'mm';
                }
                if (key === 'prayerScale') unit = '%';
                const choices =
                  key === 'vertical'
                    ? ['Natural', 'Top', 'Center', 'Bottom', 'Even', 'Smart', 'Custom']
                    : (options[key as keyof typeof options] as string[] | undefined);
                return (
                  <Field
                    name={labels[key]}
                    unit={unit}
                    key={key}
                    value={distance ? mm(Number(value)) : value}
                    choices={choices}
                    reset={!global && key in own ? () => change(key) : undefined}
                    change={(v) => change(key, distance ? pt(v) : v)}
                  />
                );
              })}
            </div>
          </details>
        ),
      )}
      {!global && (
        <details>
          <summary>Manual changes · {Object.keys(own).length}</summary>
          {Object.keys(own).map((k) => {
            const key = k as Key;
            const prior =
              (chapterScope ? undefined : m.chapters[chapter]?.[key]) ??
              s[key as keyof Settings] ??
              'Automatic';
            return (
              <button key={k} type="button" onClick={() => change(key)}>
                {labels[key]} · {String(prior)} → {String(own[key])}
                <RotateCcw size={12} />
              </button>
            );
          })}
          <button type="button" onClick={reset}>
            Reset {chapterScope ? 'current Surah' : range ? 'selected page range' : 'current page'}
          </button>
        </details>
      )}
    </>
  );
}
