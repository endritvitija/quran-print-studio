/* eslint-disable @typescript-eslint/naming-convention -- Display labels are lookup keys. */
/* eslint-disable max-lines */
/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import { useState } from 'react';

import ChapterSelect from './ChapterSelect';
import type { Settings } from './engine/settings';
import { names, range, Selection, parseRef, formatRef } from './engine/source';
import css from './Studio.module.scss';

export interface Scope {
  selection: Selection;
  start: number;
  end: number;
  limit: number;
  target?: number;
}
export const initial: Scope = { selection: range, start: 1, end: 0, limit: 6 };
export function scopeLabel({ selection, start, end, limit }: Scope) {
  if (!Number.isFinite(limit)) return 'Full book';
  if (end) return `Pages ${start}–${end}`;
  if (selection.from !== range.from || selection.to !== range.to) {
    return `Reflow · ${formatRef(selection.from)}–${formatRef(selection.to)}`;
  }
  return `First ${limit} pages`;
}
export default function ScopeForm({
  preview,
  scope,
  submit,
  s,
  number,
  count,
  exact,
  review,
}: {
  s: Settings;
  number: number;
  count: number;
  exact?: number;
  review: () => void;
  preview: boolean;
  scope: Scope;
  submit: (v: Scope, compact: boolean, mode: string, filename: string, selected: number[]) => void;
}) {
  const [mode, setMode] = useState(() => {
    if (scope.end) return 'Generated pages';
    if (scope.selection.from !== 1001 || scope.selection.to !== 114006) return 'Ayah range';
    if (!preview) return 'Complete Quran';
    return scope.limit === 12 ? 'First 12 pages' : 'First 6 pages';
  });
  let hint = 'The selection reflows from page 1. Choose generated pages for exact book positions.';
  if (mode === 'Generated pages') {
    hint = 'Uses exact pages from the complete book, preserving numbering and binding.';
  }
  if (mode === 'Complete Quran') {
    hint = 'All 114 surahs. The full layout is checked before rendering.';
  }
  if (mode.startsWith('Current')) hint = 'Uses the generated preview, including its numbering.';
  if (mode === 'Selected pages') hint = 'Uses complete book positions in the order entered.';
  const [from, setFrom] = useState(formatRef(scope.selection.from));
  const [to, setTo] = useState(formatRef(scope.selection.to));
  const [start, setStart] = useState(scope.start);
  const [end, setEnd] = useState(scope.end || 6);
  const [filename, file] = useState('');
  const [selected, pick] = useState('');
  const [compact, setCompact] = useState(true);
  const [error, setError] = useState('');
  const chapter = (label: string, value: string, set: (v: string) => void) => (
    <ChapterSelect
      id={`print-${label.replace(/ /g, '-')}`}
      label={label}
      value={Number(value.split(':')[0])}
      change={(n) => set(`${n}:1`)}
    />
  );
  return (
    <form
      className={css.scope}
      // eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
      onSubmit={(e) => {
        e.preventDefault();
        try {
          const result = { ...initial };
          if (mode === 'First 12 pages') result.limit = 12;
          if (mode === 'Generated pages') {
            if (start < 1 || end < start || !Number.isInteger(start) || !Number.isInteger(end)) {
              throw Error('Choose an ordered page range.');
            }
            result.start = start;
            result.end = end;
          }
          if (mode === 'Ayah range' || mode === 'Start at ayah') {
            result.selection = {
              from: parseRef(from),
              to: mode === 'Start at ayah' ? range.to : parseRef(to),
            };
          }
          if (mode === 'Surah' || mode === 'Surah range') {
            const c = Number(from.split(':')[0]);
            const d = mode === 'Surah' ? c : Number(to.split(':')[0]);
            result.selection = { from: c * 1000 + 1, to: d * 1000 + names[d - 1].versesCount };
          }
          if (result.selection.from > result.selection.to) {
            throw Error('The end must follow the start.');
          }
          const chosen = selected.split(',').map((v) => Number(v.trim()));
          if (
            mode === 'Selected pages' &&
            (chosen.some((v) => !Number.isInteger(v) || v <= 0) ||
              new Set(chosen).size !== chosen.length)
          ) {
            throw Error('Enter unique page numbers separated by commas.');
          }
          submit(result, compact, mode, filename.trim(), chosen);
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      <label htmlFor="print-content">
        Content
        <select id="print-content" value={mode} onChange={(e) => setMode(e.target.value)}>
          {[
            ...(preview
              ? ['First 6 pages', 'First 12 pages', 'Start at ayah']
              : ['Complete Quran', 'Current preview', 'Current page', 'Selected pages']),
            'Surah',
            'Surah range',
            'Ayah range',
            'Generated pages',
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {mode.startsWith('Surah') && chapter('First surah', from, setFrom)}
      {mode === 'Surah range' && chapter('Last surah', to, setTo)}
      {(mode === 'Ayah range' || mode === 'Start at ayah') && (
        <label htmlFor="print-start-ayah">
          Start ayah
          <input id="print-start-ayah" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
      )}
      {mode === 'Ayah range' && (
        <label htmlFor="print-end-ayah">
          End ayah
          <input id="print-end-ayah" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      )}
      {mode === 'Generated pages' && (
        <>
          <label htmlFor="print-first-page">
            First page
            <input
              id="print-first-page"
              type="number"
              value={start}
              onChange={(e) => setStart(+e.target.value)}
            />
          </label>
          <label htmlFor="print-last-page">
            Last page
            <input
              id="print-last-page"
              type="number"
              value={end}
              onChange={(e) => setEnd(+e.target.value)}
            />
          </label>
        </>
      )}
      {mode === 'Selected pages' && (
        <label htmlFor="selected-pages">
          Book pages
          <input
            id="selected-pages"
            value={selected}
            placeholder="1, 3, 6"
            onChange={(e) => pick(e.target.value)}
          />
        </label>
      )}
      <p>{hint}</p>
      {!preview && (
        <>
          <label htmlFor="export-file">
            Output filename
            <input
              id="export-file"
              value={filename}
              placeholder={`Quran-${s.format}-[pages]p.pdf`}
              onChange={(e) => file(e.target.value)}
            />
          </label>
          <div className={css.dimensions}>
            <span>
              {s.format} · {s.rtl ? 'RTL' : 'LTR'}
            </span>
            <b>
              {s.landscape ? s.height : s.width} × {s.landscape ? s.width : s.height} mm
            </b>
            <span>Pages</span>
            <b>
              {(
                {
                  'Complete Quran': exact,
                  'Current preview': count,
                  'Current page': `1 · page ${number}`,
                  'Generated pages': Math.max(0, end - start + 1),
                  'Selected pages': selected ? selected.split(',').length : 0,
                } as Record<string, string | number | undefined>
              )[mode] ?? 'Calculated before rendering'}
            </b>
            <span>Inner + gutter / outer</span>
            <b>
              {s.inner} + {s.gutter} = {+(s.inner + s.gutter).toFixed(2)} / {s.outer} mm
            </b>
            <span>Bleed</span>
            <b>{s.bleed} mm</b>
            <span>{s.arabic}</span>
            <b>{s.size} pt</b>
            <span>{s.latin}</span>
            <b>{s.translation} pt</b>
          </div>
          <button type="button" onClick={review}>
            Print preflight
          </button>
          <p>
            Preview fonts ready. The selected content is checked before rendering. PDF size, page
            count and fonts are checked before download.
          </p>
        </>
      )}
      {!preview && (
        <label htmlFor="print-pdf-quality">
          PDF quality
          <select
            id="print-pdf-quality"
            value={compact ? 'Compact vector' : 'Standard vector'}
            onChange={() => setCompact(!compact)}
          >
            <option>Compact vector</option>
            <option>Standard vector</option>
          </select>
        </label>
      )}
      {error && <p role="alert">{error}</p>}
      <button type="submit" className={css.primary}>
        {preview ? 'Update preview' : 'Generate PDF'}
      </button>
    </form>
  );
}
