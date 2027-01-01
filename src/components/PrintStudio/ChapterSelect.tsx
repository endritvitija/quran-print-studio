/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */

import { useState, useRef } from 'react';

import { Search, X } from 'lucide-react';

import { arabicSurahName } from './engine/labels';
import { names } from './engine/source';
import { normalize } from './navigation';
import css from './Studio.module.scss';

interface Props {
  id: string;
  label: string;
  value: number;
  change: (n: number) => void;
}
export default function ChapterSelect({ id, label, value, change }: Props) {
  const [filter, set] = useState('');
  const [expanded, open] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const needle = normalize(filter);
  const matches = names
    .map((ch, i) => ({ n: i + 1, ch }))
    .filter(
      ({ ch, n }) =>
        !needle ||
        String(n) === needle ||
        [ch.transliteratedName, ch.translatedName, arabicSurahName(n)].some((name) =>
          normalize(name).includes(needle),
        ),
    );
  const select = (n: number) => {
    change(n);
    set('');
    open(false);
  };
  const SearchIcon = expanded ? X : Search;
  return (
    <div className={css.wide}>
      <label htmlFor={id}>{label}</label>
      <div className={css.chapter}>
        <select id={id} value={value} onChange={(e) => select(+e.target.value)}>
          {!matches.some((item) => item.n === value) && (
            <option value={value} hidden>
              {value} · {names[value - 1]?.transliteratedName}
            </option>
          )}
          {matches.map(({ n, ch }) => (
            <option key={ch.slug} value={n}>
              {n} · {ch.transliteratedName}
            </option>
          ))}
        </select>
        <button
          type="button"
          title={`Filter ${label}`}
          aria-label={`Find chapter for ${id}`}
          aria-expanded={expanded}
          onClick={() => {
            set('');
            open(!expanded);
            requestAnimationFrame(() => input.current?.focus());
          }}
        >
          <SearchIcon size={14} />
        </button>
      </div>
      {expanded && (
        <>
          <input
            type="search"
            ref={input}
            aria-label={`Find ${label}`}
            value={filter}
            onChange={(e) => set(e.target.value)}
            placeholder="Name or number"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (matches[0]) select(matches[0].n);
              }
              if (e.key === 'Escape') {
                e.preventDefault();
                set('');
                open(false);
              }
            }}
          />
          <small>
            {matches.length} matches · {matches[0]?.ch.transliteratedName}
          </small>
        </>
      )}
    </div>
  );
}
