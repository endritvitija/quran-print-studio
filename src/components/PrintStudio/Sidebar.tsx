/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState, useEffect, useCallback, ReactNode, useRef } from 'react';

import { ChevronsDownUp, ChevronsUpDown, X } from 'lucide-react';

import usePreference from './preferences';
import css from './Studio.module.scss';

type Panel = 'book' | 'page';
const viewport = () => {
  if (window.innerWidth >= 1160) return 'wide';
  return window.innerWidth > 840 ? 'small' : 'mobile';
};
export function useSidebars() {
  const [size, setSize] = useState(viewport);
  const [desktop, set] = usePreference('panels', { book: true, page: true });
  const [small, show] = useState({ book: size === 'small', page: false });
  useEffect(() => {
    const resize = () => {
      const next = viewport();
      if (size !== next) {
        setSize(next);
        show({ book: next === 'small', page: false });
      }
    };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [size]);
  const wide = size === 'wide';
  const panels = wide ? desktop : small;
  const toggle = useCallback(
    (panel: Panel, target = !panels[panel]) => {
      if (wide) set((old) => ({ ...old, [panel]: target }));
      else show({ book: panel === 'book' && target, page: panel === 'page' && target });
    },
    [wide, set, panels],
  );
  const both = () => {
    if (wide) {
      const open = !desktop.book && !desktop.page;
      set({ book: open, page: open });
    } else if (small.book || small.page) show({ book: false, page: false });
    else toggle('book');
  };
  return { panels, toggle, both };
}

interface Props {
  panel: Panel;
  open: boolean;
  close: () => void;
  children: ReactNode;
  title?: string;
  tabs?: ReactNode;
}
export default function Sidebar({ panel, open, close, children, title, tabs }: Props) {
  const book = panel === 'book';
  const sidebar = useRef<HTMLElement>(null);
  const [expanded, expand] = useState(false);
  const min = book ? 220 : 240;
  const max = min + 200;
  const [width, set] = usePreference(`${panel}-width`, min + 40);
  const start = useRef(0);
  const resize = (n: number) => set(Math.min(max, Math.max(min, n)));
  useEffect(() => {
    const el = sidebar.current!;
    const sync = () => expand(!el.querySelector('details:not([open])'));
    el.addEventListener('toggle', sync, true);
    return () => el.removeEventListener('toggle', sync, true);
  }, [title]);
  const label = book ? 'Book settings' : 'Page settings';
  const action = expanded ? 'Collapse all' : 'Expand all';
  return (
    <aside
      ref={sidebar}
      hidden={!open}
      aria-label={label}
      id={`${panel}-settings`}
      className={`${css.sidebar} ${css[panel]}`}
      style={{ width }}
    >
      <div className={css.label}>
        {tabs || title || label}
        {!book && (
          <button
            type="button"
            className={css.toggleAll}
            title={action}
            aria-label={action}
            onClick={() =>
              sidebar.current
                ?.querySelectorAll('details')
                .forEach((d) => d.toggleAttribute('open', !expanded))
            }
          >
            {expanded ? <ChevronsDownUp size={15} /> : <ChevronsUpDown size={15} />}
          </button>
        )}
        <button
          type="button"
          aria-label={`Close ${panel} settings`}
          title={`Close ${panel} settings`}
          onClick={close}
        >
          <X size={15} />
        </button>
      </div>
      {children}
      <input
        type="range"
        className={css.resize}
        min={min}
        max={max}
        value={width}
        aria-label={`${label} width`}
        aria-valuetext={`${width} pixels`}
        onChange={(e) => resize(+e.target.value)}
        onPointerDown={(e) => {
          e.preventDefault();
          start.current = width + (book ? -1 : 1) * e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            resize(start.current + (book ? 1 : -1) * e.clientX);
          }
        }}
        onDoubleClick={() => resize(min + 40)}
      />
    </aside>
  );
}
