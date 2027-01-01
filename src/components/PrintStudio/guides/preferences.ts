import { useEffect, useState } from 'react';

import type { Store } from '../usePresets';

export const visibility = ['Auto', 'Always visible', 'Hidden'] as const;
type Mode = (typeof visibility)[number];
export interface Options {
  snapping: boolean;
  measurements: boolean;
  locked: boolean;
}
interface Values extends Options {
  mode: Mode;
}
export interface Preferences extends Values {
  change: (values: Partial<Values>) => void;
}
const key = 'print-studio-guide-options';
const defaults: Values = { mode: 'Auto', snapping: true, measurements: true, locked: false };

function read(): Values {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      mode: visibility.includes(saved.mode) ? saved.mode : defaults.mode,
      snapping: saved.snapping !== false,
      measurements: saved.measurements !== false,
      locked: saved.locked === true,
    };
  } catch {
    return defaults;
  }
}

export default function useGuidePreferences(store: Store, dragging: boolean): Preferences {
  const [options, set] = useState(read);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(options));
    } catch {
      /* Storage is optional. */
    }
  }, [options]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.defaultPrevented || dragging || e.altKey || document.querySelector('dialog[open]')) {
        return;
      }
      if ((e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable]')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
      } else if (
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        e.key === 'g' &&
        (e.target as Element).closest('main')
      ) {
        e.preventDefault();
        set((old) => ({
          ...old,
          mode: visibility[(visibility.indexOf(old.mode) + 1) % visibility.length],
        }));
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [store, dragging]);
  return { ...options, change: (patch) => set((old) => ({ ...old, ...patch })) };
}
