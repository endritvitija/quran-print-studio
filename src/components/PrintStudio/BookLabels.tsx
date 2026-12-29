/* eslint-disable i18next/no-literal-string -- English print controls. */
import { useState } from 'react';

import { maxNameLength } from './engine/settings';
import { names, title } from './engine/source';
import css from './Studio.module.scss';
import type { Store } from './usePresets';

interface Props {
  store: Store;
}

export default function BookLabels({ store }: Props): JSX.Element {
  const { s, edit } = store;
  const [chapter, setChapter] = useState(1);
  const [xhuz, setXhuz] = useState(1);
  const nameField = (
    key: 'surahNames' | 'xhuzNames',
    id: number,
    label: string,
    original: string,
  ) => (
    <label htmlFor={key} className={css.wide}>
      {label}
      <input
        id={key}
        type="text"
        maxLength={maxNameLength}
        placeholder={original}
        value={s[key][id] ?? ''}
        onChange={(event) => {
          const next = { ...s[key] };
          if (event.target.value) next[id] = event.target.value;
          else delete next[id];
          edit({ [key]: next });
        }}
      />
    </label>
  );
  return (
    <>
      <p>Names apply throughout the book. Clear a name to restore the original.</p>
      <label htmlFor="print-chapter" className={css.wide}>
        Surah
        <select
          id="print-chapter"
          value={chapter}
          onChange={(event) => setChapter(+event.target.value)}
        >
          {names.map((name, i) => (
            <option key={name.slug} value={i + 1}>
              {i + 1} · {name.transliteratedName}
            </option>
          ))}
        </select>
      </label>
      {nameField('surahNames', chapter, 'Surah name', title(chapter))}
      <label htmlFor="print-xhuz" className={css.wide}>
        Xhuz
        <select id="print-xhuz" value={xhuz} onChange={(event) => setXhuz(+event.target.value)}>
          {Array.from({ length: 30 }, (unused, i) => (
            <option key={i + 1} value={i + 1}>
              Xhuz {i + 1}
            </option>
          ))}
        </select>
      </label>
      {nameField('xhuzNames', xhuz, 'Xhuz name', `Xhuzi ${xhuz}`)}
    </>
  );
}
