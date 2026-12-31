/* eslint-disable max-lines */
/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import { useEffect, useLayoutEffect, useState, useMemo, useRef } from 'react';

import {
  BookOpen,
  CheckCircle2,
  Download,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Sparkles,
  Undo2,
  X,
  AlertTriangle,
  Calculator,
  ChartNoAxesColumn,
} from 'lucide-react';
import Image from 'next/image';

import LayoutReport from './Comparison';
import { stats } from './engine/book';
import { fontCss, fonts } from './engine/measure';
import { compact, geometry, units } from './engine/settings';
import { GuideContext, useGuideEditor } from './guides/editor';
import PaginationStats from './PaginationStats';
import Preview from './Preview';
import ScopeForm, { initial, scopeLabel } from './Scope';
import SettingsPanel from './SettingsPanel';
import Sidebar, { useSidebars } from './Sidebar';
import css from './Studio.module.scss';
import useJob from './useJob';
import { usePresets } from './usePresets';

const changes: Record<string, string> = {
  wrap: 'Preferred width (pt)',
  gap: 'Text gap (pt)',
  minGap: 'Word gap (pt)',
  space: 'Row gap (pt)',
  surahSpace: 'Surah gap (pt)',
  size: 'Arabic (pt)',
  translation: 'Albanian (pt)',
  top: 'Top (mm)',
  bottom: 'Bottom (mm)',
  inner: 'Inner (mm)',
  outer: 'Outer (mm)',
};
export default function Studio() {
  const store = usePresets();
  const { s, name, select, list, save, undo, redo, canUndo, canRedo, edit } = store;
  const [scope, setScope] = useState(initial);
  const [pageIndex, go] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [modal, dialog] = useState('');
  const { panels, toggle } = useSidebars();
  const [unit, setUnit] = useState<keyof typeof units>('mm');
  const job = useJob(s, scope);
  const { exact, error, status, busy, cancel, comparison, compare } = job;
  const { book, editor, display, rejection } = useGuideEditor(store, job.book, error);
  const settings = { store: display, unit, setUnit };
  const inRange = scope.selection.from !== 1001 || scope.selection.to !== 114006;
  const full = job.showFull && !inRange && !scope.end;
  const until = scope.end || (!inRange && !full ? scope.limit : undefined);
  const pages = useMemo(
    () => book?.pages.slice(scope.start - 1, until) ?? [],
    [book, scope, until],
  );
  const report = book?.report;
  const summary = useMemo(() => (book ? stats(book.pages, book.settings) : null), [book]);
  const current = Math.max(0, Math.min(pageIndex, pages.length - 1));
  const number = pages[current]?.n || 1;
  const pop = useRef<HTMLDialogElement>(null);
  const previous = useRef({ pages, scope, full, current });
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { pages, scope, full, current };
    if (last.scope !== scope || last.full !== full) {
      go(0);
    } else if (last.pages !== pages && current > 0) {
      const anchor = last.pages[last.current]?.rows[0]?.cells[0].word.index;
      if (anchor === undefined) return;
      const target = pages.findIndex((page) => {
        const end = page.rows.at(-1)?.cells.at(-1)?.word.index;
        return end !== undefined && end >= anchor;
      });
      go(target < 0 ? pages.length - 1 : target);
    }
  }, [pages, scope, full, current]);
  useEffect(() => {
    if (modal || comparison || job.layouts) pop.current?.showModal();
    else pop.current?.close();
  }, [modal, comparison, job.layouts]);
  const close = () => {
    dialog('');
    compare(undefined);
    job.setLayouts(undefined);
  };
  const checked =
    !editor.dragging &&
    book &&
    book.settings === s &&
    book.selection.from === scope.selection.from &&
    book.selection.to === scope.selection.to &&
    !error;
  let count = busy ? 'Calculating…' : 'Count unavailable';
  if (checked && !busy) count = `${pages.length} pages · preview`;
  if (exact) count = `${exact} pages · exact`;

  const issues =
    report?.warnings.filter((v) => v.n >= scope.start && (!scope.end || v.n <= scope.end)) || [];
  const validation = checked ? `Fonts ready · ${issues.length} warnings` : 'Validation';
  return (
    <div className={css.studio} dir="ltr">
      <style>{fontCss((file) => `/fonts/${file}${file === fonts.SurahNames ? '?v=4' : ''}`)}</style>
      <header className={css.header}>
        <h1>
          <Image
            className={css.logo}
            src="/fonts/quran/hafs/Quran-Print-Studio-Blue.svg"
            alt="Quran Print Studio"
            width={212}
            height={34}
            priority
            unoptimized
          />
        </h1>
        <div className={css.group}>
          <button
            type="button"
            aria-label="Toggle book settings"
            title="Toggle book settings"
            aria-controls="book-settings"
            aria-expanded={panels.book}
            onClick={() => toggle('book')}
          >
            <PanelLeft size={17} />
          </button>
          <button
            type="button"
            aria-label="Toggle page settings"
            title="Toggle page settings"
            aria-controls="page-settings"
            aria-expanded={panels.page}
            onClick={() => toggle('page')}
          >
            <PanelRight size={17} />
          </button>
        </div>
        <div className={css.preset}>
          <select aria-label="Current preset" value={name} onChange={(e) => select(e.target.value)}>
            {Object.keys(list).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <button type="button" aria-label="Save preset" title="Save preset" onClick={() => save()}>
            <Save size={16} />
          </button>
        </div>
        <div className={css.group}>
          <button type="button" aria-label="Undo" title="Undo" disabled={!canUndo} onClick={undo}>
            <Undo2 size={17} />
          </button>
          <button type="button" aria-label="Redo" title="Redo" disabled={!canRedo} onClick={redo}>
            <Redo2 size={17} />
          </button>
        </div>
        <div className={css.actions}>
          <button
            type="button"
            aria-label="Optimize layout"
            title="Optimize layout"
            disabled={busy}
            onClick={() => job.optimizeBook()}
          >
            <Sparkles size={16} />
            <span>Optimize layout</span>
          </button>
          <button
            type="button"
            className={css.primary}
            aria-label="Export PDF"
            title="Export PDF"
            disabled={busy || !checked}
            onClick={() => dialog('Export PDF')}
          >
            <Download size={16} />
            Export PDF
          </button>
        </div>
      </header>
      <div className={css.workspace}>
        <Sidebar panel="book" open={panels.book} close={() => toggle('book')}>
          <SettingsPanel panel="book" {...settings} />
          <div className={css.totals}>
            <button type="button" disabled={!book} onClick={() => dialog('Book statistics')}>
              <ChartNoAxesColumn size={16} />
              {count}
            </button>
            {compact(s) && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  setScope(inRange ? initial : { ...initial, selection: { from: 2017, to: 2024 } })
                }
              >
                <BookOpen size={15} />
                {inRange ? 'First six pages' : 'El-Bekare · 2:17–24'}
              </button>
            )}
            <button type="button" disabled={busy || !checked} onClick={() => job.compareBooks()}>
              <ChartNoAxesColumn size={15} />
              Compare layouts
            </button>
            <button type="button" disabled={busy} onClick={() => job.refresh(true)}>
              <Calculator size={15} />
              Calculate exact page count
            </button>
          </div>
        </Sidebar>
        <GuideContext.Provider value={editor}>
          <Preview
            pages={pages}
            s={book?.settings ?? list[name]}
            current={current}
            go={go}
            scope={full ? 'Full book' : scopeLabel(scope)}
            open={() => dialog('Preview range')}
            zoom={setZoom}
            warning={issues.find((v) => v.n === number)?.message || ''}
            error={
              rejection ? (
                <div className={css.error} role="alert">
                  Adjustment reverted. {rejection}
                </div>
              ) : (
                error && (
                  <div role="alert" className={css.error}>
                    <AlertTriangle size={17} />
                    {error}
                    {book && ' Showing previous layout.'}
                    <button type="button" onClick={() => job.refresh()}>
                      Retry
                    </button>
                  </div>
                )
              )
            }
          />
        </GuideContext.Provider>
        <Sidebar panel="page" open={panels.page} close={() => toggle('page')}>
          <SettingsPanel panel="page" {...settings} onGuideFocus={editor.handleGuideFocus} />
        </Sidebar>
      </div>
      <footer className={css.status}>
        <span>
          Page {number} / {pages.at(-1)?.n || '–'}
        </span>
        <button type="button" disabled={!book} onClick={() => dialog('Book statistics')}>
          {count}
        </button>
        <span>
          {pages[current]
            ? Math.round((pages[current].used / geometry(book!.settings).height) * 100)
            : 0}
          % filled
        </span>
        <span>{zoom}%</span>
        <span>
          {s.format} · {s.size} / {s.translation} pt
        </span>
        {status === 'Cancelled' && (
          <button type="button" onClick={() => job.refresh()}>
            Refresh preview
          </button>
        )}
        <div role="status">
          {busy && <i />}
          {status}
        </div>
        {busy && (
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        )}
        <button type="button" onClick={() => dialog('Validation')} className={css.validation}>
          {error || issues.length ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
          {error ? '1 error' : validation}
        </button>
      </footer>
      <dialog ref={pop} className={css.modal} onCancel={close}>
        <div className={css.modalTitle}>
          {job.layouts && 'Compare layouts'}
          {comparison ? 'Optimize layout' : modal}
          <button type="button" aria-label="Close" title="Close" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {(modal === 'Export PDF' || modal === 'Preview range') && (
          <ScopeForm
            preview={modal === 'Preview range'}
            scope={scope}
            submit={(choice, compress) => {
              close();
              if (modal === 'Preview range') setScope(choice);
              else job.exportPDF(choice, compress);
            }}
          />
        )}
        {modal === 'Book statistics' && summary && book && (
          <div className={css.info}>
            <strong>
              {exact ? 'Complete Quran' : 'Current selection'} · {count}
            </strong>
            {book.pagination && <PaginationStats report={book.pagination} />}
            <p>
              {book.exact ? 'Measured selection' : 'Preview averages'} · {book.pages.length} pages
            </p>
            <p>
              {(summary.words / book.pages.length).toFixed(1)} words per page ·{' '}
              {(summary.rows / book.pages.length).toFixed(1)} rows per page
            </p>
            <p>
              {(summary.words / summary.rows).toFixed(1)} words per row ·{' '}
              {Math.round(summary.fill * 100)}% utilization
            </p>
            <p>
              {s.format} · Arabic {s.size} pt · Albanian {s.translation} pt
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                close();
                job.refresh(true);
              }}
            >
              Calculate exact page count
            </button>
          </div>
        )}
        {job.layouts && <LayoutReport result={job.layouts} />}
        {modal === 'Validation' && (
          <div className={css.info}>
            <strong>
              {error ? 1 : 0} errors · {issues.length} warnings
            </strong>
            {error && <p>{error}</p>}
            {book?.pagination && <PaginationStats report={book.pagination} />}
            {book && (
              <p>
                {report?.count.toLocaleString()} words checked in the{' '}
                {book.exact ? 'selection' : 'preview'} for order, pairing, markers and fit.{' '}
                {book.settings.mode === 'Original Mushaf' &&
                  'Source word lines preserved. Markers follow the final word.'}
              </p>
            )}
            <p>
              Arabic and Albanian from albanian-wbw.json. Review the text and pause signs before
              publication.
            </p>
            {issues.map((issue) => (
              <button
                type="button"
                key={issue.n + issue.message}
                onClick={() => {
                  if (!full && !inRange && !scope.end && issue.n > scope.limit) {
                    setScope({ ...scope, start: issue.n, end: issue.n });
                  } else go(issue.n - scope.start);
                  close();
                }}
              >
                Page {issue.n} · {issue.id} {issue.message}
              </button>
            ))}
          </div>
        )}
        {comparison && (
          <div className={css.info}>
            <p>{comparison.full ? 'Exact' : 'Estimated'} full book</p>
            <strong>
              {comparison.before || 'Incompatible'} → {comparison.after} pages
            </strong>
            {comparison.before > 0 && <p>{comparison.before - comparison.after} pages saved</p>}
            {s.goal === 'Target pages' && comparison.after !== s.target && (
              <p>
                Closest tested result within the selected limits. Adjust the locked settings or
                minimum sizes to search further.
              </p>
            )}
            {Object.entries(comparison.chosen).map(
              ([k, v]) =>
                v !== s[k as keyof typeof s] && (
                  <p key={k}>
                    {changes[k] || k} · {String(s[k as keyof typeof s])} →{' '}
                    {Number(Number(v).toFixed(3))}
                  </p>
                ),
            )}
            <button
              type="button"
              className={css.primary}
              onClick={() => {
                edit(comparison.chosen);
                close();
              }}
            >
              Apply and preview
            </button>
          </div>
        )}
      </dialog>
    </div>
  );
}
