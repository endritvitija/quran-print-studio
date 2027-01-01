/* eslint-disable react/no-multi-comp, i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { useState } from 'react';

import { LoaderCircle, WandSparkles } from 'lucide-react';

import type { Page } from '../engine/paginate';
import studio from '../Studio.module.scss';

import css from './AutoFix.module.scss';
import { useManual } from './editor';

const percent = (value: number) => `${+(value * 100).toFixed(1)}%`;

export function AutoFixButton({ target }: { target?: Page }) {
  const e = useManual();
  const page = target ?? e.page;
  if (!page || e.hidden || e.fix.active) return null;
  return (
    <button
      type="button"
      className={target ? css.corner : css.trigger}
      disabled={!e.ready || !!e.proposal}
      title={`Auto-Fix page ${page.n}`}
      onClick={(event) => {
        event.stopPropagation();
        e.pick('Current page', undefined, page);
        e.fix.start(page);
      }}
    >
      <WandSparkles size={15} aria-hidden /> Auto-Fix Page
    </button>
  );
}

function Summary() {
  const e = useManual();
  const { result, error, neighbor, target } = e.fix.active!;
  const [approved, approve] = useState(false);
  if (!result && !error) {
    return (
      <div className={css.loading}>
        <LoaderCircle size={15} /> Analyzing page {target.n}…
      </div>
    );
  }
  const resolved =
    result &&
    [...result.before.issues.keys()].filter((key) => !result.after.issues.has(key)).length;
  return (
    <>
      <strong>
        Auto-Fix · Page {target.n}
        {result?.candidate && ' · Preview'}
      </strong>
      {error && <p role="alert">{error}</p>}
      {result && (
        <>
          <dl>
            <dt>Page utilization</dt>
            <dd>
              {percent(result.before.utilization)} → {percent(result.after.utilization)}
            </dd>
            <dt>Rows</dt>
            <dd>
              {result.before.rows} → {result.after.rows}
            </dd>
            <dt>Issues resolved</dt>
            <dd>{resolved}</dd>
            <dt>Remaining issues</dt>
            <dd>{result.after.issues.size}</dd>
          </dl>
          {result.reason && <p>{result.reason}</p>}
          {result.after.issues.size > 0 && (
            <ul>
              {[...result.after.issues].map(([key, message]) => (
                <li key={key}>{message}</li>
              ))}
            </ul>
          )}
          {result.options
            .filter(
              (n) =>
                result.after.issues.size > 0 && n !== neighbor && e.pages.some((p) => p.n === n),
            )
            .map((n) => (
              <button key={n} type="button" onClick={() => e.fix.start(target, n)}>
                Preview with page {n}
              </button>
            ))}
          {neighbor && (
            <button type="button" onClick={() => e.fix.start(target)}>
              Preview this page only
            </button>
          )}
          {result.neighbor && (
            <label htmlFor="auto-fix-boundary">
              <input
                id="auto-fix-boundary"
                type="checkbox"
                checked={approved}
                onChange={(ev) => approve(ev.target.checked)}
              />
              Allow moving text between pages {target.n} and {result.neighbor}
            </label>
          )}
        </>
      )}
      <button
        type="button"
        className={studio.primary}
        disabled={!result?.candidate || (!!neighbor && !approved)}
        onClick={() => {
          if (result?.candidate && (!neighbor || approved)) {
            e.apply(result.candidate);
            e.fix.dismiss();
          }
        }}
      >
        Apply changes
      </button>
      <div className={css.actions}>
        <button type="button" onClick={() => e.fix.dismiss()}>
          Restore original
        </button>
        <button
          type="button"
          onClick={() => {
            e.fix.dismiss();
            if (!e.enabled) e.toggle();
            else e.pick('Current page');
          }}
        >
          Edit manually
        </button>
      </div>
    </>
  );
}

export default function AutoFixPanel() {
  const e = useManual();
  if (!e.page || e.hidden) return null;
  return (
    <section className={css.panel} aria-label="Page optimization" aria-live="polite">
      {e.fix.active ? <Summary key={e.fix.active.neighbor ?? 0} /> : <AutoFixButton />}
    </section>
  );
}
