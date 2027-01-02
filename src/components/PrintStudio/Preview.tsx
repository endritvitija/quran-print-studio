/* eslint-disable max-lines */
/* eslint-disable i18next/no-literal-string -- The print editor uses English controls alongside Albanian book content. */
import { useContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  File,
  Fullscreen,
  Minus,
  Plus,
  ScanLine,
  Ruler,
  Settings2,
  Focus,
  MousePointer2,
  TextSelect,
  GalleryVertical,
  ChevronDown,
} from 'lucide-react';

import { Page } from './engine/paginate';
import { Settings, geometry, pixels } from './engine/settings';
import { GuideContext } from './guides/editor';
import GuideOptions from './guides/GuideOptions';
import { useManual } from './manual/editor';
import { EditButton, EditTools } from './manual/Tools';
import Sheet from './Sheet';
import css from './Studio.module.scss';
import useCanvas from './useCanvas';
import { editable, useWorkspace } from './workspace';

export default function Preview({
  pages,
  s,
  current,
  go,
  scope,
  open,
  zoom,
  warning,
  error,
}: {
  pages: Page[];
  s: Settings;
  current: number;
  go: (i: number) => void;
  scope: string;
  open: () => void;
  zoom: (n: number) => void;
  warning: string;
  error: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { mode, dragging } = useContext(GuideContext)!;
  const menu = useRef<HTMLDivElement>(null);
  const {
    view,
    setView,
    fit,
    setFit,
    focus,
    toggleFocus,
    rulers,
    toggleRulers,
    reading,
    toggleReading,
    pick,
  } = useWorkspace();
  const [size, resize] = useState([0, 0]);
  const [factor, set] = useState(1);
  const [guides, toggle] = useState<string[]>(['Warnings']);
  const [tools, show] = useState(false);
  useEffect(() => {
    if (!tools) return undefined;
    const dismiss = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) show(false);
    };
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', close);
    };
  }, [tools]);
  const facing = view === 'Facing';
  const scroll = view === 'Continuous';
  const { w, h } = geometry(s);
  const wide = Math.max(
    0.1,
    (size[0] - (rulers ? 58 : 44) - (facing ? 12 : 0)) / pixels(w) / (facing ? 2 : 1),
  );
  const normal = fit === 'Fit width' ? wide : factor;
  const scale =
    fit === 'Fit page' ? Math.min(wide, Math.max(0.1, (size[1] - 46) / pixels(h))) : normal;
  const step = pixels(h) * scale + 24;
  const i = Math.max(0, Math.min(current, pages.length - 1));
  const navigate = (n: number) => {
    const next = Math.max(0, Math.min(pages.length - 1, n));
    pick();
    go(next);
    if (scroll && ref.current) ref.current.scrollTop = step * next;
  };
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      resize([entry.contentRect.width, entry.contentRect.height]),
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => zoom(Math.round(100 * scale)), [scale, zoom]);
  useLayoutEffect(() => {
    if (!ref.current) return;
    if (scroll && Math.round(ref.current.scrollTop / step) !== i) ref.current.scrollTop = step * i;
    else if (!scroll) ref.current.scrollTop = 0;
  }, [step, scroll, i]);
  const adjust = useCallback(
    (delta: number) => {
      set(Math.max(0.1, Math.min(4, scale + delta)));
      setFit('Manual');
    },
    [scale, setFit],
  );
  useCanvas(ref, scale, adjust, dragging);
  const number = pages[i]?.n ?? 1;
  // Pair from the beginning of the selected range, including the opening two pages.
  const batch = facing ? 2 : 1;
  const spread = i - (i % batch);
  const start = scroll ? Math.max(0, i - 2) : spread;
  const end = scroll ? start + Math.ceil(size[1] / step) + 5 : spread + batch;
  const shown = pages.slice(start, end);
  const paired = facing && shown.length === 2;
  const leftIndex = s.rtl ? 1 : 0;
  const manual = useManual();
  const turn = (left: boolean) => spread + (left === s.rtl ? batch : -batch);
  useEffect(() => {
    const onArrow = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        editable(event) ||
        (event.target as Element)?.closest?.('[role="slider"],[role="menu"],[role="tablist"]') ||
        document.querySelector('dialog[open]') ||
        window.getSelection()?.toString() ||
        dragging ||
        manual.cancel.current ||
        manual.fix.active ||
        manual.proposal ||
        !pages.length
      ) {
        return;
      }
      event.preventDefault();
      const left = event.key === 'ArrowLeft';
      // Editing selects individual pages, including the second page of a spread.
      const next = manual.enabled ? i + (left === s.rtl ? 1 : -1) : turn(left);
      if (next >= 0 && next < pages.length) navigate(next);
    };
    window.addEventListener('keydown', onArrow);
    return () => window.removeEventListener('keydown', onArrow);
  });
  const pageArrow = (left: boolean) => {
    const next = turn(left);
    const label = left === s.rtl ? 'Next page' : 'Previous page';
    return (
      <button
        type="button"
        disabled={next < 0 || next >= pages.length}
        onClick={() => navigate(next)}
        aria-keyshortcuts={left ? 'ArrowLeft' : 'ArrowRight'}
        aria-label={label}
        title={label}
      >
        {left ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
      </button>
    );
  };
  return (
    <main className={css.preview} tabIndex={-1}>
      <div className={css.controls}>
        <button type="button" onClick={open} aria-label="Preview range" title="Preview range">
          {scope}
          <ChevronDown size={14} />
        </button>
        <div className={css.group}>
          {(
            [
              ['Single', File],
              ['Facing', BookOpen],
              ['Continuous', GalleryVertical],
            ] as const
          ).map(([v, Icon]) => (
            <button
              type="button"
              aria-label={v}
              title={v}
              aria-pressed={view === v}
              key={v}
              onClick={() => setView(v)}
            >
              <Icon size={16} />
            </button>
          ))}
        </div>
        <div className={css.group}>
          <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => adjust(-0.1)}>
            <Minus size={15} />
          </button>
          <input
            key={scale}
            type="text"
            className={css.zoom}
            aria-label="Zoom percentage"
            title="Zoom percentage · Double click for 100%"
            defaultValue={`${Math.round(scale * 100)}%`}
            onFocus={(e) => e.target.select()}
            onDoubleClick={() => adjust(1 - scale)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const v = Number(e.target.value.replace('%', '').replace(',', '.'));
              if (v > 0 && v !== Math.round(scale * 100)) adjust(v / 100 - scale);
              const input = e.target;
              input.value = `${Math.round(scale * 100)}%`;
            }}
          />
          <select
            aria-label="Zoom"
            title="Fit page · Shift 1 / Fit width · Shift 2"
            value={fit}
            onChange={(e) => {
              setFit(e.target.value);
              if (e.target.value === 'Actual size') set(1);
            }}
          >
            {['Fit page', 'Fit width', 'Actual size', ...(fit === 'Manual' ? ['Manual'] : [])].map(
              (v) => (
                <option key={v} value={v}>
                  {v === 'Manual' ? `${Math.round(scale * 100)}%` : v}
                </option>
              ),
            )}
          </select>
          <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => adjust(0.1)}>
            <Plus size={15} />
          </button>
        </div>
        <div className={css.group} ref={menu}>
          {!focus && (
            <>
              {!reading && <EditButton />}
              <button
                type="button"
                aria-label="Show guides"
                title="Show guides"
                data-tip="Show guides · G"
                aria-pressed={tools}
                onClick={() => show(!tools)}
              >
                <Settings2 size={16} />
              </button>
              <button
                type="button"
                title="Rulers (R)"
                aria-label="Rulers"
                aria-pressed={rulers}
                onClick={toggleRulers}
              >
                <Ruler size={16} />
              </button>
              <button
                type="button"
                title={reading ? 'Edit properties' : 'Select text'}
                aria-label="Text selection"
                aria-pressed={reading}
                onClick={toggleReading}
              >
                {reading ? <TextSelect size={16} /> : <MousePointer2 size={16} />}
              </button>
              <button
                type="button"
                title="Focus mode"
                aria-label="Focus mode"
                onClick={toggleFocus}
              >
                <Focus size={16} />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Fullscreen"
            title="Fullscreen"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Fullscreen size={17} />
          </button>
          {tools && !focus && (
            <div className={css.popover}>
              <GuideOptions />
              {['Margins', 'Content', 'Rows', 'Warnings'].map((g) => (
                <label htmlFor={`guide-${g}`} key={g} className={css.check}>
                  <input
                    id={`guide-${g}`}
                    type="checkbox"
                    checked={guides.includes(g)}
                    onChange={() =>
                      toggle(guides.includes(g) ? guides.filter((v) => v !== g) : [...guides, g])
                    }
                  />
                  {g}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <EditTools />
      <div
        className={css.canvas}
        role="region"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard access to panning, rulers and zoom.
        tabIndex={0}
        aria-label="Document workspace"
        data-rulers={rulers && !reading && !focus}
        data-dragging={dragging}
        ref={ref}
        onScroll={(e) => {
          if (scroll && !dragging) {
            go(Math.min(pages.length - 1, Math.round(e.currentTarget.scrollTop / step)));
          }
        }}
      >
        {!pages.length ? (
          <div className={css.empty}>
            <ScanLine size={32} />
            Book preview
          </div>
        ) : (
          <div
            className={css.sheets}
            style={
              scroll
                ? { height: pages.length * step, paddingTop: start * step, flexDirection: 'column' }
                : { flexDirection: facing && s.rtl ? 'row-reverse' : 'row' }
            }
          >
            {shown.map((p, index) => (
              <Sheet
                key={p.n}
                open={() => {
                  go(start + index);
                  setView('Single');
                }}
                page={p}
                s={s}
                scale={scale}
                guides={focus || reading || mode === 'Hidden' ? [] : guides}
                leftPage={paired ? index === leftIndex : undefined}
              />
            ))}
          </div>
        )}
      </div>
      {error ||
        (!focus && mode !== 'Hidden' && !!warning && guides.includes('Warnings') && (
          <div className={css.warn}>{warning}</div>
        ))}
      <div className={css.pager}>
        {pageArrow(true)}
        <input
          aria-label="Page number"
          key={number}
          type="number"
          defaultValue={number}
          onBlur={(e) => navigate(+e.target.value - (pages[0]?.n || 1))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />{' '}
        / {pages[pages.length - 1]?.n || '–'}
        {pageArrow(false)}
      </div>
    </main>
  );
}
