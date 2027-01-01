/* eslint-disable max-lines -- Toolbar and its two menus. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useEffect, useRef, useState } from 'react';

import {
  PanelLeft,
  PanelRight,
  ChevronDown,
  Ellipsis,
  Undo2,
  Redo2,
  Download,
  Sparkles,
  Columns2,
  Search,
  CheckCircle2,
  Focus,
  Save,
} from 'lucide-react';
import Image from 'next/image';

import type { useSidebars } from './Sidebar';
import css from './Studio.module.scss';
import type { Store } from './usePresets';

interface Props {
  store: Store;
  side: ReturnType<typeof useSidebars>;
  open: (s: string) => void;
  compare: () => void;
  optimize: () => void;
  busy: boolean;
  ready: boolean;
  focus: boolean;
  toggleFocus: () => void;
}
export default function Toolbar({
  store,
  side,
  open,
  compare,
  optimize,
  busy,
  ready,
  focus,
  toggleFocus,
}: Props) {
  const { undo, redo, canUndo, canRedo, project, saveStatus, saveNow } = store;
  const { panels, toggle, both } = side;
  const [menu, set] = useState('');
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (!header.current?.querySelector('[data-open]')?.contains(e.target as Node)) set('');
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set('');
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  const item = (label: string, action = () => open(label), hint = '') => (
    <button
      type="button"
      onClick={() => {
        set('');
        action();
      }}
    >
      {label}
      {hint && <kbd>{hint}</kbd>}
    </button>
  );
  const panel = (left: boolean) => {
    const key = left ? 'book' : 'page';
    const Icon = left ? PanelLeft : PanelRight;
    const label = `Toggle ${key} settings`;
    return (
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-controls={`${key}-settings`}
        aria-expanded={panels[key]}
        onClick={() => toggle(key)}
      >
        <Icon size={17} />
      </button>
    );
  };
  return (
    <header className={css.header} ref={header}>
      <h1>
        <Image
          className={css.logo}
          src="/fonts/quran/hafs/Quran-Print-Studio-Blue.svg"
          width={170}
          height={28}
          alt="Quran Print Studio"
          priority
          unoptimized
        />
      </h1>
      {focus ? (
        <button className={css.exit} type="button" onClick={toggleFocus}>
          <Focus size={16} />
          Exit focus mode
        </button>
      ) : (
        <>
          {panel(true)}
          <div className={css.anchor} data-open={menu === 'project' || undefined}>
            <button
              className={css.project}
              type="button"
              aria-expanded={menu === 'project'}
              title="Project menu"
              onClick={() => set(menu ? '' : 'project')}
            >
              <span>{project}</span>
              <ChevronDown size={14} />
            </button>
            {menu === 'project' && (
              <div className={css.menu}>
                {item('Rename project')}
                {item('Save', saveNow, '⌘ / Ctrl S')}
                {item('Save as')}
                {item('Duplicate project')}
                {item('Open project')}
                <hr />
                {item('Manage presets')}
                {item('Save preset', () => store.save())}
                {item('Import settings')}
                {item('Export settings')}
                {item('Version history')}
                {item('Reset to saved settings', store.resetSaved)}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label={saveStatus}
            title={`${saveStatus} · Save project (⌘ / Ctrl S)`}
            className={css.save}
            onClick={saveNow}
          >
            {saveStatus === 'All changes saved' ? <CheckCircle2 size={16} /> : <Save size={16} />}
            <span>{saveStatus}</span>
          </button>
          <div className={css.history}>
            <button
              type="button"
              title="Undo"
              data-tip="Undo · ⌘ / Ctrl Z"
              aria-label="Undo"
              aria-keyshortcuts="Control+Z Meta+Z"
              disabled={!canUndo}
              onClick={undo}
            >
              <Undo2 size={16} />
            </button>
            <button
              type="button"
              title="Redo"
              data-tip="Redo · ⌘ / Ctrl Shift Z"
              aria-label="Redo"
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z"
              disabled={!canRedo}
              onClick={redo}
            >
              <Redo2 size={16} />
            </button>
          </div>
          <div className={css.actions}>
            <button
              type="button"
              title="Command palette (⌘ / Ctrl K)"
              aria-label="Command palette"
              onClick={() => open('Command palette')}
            >
              <Search size={17} />
              <kbd>⌘ K</kbd>
            </button>
            <button
              type="button"
              title="Compare layouts"
              aria-label="Compare layouts"
              disabled={busy || !ready}
              onClick={compare}
            >
              <Columns2 size={16} />
              <span>Compare layouts</span>
            </button>
            <button
              type="button"
              title="Optimize layout"
              aria-label="Optimize layout"
              disabled={busy}
              onClick={optimize}
            >
              <Sparkles size={16} />
              <span>Optimize layout</span>
            </button>
            <button
              type="button"
              className={css.primary}
              aria-label="Export PDF"
              title="Export PDF"
              data-tip="Export · ⌘ / Ctrl E"
              aria-keyshortcuts="Control+E Meta+E"
              disabled={busy || !ready}
              onClick={() => open('Export PDF')}
            >
              <Download size={16} />
              <b>Export PDF</b>
            </button>
          </div>
          {panel(false)}
          <div className={css.anchor} data-open={menu === 'more' || undefined}>
            <button
              title="More options"
              aria-label="More options"
              type="button"
              aria-expanded={menu === 'more'}
              onClick={() => set(menu ? '' : 'more')}
            >
              <Ellipsis size={18} />
            </button>
            {menu === 'more' && (
              <div className={`${css.menu} ${css.end}`}>
                {item('Command palette', undefined, '⌘ / Ctrl K')}
                <div className={css.smallActions}>
                  {!busy && ready && item('Compare layouts', compare)}
                  {!busy && item('Optimize layout', optimize)}
                  {canUndo && item('Undo', undo)}
                  {canRedo && item('Redo', redo)}
                </div>
                {item('Focus mode', toggleFocus)}
                {item('Toggle both sidebars', both)}
                {item('Appearance')}
                {item('Print preflight')}
                {item('Book statistics')}
                {item('Keyboard shortcuts', undefined, '?')}
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}
