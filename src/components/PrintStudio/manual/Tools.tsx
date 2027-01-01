/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
/* eslint-disable react/no-multi-comp */
import {
  Check,
  FilePenLine,
  MoveVertical,
  Lock,
  Unlock,
  ClipboardCheck,
  SlidersHorizontal,
  Sparkles,
  MoreHorizontal,
} from 'lucide-react';

import { lock } from './actions';
import { useManual } from './editor';
import css from './Manual.module.scss';

export function EditButton() {
  const e = useManual();
  return (
    <button
      type="button"
      aria-label={e.enabled ? 'Done editing' : 'Edit page'}
      title={e.enabled ? 'Done editing (E)' : 'Edit page (E)'}
      disabled={!e.enabled && (!e.ready || e.page?.blank)}
      aria-pressed={e.enabled}
      onClick={() => e.toggle()}
      className={css.edit}
    >
      {e.enabled ? <Check size={15} /> : <FilePenLine size={15} />}
      <span>{e.enabled ? 'Done editing' : 'Edit page'}</span>
    </button>
  );
}
export function EditTools() {
  const e = useManual();
  if (!e.enabled || !e.page) return null;
  const { page, patch, group } = e;
  const section = (name: string) => {
    e.pick('Current page');
    e.show(name);
  };
  return (
    <div className={css.tools}>
      <button type="button" onClick={() => section('Spacing')}>
        <strong>Page {page.n}</strong>
      </button>
      {Object.entries({
        Spacing: SlidersHorizontal,
        Move: MoveVertical,
        Optimize: Sparkles,
        Review: ClipboardCheck,
        More: MoreHorizontal,
      }).map(([name, Icon]) => (
        <button
          type="button"
          key={name}
          title={name === 'Optimize' ? 'Optimize this page' : name}
          aria-label={name === 'Optimize' ? 'Optimize this page' : name}
          aria-pressed={e.mode === 'Current page' && group === name}
          onClick={() => section(name)}
        >
          <Icon size={14} />
          <span>{name}</span>
        </button>
      ))}
      <button
        type="button"
        title={patch?.lock ? 'Unlock page' : 'Lock page'}
        aria-label={patch?.lock ? 'Unlock page' : 'Lock page'}
        aria-pressed={!!patch?.lock}
        onClick={() => e.run((m) => lock(m, page, e.s, patch?.lock ? undefined : 'Full'))}
      >
        {patch?.lock ? <Lock size={14} /> : <Unlock size={14} />}
      </button>
    </div>
  );
}
