/* eslint-disable react/no-multi-comp -- Local keyboard and ruler helpers. */
/* eslint-disable @typescript-eslint/naming-convention -- Display labels are lookup keys. */
/* eslint-disable max-lines -- Display shortcuts, actions and results share the palette. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useEffect, useState, useRef } from 'react';

import { Search } from 'lucide-react';

import type { Issue } from './engine/validate';
import { search, normalize, Target } from './navigation';
import usePreference from './preferences';
import css from './Studio.module.scss';
import type { Store } from './usePresets';
import { View, editable } from './workspace';

const shortcuts: Record<string, string> = {
  'Command palette': 'Ctrl / ⌘ K',
  'Save project': 'Ctrl / ⌘ S',
  Undo: 'Ctrl / ⌘ Z',
  Redo: 'Ctrl / ⌘ Shift Z',
  'Export PDF': 'Ctrl / ⌘ E',
  'Search Quran': 'Ctrl / ⌘ F',
  'Turn pages': '← / →',
  'Show guides': 'G',
  Rulers: 'R',
  'Fit page': 'Shift 1',
  'Fit width': 'Shift 2',
  Pan: 'Space + drag',
  Cancel: 'Escape',
  'Keyboard shortcuts': '?',
};
export function Shortcuts() {
  return (
    <div className={css.info}>
      {Object.entries(shortcuts).map(([label, keys]) => (
        <div key={label} className={css.row}>
          {label}
          <kbd>{keys}</kbd>
        </div>
      ))}
      <p>Single keys work while the document workspace has focus.</p>
    </div>
  );
}
export type Actions = Record<string, () => void>;
export function useKeys(
  actions: Actions,
  disabled: boolean,
  { selection, pick, focus, toggleFocus }: View,
) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (disabled || e.altKey || e.defaultPrevented || document.querySelector('dialog[open]')) {
        return;
      }
      if (e.key === 'Escape') {
        if (selection) pick();
        else if (focus) toggleFocus();
        return;
      }
      if (editable(e)) return;
      let label: string | undefined;
      if (e.metaKey || e.ctrlKey) {
        label = (
          { k: 'Command palette', e: 'Export PDF', s: 'Save project', f: 'Search Quran' } as Record<
            string,
            string
          >
        )[e.key.toLowerCase()];
      } else if ((e.target as Element)?.closest?.('main')) {
        if (e.key === 'r') label = 'Rulers';
        if (e.key === '?') label = 'Keyboard shortcuts';
        if (e.shiftKey && e.code === 'Digit1') label = 'Fit page';
        if (e.shiftKey && e.code === 'Digit2') label = 'Fit width';
      }
      if (label && actions[label]) {
        e.preventDefault();
        actions[label]();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [actions, disabled, selection, pick, focus, toggleFocus]);
}
interface Command {
  group: string;
  label: string;
  run: () => void;
  hint?: string;
}
const matches = (text: string, q: string) => {
  const label = normalize(text);
  let i = 0;
  return Array.from(normalize(q)).every((ch) => {
    const at = label.indexOf(ch, i);
    i = at + 1;
    return at !== -1;
  });
};
interface Props {
  store: Store;
  actions: Actions;
  issues: Issue[];
  jump: (v: Target) => void;
  reveal: (name: string, id?: string) => void;
  close: () => void;
}
export default function Commands({ store, actions, issues, jump, reveal, close }: Props) {
  const [q, query] = useState('');
  const [recent, save] = usePreference<string[]>('commands', []);
  const [index, set] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const results: Command[] = [];
  const add = (group: string, label: string, run: () => void, hint = '') => {
    if (matches(`${label} ${hint}`, q)) results.push({ group, label, run, hint });
  };
  search(q, store.s).forEach((r) =>
    results.push({ group: 'Quran', label: r.label, run: () => jump(r.target) }),
  );
  Object.entries(actions).forEach(([label, run]) => add('Actions', label, run, shortcuts[label]));
  document.querySelectorAll<HTMLElement>('#book-settings [data-section]').forEach((el) => {
    const section = el.dataset.section!;
    add('Settings', section, () => reveal(section));
    el.querySelectorAll('input[id],select[id]').forEach((control) => {
      const label =
        control.getAttribute('aria-label') ||
        control.closest('label')?.firstChild?.textContent?.trim();
      if (label) add('Settings', label, () => reveal(section, control.id), section);
    });
  });
  add('Settings', 'Arabic font', () => reveal('Arabic typography', 'design-arabic'));
  add('Settings', 'Translation size', () => reveal('Albanian typography', 'design-translation'));
  Object.keys(store.list).forEach((key) => add('Presets', key, () => store.select(key)));
  issues.forEach((i) => add('Warnings', `Page ${i.n} · ${i.message}`, () => jump({ page: i.n })));
  const rows = q
    ? results
    : [
        ...recent.flatMap((label) =>
          results
            .filter((r) => r.label === label)
            .slice(0, 1)
            .map((r) => ({ ...r, group: 'Recent' })),
        ),
        ...results,
      ];
  const run = (row: Command) => {
    save([row.label, ...recent.filter((k) => k !== row.label)].slice(0, 5));
    close();
    row.run();
  };
  useEffect(() => {
    input.current?.focus();
  }, []);
  useEffect(() => {
    list.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }, [index, q]);
  return (
    <div className={css.palette}>
      <div className={css.find}>
        <Search size={16} />
        <input
          ref={input}
          type="search"
          role="combobox"
          aria-controls="studio-results"
          aria-expanded
          aria-activedescendant={rows.length ? `command-${index}` : undefined}
          aria-label="Search commands"
          placeholder="Find a setting, surah, ayah or action…"
          value={q}
          onChange={(e) => {
            query(e.target.value);
            set(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              close();
            }
            if (!rows.length) return;
            if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
              e.preventDefault();
              set((index + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length);
            }
            if (e.key === 'Enter' && rows[index]) run(rows[index]);
          }}
        />
      </div>
      <div ref={list} role="listbox" id="studio-results">
        {!rows.length && <p>No results. Try “margins” or “2:255”.</p>}
        {rows.map((r, i) => (
          <div key={r.group + r.label + r.hint}>
            {r.group !== rows[i - 1]?.group && <small>{r.group}</small>}
            <button
              type="button"
              id={`command-${i}`}
              role="option"
              aria-selected={i === index}
              onClick={() => run(r)}
            >
              {r.label}
              {r.hint && <kbd>{r.hint}</kbd>}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
