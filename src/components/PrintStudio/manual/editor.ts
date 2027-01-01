/* eslint-disable no-nested-ternary -- Navigation filters. */
/* eslint-disable react-func/max-lines-per-function, max-lines -- Transaction boundary for toolbar, inspector and pointer operations. */
import { createContext, useContext, useEffect, useState, useRef } from 'react';

import type { Book } from '../engine/book';
import { first, Page } from '../engine/paginate';
import type { Word } from '../engine/source';
import type { Issue } from '../engine/validate';
import type { Store } from '../usePresets';
import { editable } from '../workspace';

import { draft, insertPage, lock, review, rowChange, shiftWord, touch } from './actions';
import { status, withManual } from './apply';
import { empty, Manual, patchFor, Status } from './model';
import useAutoFix from './useAutoFix';

type Mode =
  | 'Current page'
  | 'Selected word'
  | 'Selected row'
  | 'Selected Ayah'
  | 'Current Surah'
  | 'Selected page range'
  | 'Entire book';
type Action = (m: Manual) => void;
interface Options {
  store: Store;
  book?: Book;
  pages: Page[];
  current: number;
  ready: boolean;
  issues: Issue[];
  go: (i: number) => void;
  open: () => void;
  accept: (b: Book) => void;
  hidden: boolean;
}
export function useEditor({
  store,
  book,
  pages,
  current,
  ready,
  issues,
  go,
  open,
  accept,
  hidden,
}: Options) {
  const [editing, setEditing] = useState(false);
  const [mode, setMode] = useState<Mode>('Current page');
  const [word, select] = useState<Word>();
  const [group, show] = useState('Spacing');
  const [message, warn] = useState('');
  const [proposal, stage] = useState<Book>();
  const [gapScope, setGapScope] = useState('This gap only');
  const [marked, mark] = useState<number[]>([]);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(1);
  const [clip, copy] = useState<import('./model').Style>();
  const [flow, setFlow] = useState('Current page only');
  const [span, setSpan] = useState(3);
  const cancel = useRef<() => void>();
  const page = pages[current];
  const fix = useAutoFix(book, page, ready && !hidden);
  const enabled = editing && !hidden && !!book;
  const s = book?.settings ?? store.s;
  const m = s.manual ?? empty();
  const patch = page && patchFor(m, page);
  const cell = word && page?.rows.find((r) => r.cells.some((c) => c.word.index === word.index));
  const row = cell ?? page?.rows[0];
  const selected = cell && word ? word : row && first(row);
  const scope =
    !cell && mode.startsWith('Selected') && mode !== 'Selected page range' ? 'Current page' : mode;
  const pick = (kind: Mode, w?: Word, p?: Page, extend = false) => {
    fix.dismiss();
    if (p && p !== page) go(pages.indexOf(p));
    if (kind === 'Selected page range') {
      setFrom((p ?? page)?.n ?? 1);
      setTo((p ?? page)?.n ?? 1);
    }
    select(w);
    setMode(kind);
    warn('');
    stage(undefined);
    if (w && kind === 'Selected row') {
      mark(extend ? [...new Set([...marked, w.index])] : [w.index]);
    } else mark([]);
    if (kind === 'Current page') show('Spacing');
    open();
  };
  const toggle = () => {
    fix.dismiss();
    if (!enabled && !ready) return;
    setEditing(!enabled);
    setFrom(page?.n ?? 1);
    setTo(page?.n ?? 1);
    if (!enabled) pick('Current page');
    else {
      select(undefined);
      stage(undefined);
      warn('');
    }
  };
  const apply = (result: Book) => {
    if (!ready || !book || book.settings !== store.s) return;
    const { value } = store.edit({ manual: result.settings.manual });
    accept({ ...result, settings: value });
    stage(undefined);
    warn('');
  };
  const run = (action: Action, preview = false) => {
    if (!ready || !book) return undefined;
    try {
      const next = draft(book);
      action(next);
      // Reset empty rules to inheritance without dropping moved boundaries.
      Object.entries(next.words).forEach(([key, v]) => {
        if (!Object.values(v).some((value) => value !== undefined)) delete next.words[+key];
      });
      const baseline = book.automatic ?? book;
      next.pages = next.pages.filter((p) => {
        if (p.lock || p.pageBreak || p.recompose || Object.keys(p.style).length) return true;
        const original = baseline.pages[p.original - 1];
        if (
          !original ||
          original.rows[0]?.cells[0].word.index !== p.start ||
          original.rows.at(-1)?.cells.at(-1)?.word.index !== p.end
        ) {
          return true;
        }
        return original.rows.some((r) =>
          r.cells.some(
            ({ word: w }) =>
              next.words[w.index] ||
              next.rows[w.index] ||
              next.breaks[w.index] ||
              next.ayahs[w.index - w.p + 1],
          ),
        );
      });
      const result = withManual(book, next);
      if (preview) {
        stage(result);
        warn('');
      } else apply(result);
      return result;
    } catch (e) {
      stage(undefined);
      warn((e as Error).message);
      return undefined;
    }
  };
  const previous = useRef(page?.n);
  useEffect(() => {
    if (previous.current !== page?.n) {
      previous.current = page?.n;
      stage(undefined);
      warn('');
      mark([]);
      if (!cell) {
        setMode('Current page');
        select(undefined);
      }
    }
  }, [page, cell]);
  useEffect(() => {
    stage(undefined);
    warn('');
  }, [book]);
  const navigate = (kind: Status | 'Warnings') => {
    const remaining = pages.slice(current + 1).concat(pages.slice(0, current));
    const target = remaining.find(
      (p) =>
        !p.blank &&
        (kind === 'Warnings'
          ? issues.some((v) => v.n === p.n)
          : kind === 'Edited'
          ? p.manual
          : status(p, s) === kind),
    );
    if (target) {
      go(pages.indexOf(target));
      warn('');
    } else warn('No matching page in the generated range.');
  };
  const setGap = (p: Page, k: number, value: number, preview = false) => {
    const r = p.rows[k];
    const { index } = first(r);
    return run((next) => {
      if (gapScope === 'Entire current page' || gapScope === 'Entire document') {
        touch(next, p).style.space = value;
      } else {
        const rows = gapScope === 'Selected rows' ? [...new Set([...marked, index])] : [index];
        p.rows.forEach((item, i) => {
          if (!rows.includes(first(item).index)) return;
          if (i && next.rows[first(p.rows[i - 1]).index]?.locked) {
            throw Error('Unlock the preceding row first.');
          }
          rowChange(next, p, item, { above: value });
        });
      }
    }, preview);
  };
  const saveGap = (p: Page, k: number, value: number) => {
    if (gapScope === 'Entire document') {
      stage(undefined);
      if (value < 1 || value > 100) {
        warn('Document row spacing must be between 1 and 100 pt.');
        return;
      }
      store.edit({ space: value });
    } else setGap(p, k, value);
  };
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        e.defaultPrevented ||
        document.querySelector('dialog[open]') ||
        hidden ||
        editable(e) ||
        window.getSelection()?.toString()
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      const command = e.ctrlKey || e.metaKey;
      if (fix.active) {
        if (key === 'escape') {
          fix.dismiss();
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }
      if (key === 'e' && !command && !e.altKey) toggle();
      else if (!enabled || !page) return;
      else if (key === 'escape') {
        if (cancel.current) cancel.current();
        else if (proposal) stage(undefined);
        else if (mode !== 'Current page') pick('Current page');
        else toggle();
      } else if (command && key === 'enter' && selected) {
        run((next) => insertPage(next, page, selected.index));
      } else if (command) return;
      else if (e.altKey && selected && ['arrowdown', 'arrowup'].includes(key)) {
        run((next) => shiftWord(next, page, selected, key === 'arrowup' ? -1 : 1));
      } else if (e.altKey) return;
      else if (key === 'l') run((next) => lock(next, page, s, e.shiftKey ? undefined : 'Full'));
      else if (key === 'r' && e.shiftKey) run((next) => review(next, page, s, 'Reviewed'));
      else if (key === 'a' && e.shiftKey) {
        run((next) => {
          review(next, page, s, 'Approved');
          lock(next, page, s, 'Full');
        });
      } else if (key === 'n') navigate('Unreviewed');
      else if (
        ['arrowright', 'arrowleft'].includes(key) &&
        !(e.target as HTMLElement).closest('[role=slider]')
      ) {
        go(
          Math.max(
            0,
            Math.min(pages.length - 1, current + ((key === 'arrowleft') === s.rtl ? 1 : -1)),
          ),
        );
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', handle, true);
    return () => window.removeEventListener('keydown', handle, true);
  });
  return {
    enabled,
    hidden,
    fix,
    toggle,
    mode: scope,
    setMode,
    group,
    show,
    book: book!,
    s,
    m,
    page,
    pages,
    row,
    word: selected,
    patch,
    pick,
    ready,
    apply,
    run,
    message,
    warn,
    proposal,
    stage,
    go,
    issues,
    store,
    navigate,
    setGap,
    saveGap,
    cancel,
    gapScope,
    setGapScope,
    marked,
    from,
    setFrom,
    to,
    setTo,
    flow,
    setFlow,
    span,
    setSpan,
    clip,
    copy,
  };
}
export type Editor = ReturnType<typeof useEditor>;
export const ManualContext = createContext<Editor | null>(null);
export const useManual = () => useContext(ManualContext)!;
