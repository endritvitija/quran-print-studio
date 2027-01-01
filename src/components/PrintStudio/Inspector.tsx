/* eslint-disable @typescript-eslint/naming-convention -- Display labels are lookup keys. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useContext } from 'react';

import { AlertTriangle, CheckCircle2, FileText, ArrowLeft } from 'lucide-react';

import { surahCaption } from './engine/labels';
import type { Page } from './engine/paginate';
import { geometry, pt, units } from './engine/settings';
import type { Issue } from './engine/validate';
import { GuideContext } from './guides/editor';
import SettingsPanel from './SettingsPanel';
import css from './Studio.module.scss';
import type { Store } from './usePresets';
import { useWorkspace } from './workspace';

interface Props {
  store: Store;
  unit: keyof typeof units;
  setUnit: (u: keyof typeof units) => void;
  page?: Page;
  issues: Issue[];
  open: (m: string) => void;
  valid: boolean;
}
const groups: Record<string, string[]> = {
  'Arabic word': ['Arabic typography', 'Colors', 'Traditional style'],
  'Albanian translation': ['Albanian typography', 'Traditional style'],
  'Surah title': ['Surah appearance', 'Book elements'],
  Bismillah: ['Bismillah'],
  Header: ['Header', 'Book elements'],
  Footer: ['Footer', 'Book elements'],
  Border: ['Border', 'Traditional style'],
  'Ayah marker': ['Book elements', 'Traditional style'],
};
export default function Inspector({ store, unit, setUnit, page, issues, open, valid }: Props) {
  const { selection, pick } = useWorkspace();
  const { s } = store;
  const { handleGuideFocus } = useContext(GuideContext)!;
  const { live } = useContext(GuideContext)!;
  const box = geometry(page?.local ?? live);
  const format = (v: number) => +(v / units[unit]).toFixed(2);
  const area = `${format(box.width)} × ${format(box.height)} ${unit}`;
  const common = { store, unit, setUnit, onGuideFocus: handleGuideFocus };
  const local = issues.filter((i) => i.n === page?.n);
  let check = 'Review preflight';
  if (valid) check = local.length ? `${local.length} warnings` : 'No page warnings';
  if (selection) {
    const { kind, word } = selection;
    return (
      <div className={css.inspector} key={kind}>
        <div className={css.context}>
          <button type="button" onClick={() => pick()}>
            <ArrowLeft size={14} />
            Page {selection.page}
          </button>
          {word && (
            <>
              <strong>
                {surahCaption(s, word.c)} · {word.c}:{word.v}
              </strong>
              {['Arabic word', 'Albanian translation'].includes(kind) && (
                <div className={css.sample}>
                  <span lang="ar" dir="rtl">
                    {word.ar}
                  </span>
                  {word.sq} · Word {word.p}
                </div>
              )}
            </>
          )}
          <small>Applies to the entire book</small>
        </div>
        <SettingsPanel panel="book" prefix="inspect" {...common} expanded sections={groups[kind]} />
        {word && <SettingsPanel panel="page" prefix="detail" {...common} sections={['Spacing']} />}
      </div>
    );
  }
  return (
    <div className={css.inspector}>
      <div className={css.context}>
        <div className={css.pageTitle}>
          <FileText size={15} />
          <strong>Page {page?.n || '–'}</strong>
          <small>{s.format}</small>
        </div>
        <div className={css.dimensions}>
          <span>Paper</span>
          <b>
            {format(box.w - 2 * box.bleed)} × {format(box.h - 2 * box.bleed)} {unit}
          </b>
          <span>Content</span>
          <b>{area}</b>
          <span>Effective inner</span>
          <b>
            {format(pt((page?.local ?? s).inner + (page?.local ?? s).gutter))} {unit}
          </b>
        </div>
      </div>
      <SettingsPanel panel="page" {...common} />
      {page && (
        <div className={css.details}>
          <strong>Page statistics</strong>
          <div className={css.meter}>
            <div style={{ width: `${Math.min(100, (100 * page.used) / box.height)}%` }} />
          </div>
          <div className={css.row}>
            <span>{Math.round((100 * page.used) / box.height)}% filled</span>
            <span>
              {page.rows.length} rows · {page.rows.reduce((n, r) => n + r.cells.length, 0)} words
            </span>
          </div>
        </div>
      )}
      <button type="button" className={css.checkPage} onClick={() => open('Print preflight')}>
        {valid && !local.length ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}
        {check}
      </button>
      {local.slice(0, 3).map((i) => (
        <p key={i.id + i.message}>{i.message}</p>
      ))}
    </div>
  );
}
