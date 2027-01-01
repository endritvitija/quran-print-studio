/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState, useMemo } from 'react';

import { stats, Book } from './engine/book';
import { Page } from './engine/paginate';
import Miniature from './Miniature';
import css from './Studio.module.scss';
import type useJob from './useJob';

function metrics(book: Book) {
  const q = book.pagination?.after;
  return [
    book.pages.length,
    q?.splits ??
      book.pages.filter((p) => p.rows.length && !p.rows.at(-1)?.cells.at(-1)?.word.end).length,
    q?.shortSplits ?? '—',
    q?.orphans ?? '—',
    `${Math.round(100 * stats(book.pages, book.settings).fill)}%`,
    book.report.warnings.length,
    0,
    book.pages.filter((p) => p.spacing).length,
  ];
}
const head = (page?: Page) => page?.rows[0]?.cells[0].word;
function affected(original: Book, candidate: Book) {
  const pairs: { before: Page; after: Page; id: string }[] = [];
  let j = 0;
  original.pages.forEach((before) => {
    const start = head(before);
    if (!start) return;
    while (
      j < candidate.pages.length - 1 &&
      (candidate.pages[j].rows.at(-1)?.cells.at(-1)?.word.index ?? -1) < start.index
    ) {
      j += 1;
    }
    const after = candidate.pages[j];
    if (
      before.n !== after.n ||
      before.rows.length !== after.rows.length ||
      before.rows.some((r, i) => {
        const row = after.rows[i];
        return (
          r.y !== row.y ||
          r.cells.length !== row.cells.length ||
          r.cells.some(
            (c, k) =>
              c.word.id !== row.cells[k].word.id ||
              c.x !== row.cells[k].x ||
              c.lines.length !== row.cells[k].lines.length,
          )
        );
      })
    ) {
      pairs.push({ before, after, id: start.id });
    }
  });
  return pairs;
}
type Result = NonNullable<ReturnType<typeof useJob>['comparison']>;
export default function Optimization({ result }: { result: Result }) {
  const { original, candidate, before, after } = result;
  const [index, move] = useState(0);
  const [mode, view] = useState('Side by side');
  const pairs = useMemo(
    () => (original ? affected(original, candidate) : []),
    [original, candidate],
  );
  const a = useMemo(() => (original ? metrics(original) : []), [original]);
  const b = useMemo(() => metrics(candidate), [candidate]);
  const pair = pairs[index];
  const proof = (book: Book, page: Page, label: string) => (
    <div>
      <Miniature page={page} s={book.settings} />
      {label} · {page.n}
    </div>
  );
  return (
    <>
      <div className={css.row}>
        {['Side by side', 'Before', 'After', 'Statistics'].map((m) => (
          <button type="button" key={m} aria-pressed={mode === m} onClick={() => view(m)}>
            {m}
          </button>
        ))}
      </div>
      {original && before > 0 && (
        <strong>
          {after > before ? `${after - before} pages added` : `${before - after} pages saved`} ·{' '}
          {Math.abs(((after - before) * 100) / before).toFixed(1)}%
        </strong>
      )}
      {mode !== 'Statistics' &&
        original &&
        (pair ? (
          <>
            <div className={css.proofs}>
              {mode !== 'After' && proof(original, pair.before, 'Before')}
              {mode !== 'Before' && proof(candidate, pair.after, 'After')}
            </div>
            <div className={css.row}>
              <button type="button" disabled={!index} onClick={() => move(index - 1)}>
                Previous
              </button>
              Word {pair.id} · {index + 1} / {pairs.length}
              <button
                type="button"
                disabled={index === pairs.length - 1}
                onClick={() => move(index + 1)}
              >
                Next change
              </button>
            </div>
          </>
        ) : (
          <p>No changed pages under the current limits.</p>
        ))}
      <table className={css.report}>
        <thead>
          <tr>
            <th>Full book</th>
            <th>Before</th>
            <th>After</th>
          </tr>
        </thead>
        <tbody>
          {[
            'Pages',
            'Split ayahs',
            'Short surah splits',
            'Orphan rows',
            'Utilization',
            'Warnings',
            'Errors',
            'Adjusted pages',
          ].map((label, i) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{a[i] ?? '—'}</td>
              <td>{b[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
