import { createContext, useEffect, useMemo, useRef, useState } from 'react';

import type { Book } from '../engine/book';
import { checkSettings, geometry, Settings } from '../engine/settings';
import type { Store } from '../usePresets';

import { measuredMinimum, Minimum } from './constraints';
import { Field, labels, MarginField } from './geometry';
import useGuidePreferences, { Preferences } from './preferences';

const fields = Object.keys(labels) as Field[];
interface Editor extends Preferences {
  focused?: MarginField;
  handleGuideFocus: (key?: MarginField) => void;
  live: Settings;
  minimum: Minimum;
  reset: () => void;
  dragging: boolean;
  gutterActive: boolean;
  preview: (s: Settings | null) => void;
  commit: (s: Settings) => void;
  enabled: boolean;
}
export const GuideContext = createContext<Editor | null>(null);

// Only project page measurements onto a validated book. Other changes (fonts,
// paper size, orientation) require the real layout job before they can be drawn.
function project(s: Settings, book?: Book): Settings | undefined {
  if (!book || book.settings === s) return s;
  const base = book.settings;
  if (base.width !== s.width || base.height !== s.height || base.landscape !== s.landscape) {
    return undefined;
  }
  if (base.bleed === s.bleed && fields.every((key) => base[key] === s[key])) return base;
  const live = { ...base, bleed: s.bleed };
  fields.forEach((key) => {
    live[key] = s[key];
  });
  try {
    checkSettings(live);
    geometry(live);
    return live;
  } catch {
    return undefined;
  }
}

interface GuideState {
  editor: Editor;
  book?: Book;
  display: Store;
  rejection: string;
}

export function useGuideEditor(store: Store, result: Book | undefined, error: string): GuideState {
  const [focused, handleGuideFocus] = useState<MarginField>();
  const [draft, setDraft] = useState<{ value: Settings; book?: Book } | null>(null);
  const [rejection, reject] = useState('');
  const transaction = useRef<ReturnType<Store['edit']>>();
  const book = draft?.book ?? result;
  const minimum = useMemo(
    () => (book ? measuredMinimum(book.pages, book.settings) : { width: 30, height: 30 }),
    [book],
  );
  const value = draft?.value ?? store.s;
  const live = useMemo(() => project(value, book), [value, book]);
  const preferences = useGuidePreferences(store, !!draft);
  useEffect(() => {
    const pending = transaction.current;
    if (!pending) return;
    if (store.s !== pending.value || result?.settings === store.s) transaction.current = undefined;
    else if (error) {
      transaction.current = undefined;
      setDraft(null);
      pending.rollback();
      reject(error);
    }
  }, [store.s, error, result]);
  useEffect(() => {
    if (!rejection) return undefined;
    const timer = window.setTimeout(() => reject(''), 6000);
    return () => clearTimeout(timer);
  }, [rejection]);

  const editor: Editor = {
    minimum,
    focused,
    handleGuideFocus,
    ...preferences,
    dragging: !!draft,
    gutterActive: !!draft && store.s.gutter > 0,
    live: live ?? book?.settings ?? value,
    enabled: !!live && !error && preferences.mode !== 'Hidden',
    reset: () => {
      const { top, bottom, inner, outer, gutter } = store.list[store.name];
      editor.commit({ ...store.s, top, bottom, inner, outer, gutter });
    },
    preview: (next) => setDraft(next ? { value: next, book } : null),
    commit: (next) => {
      setDraft(null);
      if (fields.every((key) => store.s[key] === next[key])) return;
      reject('');
      const patch: Partial<Settings> = {};
      fields.forEach((key) => {
        if (next[key] !== store.s[key]) patch[key] = next[key];
      });
      if (store.linked && (patch.top !== undefined || patch.bottom !== undefined)) {
        const v = patch.top ?? patch.bottom;
        patch.top = v;
        patch.bottom = v;
      }
      const change = store.edit(patch);
      transaction.current = {
        value: change.value,
        rollback: transaction.current?.rollback ?? change.rollback,
      };
    },
  };
  return { editor, book, display: draft ? { ...store, s: value } : store, rejection };
}
