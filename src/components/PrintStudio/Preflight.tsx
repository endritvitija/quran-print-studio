/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState } from 'react';

import { stats } from './engine/book';
import { surahCaption } from './engine/labels';
import { Page } from './engine/paginate';
import type { Issue } from './engine/validate';
import PaginationStats from './PaginationStats';
import css from './Studio.module.scss';
import type useJob from './useJob';

interface Props {
  job: ReturnType<typeof useJob>;
  pages: Page[];
  current: number;
  ready: boolean;
  visit: (issue: Issue, entire: boolean) => void;
}
export default function Preflight({ job, pages, current, ready, visit }: Props) {
  const [scope, set] = useState(
    job.status === 'Entire Quran checked' ? 'Entire Quran' : 'Preview range',
  );
  const { busy, cancel, error, inspection, audit, status } = job;
  const samePage = scope !== 'Current page' || inspection?.pages[0] === pages[current];
  const checked = samePage && inspection?.label === scope ? inspection : undefined;
  const visible = scope === 'Current page' ? pages.slice(current, current + 1) : pages;
  const source = checked?.book || job.book;
  const list = checked?.pages || visible;
  const numbers = new Set(list.map((p) => p.n));
  const issues = source?.report.warnings.filter((i) => numbers.has(i.n)) || [];
  const pdf = scope === 'Exported PDF';
  const show = ready && source && !busy && (!!checked || scope !== 'Entire Quran');
  return (
    <div className={css.info}>
      <label htmlFor="check-scope">
        Check scope
        <select
          id="check-scope"
          value={scope}
          onChange={(e) => set(e.target.value)}
          disabled={busy}
        >
          {['Current page', 'Preview range', 'Entire Quran', 'Exported PDF'].map((label) => (
            <option key={label}>{label}</option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className={css.primary}
        disabled={!busy && (pdf ? !audit : !ready)}
        onClick={() => (busy ? cancel() : job.check(scope, visible))}
      >
        {busy
          ? `Cancel · ${status}`
          : `Validate ${scope.toLowerCase().replace('pdf', 'PDF').replace('quran', 'Quran')}`}
      </button>
      {error && <p role="alert">Error · {error}</p>}
      {pdf && (
        <p>
          {audit
            ? `Last generated PDF · ${audit.count} pages · ${audit.fonts} embedded font resources. Page count, dimensions and font resources checked. Browser headers and footers disabled during generation.`
            : 'Generate a PDF to check the exported file.'}
        </p>
      )}
      {pdf && status.startsWith('Exported PDF') && <strong>{status}</strong>}
      {!pdf && show && (
        <>
          <strong>
            {checked ? 'Drawing and layout checks' : 'Layout checks'} · {list.length} pages · 0
            errors · {issues.length} warnings
          </strong>
          <p>
            {(checked?.count ?? stats(list, source.settings).words).toLocaleString()} words checked
            for order, pairing, markers and fit.{' '}
            {checked
              ? 'Opening placement, binding and SVG syntax checked.'
              : 'Run validation to check openings, binding and SVG syntax.'}
          </p>
          {source.pagination && list.length === source.pages.length && (
            <PaginationStats report={source.pagination} />
          )}
          <p>
            Information · Arabic and Albanian from albanian-wbw.json. Review the text and pause
            signs before publication.
          </p>
          {issues.map((i) => {
            const [chapter, verse] = i.id.split(':').map(Number);
            return (
              <button
                type="button"
                key={i.n + i.message}
                className={css.issue}
                onClick={() => visit(i, scope === 'Entire Quran')}
              >
                <strong>
                  Page {i.n} ·{' '}
                  {chapter
                    ? `${surahCaption(source.settings, chapter)} · ${chapter}:${verse}`
                    : 'Blank page'}
                </strong>
                {i.message}
                <small>
                  {chapter
                    ? 'Review row spacing and continuation limits.'
                    : 'Check the selected opening side.'}
                </small>
              </button>
            );
          })}
        </>
      )}
      {!pdf && !show && !error && !busy && <p>Run validation to review this scope.</p>}
    </div>
  );
}
