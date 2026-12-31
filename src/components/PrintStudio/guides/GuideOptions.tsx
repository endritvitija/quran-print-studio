/* eslint-disable i18next/no-literal-string -- English print controls. */
import { useContext } from 'react';

import css from '../Studio.module.scss';

import { GuideContext } from './editor';
import { Options, visibility } from './preferences';

export default function GuideOptions(): JSX.Element {
  const editor = useContext(GuideContext)!;
  const { change, mode, reset, locked, enabled } = editor;
  const option = (key: keyof Options, label: string) => (
    <label className={css.check} htmlFor={`guide-${key}`}>
      <input
        id={`guide-${key}`}
        type="checkbox"
        checked={editor[key]}
        onChange={() => change({ [key]: !editor[key] })}
      />
      {label}
    </label>
  );
  return (
    <>
      <label htmlFor="guide-visibility">
        Page guides
        <select
          id="guide-visibility"
          value={mode}
          onChange={(e) => change({ mode: e.target.value as typeof mode })}
        >
          {visibility.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      {option('snapping', 'Snap to 0.5 mm')}
      {option('measurements', 'Show dimensions')}
      {option('locked', 'Lock guides')}
      <button type="button" disabled={!enabled || locked} onClick={reset}>
        Reset margins
      </button>
    </>
  );
}
