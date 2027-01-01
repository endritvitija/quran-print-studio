/* eslint-disable max-lines */
/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import { useEffect, useLayoutEffect, useState, useMemo, useRef, useCallback } from 'react';

import {
  Sun,
  Moon,
  Monitor,
  BookOpen,
  CheckCircle2,
  X,
  AlertTriangle,
  Calculator,
  ChartNoAxesColumn,
} from 'lucide-react';

import Commands, { Actions, useKeys, Shortcuts } from './Commands';
import LayoutReport from './Comparison';
import { stats } from './engine/book';
import { fontCss, fonts } from './engine/measure';
import { compact, geometry, units } from './engine/settings';
import { GuideContext, useGuideEditor } from './guides/editor';
import Inspector from './Inspector';
import AutoFixPanel from './manual/AutoFix';
import { ManualContext, useEditor } from './manual/editor';
import ManualPanel from './manual/Panel';
import { Target, locate } from './navigation';
import Optimization from './Optimization';
import PagesPanel from './PagesPanel';
import PaginationStats from './PaginationStats';
import usePreference from './preferences';
import Preflight from './Preflight';
import Preview from './Preview';
import Projects from './ProjectDialogs';
import ScopeForm, { initial, scopeLabel } from './Scope';
import SettingsPanel from './SettingsPanel';
import Sidebar, { useSidebars } from './Sidebar';
import css from './Studio.module.scss';
import Toolbar from './Toolbar';
import useJob from './useJob';
import { usePresets } from './usePresets';
import { Workspace, Picked } from './workspace';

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
  const { s, name, list, edit, accept } = store;
  const [scope, setScope] = useState(initial);
  const [pageIndex, go] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [modal, dialog] = useState('');
  const side = useSidebars();
  const { panels, toggle } = side;
  const [tab, setTab] = usePreference('tab', 'Pages');
  const [theme, setTheme] = usePreference('theme', 'System');
  const [night, nightMode] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const change = () => nightMode(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const dark = theme === 'Dark' || (theme === 'System' && night);
  useLayoutEffect(() => {
    document.documentElement.dataset.studioTheme = dark ? 'dark' : 'light';
  }, [dark]);
  const [focus, focusing] = useState(false);
  const [reading, read] = useState(false);
  const [rulers, rule] = usePreference('rulers', false);
  const [selection, select] = useState<Picked>();
  const [view, setView] = useState('Facing');
  const [fit, setFit] = useState('Fit page');
  const pick = useCallback(
    (v?: Picked) => {
      select(v);
      if (v) {
        toggle('page', true);
        go(v.page - scope.start);
      }
    },
    [toggle, scope.start],
  );
  const toggleFocus = useCallback(() => {
    focusing((old) => !old);
    select(undefined);
  }, []);
  const workspace = useMemo(
    () => ({
      focus,
      toggleFocus,
      reading,
      toggleReading: () => {
        read(!reading);
        pick();
      },
      rulers,
      toggleRulers: () => rule(!rulers),
      selection,
      pick,
      view,
      setView,
      fit,
      setFit,
    }),
    [focus, toggleFocus, reading, pick, rulers, rule, selection, view, fit],
  );
  const pending = useRef<Target>();
  const [missing, miss] = useState('');
  const [unit, setUnit] = useState<keyof typeof units>('mm');
  const job = useJob(s, scope);
  const { exact, error, status, busy, cancel, comparison, compare } = job;
  const { book, editor, display, rejection } = useGuideEditor(store, job.book, error);
  const settings = { store: display, unit, setUnit };
  const inRange = scope.selection.from !== 1001 || scope.selection.to !== 114006;
  const full = (job.showFull || !Number.isFinite(scope.limit)) && !inRange && !scope.end;
  const shownScope = job.displayScope ?? scope;
  const until = shownScope.end || undefined;
  const pages = useMemo(
    () => book?.pages.slice(shownScope.start - 1, until) ?? [],
    [book, shownScope, until],
  );
  const report = book?.report;
  const summary = useMemo(() => (book ? stats(book.pages, book.settings) : null), [book]);
  const current = Math.max(0, Math.min(pageIndex, pages.length - 1));
  const number = pages[current]?.n || 1;
  const pop = useRef<HTMLDialogElement>(null);
  const previous = useRef({ pages, shownScope, current });
  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { pages, shownScope, current };
    if (last.pages === pages || shownScope !== scope) return;
    if (book?.settings.manual && last.shownScope === scope && !pending.current) return;
    if (pending.current) {
      const pos = locate(pages, pending.current);
      if (pos >= 0) go(pos);
      else miss('Location outside this layout. Try a smaller page number.');
      pending.current = undefined;
      return;
    }
    if (last.shownScope !== scope) go(0);
    else if (current > 0) {
      const anchor = last.pages[last.current]?.rows[0]?.cells[0].word.index;
      if (anchor === undefined) return;
      const target = pages.findIndex((page) => {
        const end = page.rows.at(-1)?.cells.at(-1)?.word.index;
        return end !== undefined && end >= anchor;
      });
      go(target < 0 ? pages.length - 1 : target);
    }
  }, [pages, scope, current, shownScope, book]);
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
    job.matchesScope &&
    book.settings === s &&
    book.selection.from === scope.selection.from &&
    book.selection.to === scope.selection.to &&
    !error;
  let count = busy ? 'Calculating…' : 'Count unavailable';
  if (book && !busy) count = `${pages.length} pages · preview`;
  if (exact) count = `${exact} pages · exact`;

  const issues = useMemo(
    () => report?.warnings.filter((v) => v.n >= scope.start && (!until || v.n <= until)) || [],
    [report, scope, until],
  );
  let rangeType = scope.end || inRange ? '· selection' : '· preview';
  if (full) rangeType = '· full book';
  const reviewed =
    job.inspection?.label === 'Entire Quran' && status === 'Entire Quran checked'
      ? job.inspection.book
      : undefined;
  const warnings = reviewed?.report.warnings ?? issues;
  const validation = checked
    ? `${warnings.length} warnings${reviewed ? ' · full book' : ''}`
    : 'Print preflight';
  useLayoutEffect(() => {
    if (checked) accept(s);
  }, [checked, s, accept]);
  const jump = (target: Target) => {
    const at = locate(pages, target);
    miss('');
    pick();
    if (at >= 0) {
      pending.current = undefined;
      go(at);
      return;
    }
    pending.current = target;
    setScope({
      ...initial,
      limit: target.page ? Math.max(6, target.page + 1) : Math.max(24, pages.length + 6),
      target: target.ayah,
    });
  };
  /* eslint-disable @typescript-eslint/naming-convention -- Palette labels are search terms. */
  const actions: Actions = {
    ...(store.canUndo && { Undo: store.undo }),
    ...(store.canRedo && { Redo: store.redo }),
    'Search Quran': () => {
      focusing(false);
      toggle('book', true);
      setTab('Pages');
      requestAnimationFrame(() => document.getElementById('quran-search')?.focus());
    },
    'Command palette': () => dialog('Command palette'),
    'Save project': store.saveNow,
    'Version history': () => dialog('Version history'),
    'Print preflight · warnings': () => dialog('Print preflight'),
    'Keyboard shortcuts': () => dialog('Keyboard shortcuts'),
    'Show guides': () =>
      editor.change({ mode: editor.mode === 'Always visible' ? 'Hidden' : 'Always visible' }),
    Rulers: workspace.toggleRulers,
    'Fit page': () => setFit('Fit page'),
    'Fit width': () => setFit('Fit width'),
    'Focus mode': toggleFocus,
    'Toggle both sidebars': side.both,
    'Dark mode': () => setTheme('Dark'),
    'Light mode': () => setTheme('Light'),
    'Manage presets': () => dialog('Manage presets'),
    'Book statistics': () => dialog('Book statistics'),
    ...(!busy && checked
      ? {
          'Export PDF': () => dialog('Export PDF'),
          'Optimize layout': job.optimizeBook,
          'Compare layouts': job.compareBooks,
          'Calculate exact page count': () => job.refresh(true),
        }
      : {}),
  };
  /* eslint-enable @typescript-eslint/naming-convention */
  useKeys(actions, editor.dragging, workspace);
  const tabs = (
    <nav className={css.tabs}>
      {['Pages', 'Design', 'Layout'].map((t) => (
        <button key={t} type="button" aria-pressed={t === tab} onClick={() => setTab(t)}>
          {t}
        </button>
      ))}
    </nav>
  );
  const reveal = (section: string, id?: string) => {
    const item = document.querySelector<HTMLDetailsElement>(
      `#book-settings details[data-section="${section}"]`,
    );
    if (!item) return;
    focusing(false);
    toggle('book', true);
    setTab(
      [
        'Document',
        'Margins',
        'Spacing',
        'Layout',
        'Smart Pagination',
        'Optimization',
        'Opening pages',
      ].includes(section)
        ? 'Layout'
        : 'Design',
    );
    item.open = true;
    requestAnimationFrame(() => {
      item.scrollIntoView({ block: 'nearest' });
      const field = item.querySelector<HTMLElement>(id ? `#${id}` : 'input,select,button');
      const advanced = field?.closest('details');
      if (advanced) advanced.open = true;
      field?.focus();
    });
  };
  const spread = view === 'Facing' ? current - (current % 2) : current;
  const pair = view === 'Facing' && pages[spread + 1];
  const manual = useEditor({
    store,
    book,
    pages,
    current,
    issues,
    go,
    ready: !!checked && !busy,
    hidden: focus || reading,
    open: () => {
      pick();
      toggle('page', true);
    },
    accept: job.commitManual,
  });
  const previewPage = manual.fix.active?.result?.candidate?.pages[number - 1] ?? pages[current];
  const pageSettings = { ...settings, onGuideFocus: editor.handleGuideFocus };
  return (
    <ManualContext.Provider value={manual}>
      <Workspace.Provider value={workspace}>
        <GuideContext.Provider value={editor}>
          <div className={css.studio} dir="ltr" data-theme={dark ? 'dark' : 'light'}>
            <style>
              {fontCss((file) => `/fonts/${file}${file === fonts.SurahNames ? '?v=4' : ''}`)}
            </style>
            <Toolbar
              store={store}
              side={side}
              open={dialog}
              busy={busy}
              ready={!!checked}
              focus={focus}
              toggleFocus={toggleFocus}
              compare={job.compareBooks}
              optimize={job.optimizeBook}
            />
            <div className={css.workspace}>
              <Sidebar
                panel="book"
                tabs={tabs}
                open={!focus && panels.book}
                close={() => toggle('book')}
              >
                <div hidden={tab !== 'Design'} className={css.scroll}>
                  <SettingsPanel
                    panel="book"
                    prefix="design"
                    {...settings}
                    sections={[
                      'Book style',
                      'Traditional style',
                      'Arabic typography',
                      'Albanian typography',
                      'Colors',
                      'Surah appearance',
                      'Bismillah',
                      'Book labels',
                      'Book elements',
                      'Header',
                      'Footer',
                      'Border',
                      'Presets',
                    ]}
                  />
                </div>
                <div hidden={tab !== 'Layout'} className={css.scroll}>
                  <SettingsPanel panel="page" prefix="layout" {...pageSettings} />
                  <SettingsPanel
                    panel="book"
                    prefix="flow"
                    {...settings}
                    sections={['Layout', 'Opening pages', 'Smart Pagination', 'Optimization']}
                  />
                </div>
                <div hidden={tab !== 'Pages'} className={css.pages}>
                  <PagesPanel
                    pages={pages}
                    current={current}
                    s={book?.settings || s}
                    issues={issues}
                    error={error}
                    jump={jump}
                    open={dialog}
                  />
                  {missing && (
                    <button type="button" onClick={() => miss('')}>
                      {missing}
                    </button>
                  )}
                  <div className={css.totals}>
                    <button
                      type="button"
                      disabled={!book}
                      onClick={() => dialog('Book statistics')}
                    >
                      <ChartNoAxesColumn size={16} />
                      {count}
                    </button>
                    {compact(s) && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setScope(
                            inRange ? initial : { ...initial, selection: { from: 2017, to: 2024 } },
                          )
                        }
                      >
                        <BookOpen size={15} />
                        {inRange ? 'First six pages' : 'El-Bekare · 2:17–24'}
                      </button>
                    )}

                    <button type="button" disabled={busy} onClick={() => job.refresh(true)}>
                      <Calculator size={15} />
                      Calculate exact page count
                    </button>
                  </div>
                </div>
              </Sidebar>
              <Preview
                pages={pages}
                s={book?.settings ?? list[name]}
                current={current}
                go={go}
                scope={
                  full
                    ? 'Full book'
                    : scopeLabel(scope.target ? { ...scope, limit: pages.length } : scope)
                }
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
              <Sidebar
                panel="page"
                title={manual.enabled ? 'Page editor' : selection?.kind || 'Properties'}
                open={!focus && panels.page}
                close={() => {
                  manual.fix.dismiss();
                  toggle('page');
                }}
              >
                <AutoFixPanel />
                {manual.enabled ? (
                  <ManualPanel />
                ) : (
                  <Inspector
                    page={previewPage}
                    issues={issues}
                    open={dialog}
                    valid={!!checked}
                    {...settings}
                  />
                )}
              </Sidebar>
            </div>
            <footer className={css.status}>
              <button type="button" onClick={() => reveal('Document')}>
                {s.format} · {s.landscape ? s.height : s.width} × {s.landscape ? s.width : s.height}{' '}
                mm
              </button>
              <button type="button" onClick={() => reveal('Arabic typography')}>
                Arabic {s.size} pt
              </button>
              <button type="button" onClick={() => reveal('Albanian typography')}>
                Shqip {s.translation} pt
              </button>
              <span className={css.range}>
                {pair ? `Pages ${pages[spread].n}–${pair.n}` : `Page ${number}`} of{' '}
                {pages.at(-1)?.n || '–'} {rangeType}
              </span>
              <span>{zoom}%</span>
              <button
                type="button"
                className={css.fill}
                disabled={!book}
                onClick={() => dialog('Book statistics')}
              >
                {previewPage
                  ? `${Math.round(
                      (100 * previewPage.used) /
                        geometry(previewPage.local ?? book!.settings).height,
                    )}% filled`
                  : 'Statistics'}
              </button>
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
              {checked && (
                <button type="button" className={css.fonts} onClick={() => dialog('Loaded fonts')}>
                  Fonts ready
                </button>
              )}
              <button
                type="button"
                onClick={() => dialog('Print preflight')}
                className={css.validation}
                data-warning={!!error || !!warnings.length}
              >
                {error || warnings.length ? (
                  <AlertTriangle size={14} />
                ) : (
                  checked && <CheckCircle2 size={14} />
                )}
                {error ? '1 error' : validation}
              </button>
            </footer>
            <dialog
              aria-label={modal || 'Comparison'}
              ref={pop}
              className={css.modal}
              data-wide={!!comparison || !!job.layouts}
              onCancel={close}
            >
              <div className={css.modalTitle}>
                {job.layouts && 'Compare layouts'}
                {comparison ? 'Optimize layout' : modal}
                <button type="button" aria-label="Close" title="Close" onClick={close}>
                  <X size={18} />
                </button>
              </div>
              {modal && (
                <Projects
                  key={modal}
                  store={store}
                  action={modal}
                  scope={full || scope.target ? { ...scope, limit: pages.length } : scope}
                  summary={`${count} · ${
                    summary ? `${Math.round(summary.fill * 100)}% filled` : ''
                  }`}
                  close={close}
                  ready={!!checked && !busy}
                  manage={() => reveal('Presets')}
                />
              )}
              {modal === 'Command palette' && (
                <Commands
                  actions={actions}
                  jump={jump}
                  close={close}
                  reveal={reveal}
                  issues={issues}
                  store={store}
                />
              )}
              {modal === 'Keyboard shortcuts' && <Shortcuts />}
              {modal === 'Loaded fonts' && (
                <div className={css.info}>
                  <strong>
                    {book?.settings.arabic} · {book?.settings.latin}
                  </strong>
                  <p>Loaded for the generated pages</p>
                  {Array.from(
                    new Set(
                      Array.from(document.fonts)
                        .filter(
                          (face) => face.status === 'loaded' && face.family.startsWith('Studio'),
                        )
                        .map((face) => face.family),
                    ),
                  ).map((f) => (
                    <span key={f}>{f}</span>
                  ))}
                </div>
              )}
              {modal === 'Appearance' && (
                <div className={css.info}>
                  <p>Editor theme · Printed pages keep their original colors.</p>
                  <div className={css.themes} role="group" aria-label="Editor theme">
                    {Object.entries({ Light: Sun, Dark: Moon, System: Monitor }).map(
                      ([t, Icon]) => (
                        <button
                          type="button"
                          key={t}
                          aria-pressed={t === theme}
                          onClick={() => setTheme(t)}
                        >
                          <Icon size={15} aria-hidden="true" />
                          {t}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              )}
              {(modal === 'Export PDF' || modal === 'Preview range') && (
                <ScopeForm
                  preview={modal === 'Preview range'}
                  scope={scope}
                  s={s}
                  count={pages.length}
                  number={number}
                  exact={exact}
                  review={() => dialog('Print preflight')}
                  submit={(choice, compress, mode, filename, selected) => {
                    close();
                    if (modal === 'Preview range') {
                      pending.current = undefined;
                      pick();
                      setScope(choice);
                    } else {
                      job.exportPDF(
                        choice,
                        compress,
                        mode,
                        filename,
                        selected,
                        mode === 'Current page' ? pages.slice(current, current + 1) : pages,
                      );
                    }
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
                    {book.exact ? 'Measured selection' : 'Preview averages'} · {book.pages.length}{' '}
                    pages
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
              {modal === 'Print preflight' && (
                <Preflight
                  job={job}
                  current={current}
                  ready={!!checked}
                  pages={pages}
                  visit={(issue, entire) => {
                    close();
                    const target = entire && job.inspection ? job.inspection.pages : pages;
                    const word = target
                      .find((p) => p.n === issue.n)
                      ?.rows.flatMap((r) => r.cells)
                      .find((c) => c.word.id === issue.id)?.word;
                    if (target !== pages) {
                      pending.current = { page: issue.n };
                      setScope({ ...initial, limit: Infinity });
                    } else go(issue.n - scope.start);
                    const highlight = { kind: 'Arabic word', word, page: issue.n };
                    select(highlight);
                    setTimeout(
                      () => select((prev) => (prev === highlight ? undefined : prev)),
                      2500,
                    );
                  }}
                />
              )}
              {comparison && (
                <div className={css.info}>
                  <Optimization result={comparison} />
                  {s.goal === 'Target pages' && comparison.after !== s.target && (
                    <p>
                      Closest tested result within the selected limits. Adjust the locked settings
                      or minimum sizes to search further.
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
                  <button type="button" onClick={() => store.saveCandidate(comparison.chosen)}>
                    Save as new preset
                  </button>
                  <button type="button" onClick={close}>
                    Discard changes
                  </button>
                </div>
              )}
            </dialog>
          </div>
        </GuideContext.Provider>
      </Workspace.Provider>
    </ManualContext.Provider>
  );
}
