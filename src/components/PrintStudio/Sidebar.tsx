/* eslint-disable i18next/no-literal-string -- English print controls. */
import { ReactNode, useEffect, useState } from 'react';

import { X } from 'lucide-react';

import css from './Studio.module.scss';

interface Panels {
  book: boolean;
  page: boolean;
}

type Panel = keyof Panels;

const desktop = '(min-width: 1160px)';
const mobile = '(max-width: 840px)';

function defaultPanels(): Panels {
  return { book: !window.matchMedia(mobile).matches, page: window.matchMedia(desktop).matches };
}

export function useSidebars(): { panels: Panels; toggle: (panel: Panel) => void } {
  const [panels, setPanels] = useState(defaultPanels);
  useEffect(() => {
    const queries = [window.matchMedia(mobile), window.matchMedia(desktop)];
    const reset = () => setPanels(defaultPanels());
    queries.forEach((query) => query.addEventListener('change', reset));
    return () => queries.forEach((query) => query.removeEventListener('change', reset));
  }, []);

  const toggle = (panel: Panel) => {
    const both = window.matchMedia(desktop).matches;
    setPanels((current) => ({
      ...(both ? current : { book: false, page: false }),
      [panel]: !current[panel],
    }));
  };
  return { panels, toggle };
}

interface SidebarProps {
  panel: Panel;
  open: boolean;
  close: () => void;
  children: ReactNode;
}

export default function Sidebar({ panel, open, close, children }: SidebarProps): JSX.Element {
  const title = panel === 'book' ? 'Book settings' : 'Page settings';
  const closeLabel = `Close ${panel} settings`;
  return (
    <aside
      id={`${panel}-settings`}
      aria-label={title}
      className={`${css.sidebar} ${css[panel]}`}
      hidden={!open}
    >
      <div className={css.label}>
        {title}
        <button type="button" aria-label={closeLabel} title={closeLabel} onClick={close}>
          <X size={15} />
        </button>
      </div>
      {children}
    </aside>
  );
}
