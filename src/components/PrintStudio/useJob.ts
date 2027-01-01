/* eslint-disable max-lines -- One cancellable queue for all publication jobs. */
import { useCallback, useEffect, useRef, useState } from 'react';

import { Book, calculate, Job } from './engine/book';
import compareLayouts, { Comparison } from './engine/comparison';
import { optimize } from './engine/optimizer';
import type { Page } from './engine/paginate';
import { inspect } from './engine/preflight';
import { Settings } from './engine/settings';
import { maximumPages } from './engine/smartSettings';
import { range } from './engine/source';
import { locate } from './navigation';
import { Scope } from './Scope';
import { download } from './usePresets';

export default function useJob(s: Settings, scope: Scope) {
  const [book, setBook] = useState<Book>();
  const [exact, setExact] = useState<number>();
  const [status, progress] = useState('Loading fonts…');
  const [error, fail] = useState('');
  const [busy, busySet] = useState(true);
  const fullScope = useRef<Scope>();
  const [displayScope, display] = useState<Scope>();

  const [audit, setAudit] =
    useState<Awaited<ReturnType<typeof import('./engine/export').default>>>();
  const [inspection, record] = useState<{
    book: Book;
    pages: Page[];
    label: string;
    count: number;
  }>();
  const [layouts, setLayouts] = useState<Comparison>();
  const [comparison, compare] = useState<{
    original?: Book;
    candidate: Book;
    chosen: Settings;
    before: number;
    after: number;
    full: boolean;
  }>();
  const active = useRef<AbortController>();
  const firstLoad = useRef(true);
  const committed = useRef<Book>();
  const scheduled = useRef<ReturnType<typeof setTimeout>>();
  const cancel = useCallback(() => {
    clearTimeout(scheduled.current);
    active.current?.abort();
    busySet(false);
    progress('Cancelled');
  }, []);
  const run = useCallback(async (task: (job: Job) => Promise<string>) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    fail('');
    busySet(true);
    try {
      const message = await task({
        signal,
        progress: (msg) => {
          if (!signal.aborted) progress(msg);
        },
      });
      if (!signal.aborted) progress(message);
    } catch (e) {
      if (!signal.aborted) {
        fail((e as Error).message);
        progress('Check layout');
      }
    } finally {
      if (!signal.aborted) busySet(false);
    }
  }, []);
  const refresh = useCallback(
    (all = false) =>
      run(async (job) => {
        const { signal } = job;
        const selected = scope.selection.from !== range.from || scope.selection.to !== range.to;
        const selection = all ? range : scope.selection;
        let limit = all || selected || scope.end ? Infinity : scope.limit;
        let result = await calculate(s, selection, job, limit);
        // Grow only a prefix for an ungenerated reference. Publish once it contains the target.
        while (
          !result.exact &&
          scope.target &&
          locate(result.pages, { ayah: scope.target }) === -1
        ) {
          signal.throwIfAborted();
          limit *= 3;
          // eslint-disable-next-line no-await-in-loop -- Reuse the previous window and stop at the requested ayah.
          result = await calculate(s, selection, job, limit);
        }
        signal.throwIfAborted();
        if (result.exact && (all || !selected)) setExact(result.pages.length);
        if (!all || (!selected && !scope.end)) {
          if (scope.end > result.pages.length) {
            throw Error(`Choose a range within pages 1–${result.pages.length}.`);
          }
          fullScope.current = all ? scope : undefined;
          display(scope);
          setBook({ ...result, settings: s });
        }
        return result.exact && (all || selected || scope.end || scope.target)
          ? 'Layout checked'
          : 'Preview checked';
      }),
    [s, scope, run],
  );
  useEffect(() => {
    active.current?.abort();
    fail('');
    setLayouts(undefined);
    record(undefined);
    setAudit(undefined);
    compare(undefined);
    if (committed.current?.settings === s) {
      const next = committed.current;
      committed.current = undefined;
      setBook(next);
      setExact(next.exact ? next.pages.length : undefined);
      progress(next.exact ? 'Layout checked' : 'Preview checked');
      busySet(false);
      return undefined;
    }
    setExact(undefined);
    busySet(true);
    progress('Updating…');
    scheduled.current = setTimeout(
      () => {
        firstLoad.current = false;
        refresh(fullScope.current === scope);
      },
      firstLoad.current || s.manual ? 0 : 260,
    );
    return () => {
      clearTimeout(scheduled.current);
      active.current?.abort();
    };
  }, [s, scope, refresh]);
  const compareBooks = () =>
    run(async (job) => {
      const report = await compareLayouts(s, job);
      job.signal.throwIfAborted();
      setLayouts(report);
      if (s.mode === 'Smart' && s.head >= 6) setExact(report.smart.exact);
      if (s.mode === 'Traditional Compact Mushaf') setExact(report.classic.exact);
      return 'Comparison ready';
    });
  const optimizeBook = () =>
    run(async (job) => {
      const result = await optimize(s, job);
      job.signal.throwIfAborted();
      const original = result.before ? await calculate(s, range, job) : undefined;
      const candidate = await calculate(result.chosen, range, job);
      job.signal.throwIfAborted();
      const before = original?.pages.length || 0;
      const after = candidate.pages.length;
      if (before && s.pagination.enabled && after > maximumPages(before, s.pagination)) {
        throw Error('Candidate exceeds the maximum page increase. Review the pagination budget.');
      }
      compare({ ...result, original, candidate, before, after, full: true });
      return 'Comparison ready';
    });
  const check = (label: string, visible: Page[]) =>
    run(async (job) => {
      record(undefined);
      if (label === 'Exported PDF' && audit) {
        const { PDFDocument } = await import('pdf-lib');
        const { default: verify } = await import('./engine/auditPdf');
        verify(
          await PDFDocument.load(await audit.file.arrayBuffer()),
          audit.count,
          audit.w,
          audit.h,
        );
        return `Exported PDF checked · ${audit.count} pages`;
      }
      const entire = label === 'Entire Quran';
      const source = entire ? await calculate(s, range, job) : book;
      if (!source || (!entire && source.settings !== s)) {
        throw Error('Refresh the layout to validate the current settings.');
      }
      const pages = entire ? source.pages : visible;
      const count = await inspect(pages, s, job);
      job.signal.throwIfAborted();
      if (entire) setExact(source.pages.length);
      record({ book: source, pages, label, count });
      return `${label} checked`;
    });
  // eslint-disable-next-line react-func/max-lines-per-function -- Validate the active layout before publication.
  const exportPDF = (
    choice: Scope,
    compact: boolean,
    mode: string,
    name: string,
    selected: number[],
    visible: Page[],
  ) =>
    // eslint-disable-next-line react-func/max-lines-per-function -- Validate and publish the selected layout.
    run(async (job) => {
      setAudit(undefined);
      job.progress('Preparing document…');
      const current = mode.startsWith('Current');
      if (current && book?.settings !== s) {
        throw Error('Wait for a validated layout before exporting.');
      }
      const result = current ? book : await calculate(s, choice.selection, job);
      job.signal.throwIfAborted();
      if (!result) throw Error('Refresh the preview before export.');
      if (!current && choice.selection.from === 1001 && choice.selection.to === 114006) {
        setExact(result.pages.length);
      }
      if (
        choice.end > result.pages.length ||
        (mode === 'Selected pages' && selected.some((n) => n > result.pages.length))
      ) {
        throw Error(`The book has ${result.pages.length} pages. Shorten the range.`);
      }
      const rangePages =
        mode === 'Selected pages'
          ? selected.map((n) => result.pages[n - 1])
          : result.pages.slice(choice.start - 1, choice.end || undefined);
      const pages = current ? visible : rangePages;
      job.progress('Checking content integrity…');
      await inspect(pages, s, job);
      const { default: exportBook } = await import('./engine/export');
      const pdf = await exportBook(pages, s, job.signal, job.progress, compact);
      job.signal.throwIfAborted();
      const filename = name.replace(/\.pdf$/i, '').replace(/[^\p{L}\p{N} ._-]/gu, '_');
      download(pdf.file, filename ? `${filename}.pdf` : `Quran-${s.format}-${pages.length}p.pdf`);
      setAudit(pdf);
      return `PDF ready · ${pages.length} ${pages.length === 1 ? 'page' : 'pages'}`;
    });
  return {
    book,
    commitManual: (value: Book) => {
      committed.current = value;
    },
    displayScope,
    matchesScope: displayScope === scope,
    showFull: fullScope.current === scope,
    exact,
    status,
    error,
    busy,
    refresh,
    comparison,
    compare,
    cancel,
    layouts,
    setLayouts,
    compareBooks,
    optimizeBook,
    exportPDF,
    check,
    audit,
    inspection,
  };
}
