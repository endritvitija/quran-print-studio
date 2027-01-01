/* eslint-disable max-lines -- Windowed page and outline views share navigation. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState, useMemo, useRef, useEffect } from 'react';

import {
  Lock,
  MessageSquare,
  CheckCircle2,
  FilePenLine,
  Circle,
  Search,
  SlidersHorizontal,
  ChevronRight,
  TriangleAlert,
  Grid2X2,
  ListTree,
} from 'lucide-react';

import { arabicSurahName, surahCaption } from './engine/labels';
import { Page } from './engine/paginate';
import { Settings, geometry } from './engine/settings';
import { names } from './engine/source';
import type { Issue } from './engine/validate';
import Miniature from './Miniature';
import { filters, search, locate, categorize, Target } from './navigation';
import usePreference from './preferences';
import css from './Studio.module.scss';

function reviewColor(review: string) {
  if (review === 'Needs review') return 'var(--warning)';
  if (review === 'Reviewed' || review === 'Approved') return 'var(--success)';
  if (review === 'Edited') return 'var(--guide)';
  return 'var(--mute)';
}
interface Props {
  pages: Page[];
  s: Settings;
  current: number;
  issues: Issue[];
  error: string;
  jump: (t: Target) => void;
  open: (v: string) => void;
}
export default function PagesPanel({ pages, s, current, issues, error, jump, open }: Props) {
  const [query, set] = useState('');
  const [outline, mode] = usePreference('outline', false);
  const [expanded, expand] = useState(0);
  const [filter, choose] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const [scroll, move] = useState(0);
  const [size, resize] = useState([260, 680]);
  const results = search(query, s);
  const { w, h } = geometry(s);
  const step = Math.ceil((((size[0] - 46) / 2) * h) / w) + 40;
  const rows = useMemo(() => categorize(pages, s, issues, error), [pages, s, issues, error]);
  const shown = useMemo(() => rows.filter((r) => r.flags[filter]), [rows, filter]);
  const start = Math.max(0, Math.floor(scroll / step) - 1) * 2;
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => {
      if (e.contentRect.width) resize([e.contentRect.width, e.contentRect.height]);
    });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const el = ref.current!;
    if (outline || query) return;
    const index = shown.findIndex((r) => r.i === current);
    const top = Math.floor(index / 2) * step;
    if (index >= 0 && (top < el.scrollTop || top + step > el.scrollTop + el.clientHeight)) {
      el.scrollTop = top;
    }
  }, [current, outline, query, step, shown]);
  const select = (t: Target) => {
    set('');
    jump(t);
  };
  const tab = (label: string, value: boolean, icon: React.ReactNode) => (
    <button
      type="button"
      aria-pressed={outline === value}
      onClick={() => {
        mode(value);
        set('');
        ref.current!.scrollTop = 0;
      }}
    >
      {icon}
      {label}
    </button>
  );
  return (
    <>
      <div className={css.find}>
        <Search size={15} />
        <input
          type="search"
          id="quran-search"
          aria-label="Search Quran"
          placeholder="Search Surah, Ayah or page…"
          value={query}
          onChange={(e) => {
            set(e.target.value);
            ref.current!.scrollTop = 0;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) select(results[0].target);
            if (e.key === 'Escape') set('');
          }}
        />
      </div>
      <div className={css.modes}>
        {tab('Thumbnails', false, <Grid2X2 size={14} />)}
        {tab('Outline', true, <ListTree size={15} />)}
        {!outline && (
          <label title="Filter pages" htmlFor="filter-pages" data-active={!!filter}>
            <SlidersHorizontal size={15} />
            <select
              id="filter-pages"
              aria-label="Filter pages"
              value={filter}
              onChange={(e) => {
                choose(+e.target.value);
                ref.current!.scrollTop = 0;
              }}
            >
              {filters.map((label, i) => (
                <option key={label} value={i}>
                  {label}
                  {pages.length && (!error || i === 2)
                    ? ` · ${rows.filter((r) => r.flags[i]).length}`
                    : ''}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {!!filter && !outline && (
        <button className={css.filter} type="button" onClick={() => open('Print preflight')}>
          {filters[filter]} · Preflight
        </button>
      )}
      <div className={css.thumbs} ref={ref} onScroll={(e) => move(e.currentTarget.scrollTop)}>
        {query &&
          (!results.length ? (
            <p>No matches. Try 2:255 or Xhuzi 30.</p>
          ) : (
            results.map((r) => (
              <button type="button" key={r.label} onClick={() => select(r.target)}>
                {r.label}
              </button>
            ))
          ))}
        {!query &&
          (outline ? (
            names.map((chapter, i) => {
              const c = i + 1;
              const ayah = c * 1000 + 1;
              const index = locate(pages, { ayah });
              return (
                <div key={c} className={css.outline}>
                  <div>
                    <button
                      type="button"
                      aria-label={`Show ayahs of ${chapter.transliteratedName}`}
                      title={`Show ayahs of ${chapter.transliteratedName}`}
                      aria-expanded={expanded === c}
                      onClick={() => expand(expanded === c ? 0 : c)}
                    >
                      <ChevronRight size={14} />
                    </button>
                    <button type="button" onClick={() => jump({ ayah })}>
                      {surahCaption(s, c)} <span lang="ar">{arabicSurahName(c)}</span>
                      <small>{pages[index]?.n}</small>
                    </button>
                  </div>
                  {expanded === c && (
                    <section>
                      {Array.from({ length: chapter.versesCount }, (unused, k) => (
                        <button type="button" key={k + 1} onClick={() => jump({ ayah: ayah + k })}>
                          {c}:{k + 1}
                        </button>
                      ))}
                    </section>
                  )}
                </div>
              );
            })
          ) : (
            <div
              style={{
                height: Math.ceil(shown.length / 2) * step,
                paddingTop: Math.floor(start / 2) * step,
              }}
              className={css.grid}
            >
              {shown
                .slice(start, start + 2 * (Math.ceil(size[1] / step) + 3))
                .map(({ page, i, flags, review, locked, noted }) => (
                  <button
                    type="button"
                    key={page.n}
                    aria-current={current === i ? 'page' : undefined}
                    aria-label={`Go to page ${page.n}`}
                    style={{ height: step }}
                    onClick={() => jump({ page: page.n })}
                  >
                    <Miniature page={page} s={s} />
                    <span>
                      {page.n}
                      {s.manual && (
                        <span
                          title={review}
                          aria-label={review}
                          role="img"
                          style={{
                            display: 'inline-flex',
                            color: reviewColor(review),
                          }}
                        >
                          {review === 'Edited' && <FilePenLine size={12} />}
                          {review === 'Unreviewed' && <Circle size={8} />}
                          {['Reviewed', 'Approved'].includes(review) && <CheckCircle2 size={12} />}
                          {review === 'Needs review' && <TriangleAlert size={12} />}
                        </span>
                      )}
                      {locked && <Lock size={12} aria-label="Locked" />}
                      {noted && <MessageSquare size={12} aria-label="Open notes" />}
                      {flags[1] && <TriangleAlert size={12} />}
                    </span>
                  </button>
                ))}
              {!shown.length && <p>{pages.length ? 'No matching pages' : 'Waiting for pages…'}</p>}
            </div>
          ))}
      </div>
    </>
  );
}
