/* eslint-disable no-param-reassign, no-nested-ternary -- Scoped commands modify a transaction draft. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
/* eslint-disable react/no-multi-comp, max-lines, no-alert */
import { useState, useMemo } from 'react';

import { Lock, MessageSquare, ArrowLeft } from 'lucide-react';

import { geometry } from '../engine/settings';

import {
  review,
  move,
  optimized,
  lock,
  removePage,
  touch,
  pullOptions,
  pushOptions,
} from './actions';
import { status } from './apply';
import capacity from './capacity';
import { useManual } from './editor';
import { Field, Fields, values } from './Fields';
import css from './Manual.module.scss';
import { content, empty, end, groups, Key, Lock as LockMode, mm, start, styleFor } from './model';
import { WordFields, RowFields, AyahFields } from './Selection';

function Range() {
  const e = useManual();
  return (
    <div className={css.fields}>
      <Field name="First page" value={e.from} change={e.setFrom} />
      <Field name="Last page" value={e.to} change={e.setTo} />
    </div>
  );
}
function Notes() {
  const e = useManual();
  const { m, word, mode, pages, page } = e;
  const [text, set] = useState('');
  const [unresolved, filter] = useState(true);
  const [editing, edit] = useState('');
  return (
    <details open={e.group === 'Review'}>
      <summary>
        <MessageSquare size={13} /> Notes · {m.notes.filter((n) => !n.resolved).length} open
      </summary>
      <textarea
        aria-label="Editorial note"
        placeholder="Private editorial note"
        rows={3}
        value={text}
        onChange={(ev) => set(ev.target.value)}
      />
      <button
        type="button"
        disabled={!text.trim()}
        onClick={() => {
          const w =
            mode === 'Selected row'
              ? e.row.cells[0].word
              : mode.startsWith('Selected')
              ? word
              : start(page);
          e.run((next) => {
            if (editing) {
              next.notes = next.notes.map((n) => (n.id === editing ? { ...n, text } : n));
            } else {
              next.notes.push({
                id: crypto.randomUUID(),
                kind: mode,
                anchor: w.id,
                index: w.index,
                text,
                resolved: false,
              });
            }
          });
          set('');
          edit('');
        }}
      >
        {editing ? 'Save note' : 'Add note'}
      </button>
      <label htmlFor="manual-unresolved">
        <input
          id="manual-unresolved"
          type="checkbox"
          checked={unresolved}
          onChange={() => filter(!unresolved)}
        />{' '}
        Unresolved only
      </label>
      {m.notes
        .filter((n) => !unresolved || !n.resolved)
        .map((n) => (
          <div className={css.note} key={n.id}>
            <button
              type="button"
              onClick={() => {
                const p = pages.find((v) => start(v)?.index <= n.index && end(v)!.index >= n.index);
                if (p) {
                  e.pick(
                    n.kind as typeof mode,
                    content(p).find((v) => v.id === n.anchor),
                    p,
                  );
                } else e.warn(`Expand the preview to include ${n.anchor}.`);
              }}
            >
              {n.kind} · {n.anchor}
            </button>
            <p>{n.text}</p>
            <button
              type="button"
              onClick={() => {
                edit(n.id);
                set(n.text);
              }}
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() =>
                e.run((next) => {
                  next.notes = next.notes.map((v) =>
                    v === n ? { ...v, resolved: !n.resolved } : v,
                  );
                })
              }
            >
              {n.resolved ? 'Reopen' : 'Resolve'}
            </button>
            <button
              type="button"
              onClick={() =>
                e.run((next) => {
                  next.notes = next.notes.filter((v) => v !== n);
                })
              }
            >
              Delete
            </button>
          </div>
        ))}
    </details>
  );
}
function Review() {
  const e = useManual();
  const { page, s, pages } = e;
  const all = pages.filter((p) => !p.blank);
  const scores = all.map((p) => status(p, s));
  return (
    <>
      <p>
        {scores.filter((v) => ['Reviewed', 'Approved'].includes(v)).length} / {all.length} reviewed
        · {scores.filter((v) => v === 'Approved').length} approved ·{' '}
        {scores.filter((v) => v === 'Needs review').length} need review
      </p>
      <div className={css.actions}>
        {(['Reviewed', 'Approved', 'Needs review', 'Unreviewed'] as const).map((k) => (
          <button type="button" key={k} onClick={() => e.run((next) => review(next, page, s, k))}>
            {k === 'Approved' ? 'Approve page' : `Mark as ${k.toLowerCase()}`}
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            e.run((next) => {
              review(next, page, s, 'Approved');
              lock(next, page, s, 'Full');
            })
          }
        >
          Approve and lock
        </button>
      </div>
      <details open>
        <summary>Page protection</summary>
        <div className={css.actions}>
          {(['Content', 'Layout', 'Full'] as LockMode[]).map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={e.patch?.lock === k}
              onClick={() => e.run((next) => lock(next, page, s, k))}
            >
              {k === 'Full' ? 'Fully lock page' : `Lock ${k.toLowerCase()}`}
            </button>
          ))}
          <button type="button" onClick={() => e.run((next) => lock(next, page, s))}>
            Unlock page
          </button>
        </div>
        <Range />
        <button
          type="button"
          onClick={() =>
            e.run((next) =>
              all
                .filter((p) => p.n >= e.from && p.n <= e.to)
                .forEach((p) => lock(next, p, s, 'Full')),
            )
          }
        >
          Lock selected pages
        </button>
        <button
          type="button"
          onClick={() =>
            e.run((next) =>
              all
                .filter((p) => status(p, s) === 'Approved')
                .forEach((p) => lock(next, p, s, 'Full')),
            )
          }
        >
          Lock all approved pages
        </button>
      </details>
      <details open>
        <summary>Next page</summary>
        {(['Unreviewed', 'Edited', 'Warnings', 'Needs review'] as const).map((k) => (
          <button type="button" key={k} onClick={() => e.navigate(k)}>
            {k}
          </button>
        ))}
      </details>
    </>
  );
}
function More() {
  const e = useManual();
  const [chosen, set] = useState(Object.keys(groups));
  const [target, select] = useState('Current page');
  const { page, s, clip, copy, m } = e;
  const targets = e.pages.filter(
    (p) =>
      !p.blank &&
      (target === 'Current page'
        ? p === page
        : target === 'Selected page range'
        ? p.n >= e.from && p.n <= e.to
        : target === 'Current Surah'
        ? start(p).c === e.word.c
        : p.dedicated === page.dedicated && p.rows.length === page.rows.length),
  );
  return (
    <>
      <details open>
        <summary>Copy page settings</summary>
        {Object.keys(groups).map((k) => (
          <label key={k} htmlFor={`paste-${k}`}>
            <input
              id={`paste-${k}`}
              type="checkbox"
              checked={chosen.includes(k)}
              onChange={() =>
                set(chosen.includes(k) ? chosen.filter((v) => v !== k) : chosen.concat(k))
              }
            />{' '}
            {k}
          </label>
        ))}
        <button
          type="button"
          disabled={!chosen.length}
          onClick={() => {
            const vals = values(page, s, { ...m.chapters[start(page).c], ...e.patch?.style });
            const keys = chosen.flatMap((k) => groups[k as keyof typeof groups] as readonly Key[]);
            copy(Object.fromEntries(keys.map((k) => [k, vals[k]])));
          }}
        >
          Copy settings
        </button>
      </details>
      {clip && (
        <>
          <Field
            name="Apply to"
            value={target}
            choices={['Current page', 'Selected page range', 'Current Surah', 'Similar pages']}
            change={select}
          />
          {target === 'Selected page range' && <Range />}
          <p>
            {targets.length} generated pages · {Object.keys(clip).length} properties
          </p>
          <button
            type="button"
            disabled={!targets.length}
            onClick={() =>
              e.run(
                (next) => targets.forEach((p) => Object.assign(touch(next, p).style, clip)),
                true,
              )
            }
          >
            Paste settings
          </button>
        </>
      )}
      <details open>
        <summary>Restore</summary>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                'Reset all manual adjustments, including locks and breaks? Keep editorial notes and review records.',
              )
            ) {
              e.run((next) => Object.assign(next, empty(), { notes: m.notes, reviews: m.reviews }));
            }
          }}
        >
          Reset all manual overrides
        </button>
      </details>
    </>
  );
}
function Move() {
  const e = useManual();
  const [pull, pick] = useState('One word');
  const [push, set] = useState('One word');
  const fit = useMemo(() => capacity(e.book, e.page, pull), [e.book, e.page, pull]);
  return (
    <>
      <Field
        name="Pull content"
        value={pull}
        choices={pullOptions}
        change={(v) => {
          pick(v);
          e.stage(undefined);
        }}
      />
      <div className={css.summary}>
        <strong>Measured fit</strong>
        <p>
          {fit.free} mm available · {fit.gain} mm recoverable at 1 pt row spacing
        </p>
        <p>{fit.words} additional words fit in the measured trial.</p>
        {fit.proposed ? (
          <>
            <p>{fit.needed} mm required · 0 mm missing</p>
            <button type="button" onClick={() => e.stage(fit.proposed)}>
              Preview pull
            </button>
          </>
        ) : (
          <p>{fit.problem}</p>
        )}
      </div>
      <div className={css.actions}>
        {[1, -1].map((dir) => (
          <button
            type="button"
            key={dir}
            onClick={() => e.run((next) => move(next, e.book, e.page, dir, true, pull))}
          >
            Pull from {dir > 0 ? 'next' : 'previous'} page
          </button>
        ))}
      </div>
      <Field name="Push content" value={push} choices={pushOptions.slice(0, 3)} change={set} />
      <div className={css.actions}>
        {[1, -1].map((dir) => (
          <button
            type="button"
            key={dir}
            onClick={() => e.run((next) => move(next, e.book, e.page, dir, false, push))}
          >
            Push to {dir > 0 ? 'next' : 'previous'} page
          </button>
        ))}
      </div>
      <p>
        Moving content changes only this page and its neighbor. Select a word to move a contiguous
        range.
      </p>
    </>
  );
}
function Optimize() {
  const e = useManual();
  const [goal, set] = useState(end(e.page)?.end ? 'Fit One row' : 'Fit Remaining Ayah');
  const v = e.proposal?.pages[e.page.n - 1];
  return (
    <>
      <Field
        name="Optimize this page"
        choices={[
          'Fit Remaining Ayah',
          'Fit One row',
          'Fit Remaining Surah',
          'Reduce excessive whitespace',
          'Balance row spacing',
          'Improve word distribution',
          'Prevent orphan rows',
          'Restore preferred spacing',
        ]}
        value={goal}
        change={(k) => {
          set(k);
          e.stage(undefined);
        }}
      />
      <button
        type="button"
        onClick={() => {
          try {
            e.stage(optimized(e.book, e.page, goal));
            e.warn('');
          } catch (err) {
            e.warn((err as Error).message);
          }
        }}
      >
        Preview adjustment
      </button>
      {v && (
        <p>
          {v.rows.length} rows · {content(v).length - content(e.page).length} additional words ·{' '}
          {end(v)?.end ? 'Ends at Ayah boundary' : 'Ayah continues'}
        </p>
      )}
    </>
  );
}
export default function ManualPanel() {
  const e = useManual();
  const { page, s, mode, word, patch, group, proposal } = e;
  if (!page || page.blank) return <p>Select a page with text.</p>;
  const local = styleFor(page, s);
  const { height } = geometry(local);
  const kind = mode === 'Current page';
  const candidate = proposal?.pages[page.n - 1];
  const w = start(page);
  const tail = end(page)!;
  return (
    <div className={css.panel}>
      <div className={css.sticky}>
        <div className={css.heading}>
          <button type="button" onClick={() => e.pick('Current page')}>
            {!kind && <ArrowLeft size={14} />}Editing page {page.n}
          </button>
          <span>
            {patch?.lock && (
              <>
                <Lock size={12} />
                {patch.lock} ·{' '}
              </>
            )}{' '}
            {status(page, s)}
          </span>
        </div>
        <select
          aria-label="Editing scope"
          value={mode}
          onChange={(ev) => e.pick(ev.target.value as typeof mode, word)}
        >
          {[
            'Current page',
            'Entire book',
            'Current Surah',
            'Selected page range',
            'Selected row',
            'Selected Ayah',
            'Selected word',
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        {e.message && (
          <div className={css.warning} role="alert">
            {e.message}
            {e.message.includes('needs') && (
              <button
                type="button"
                onClick={() => {
                  e.pick('Current page');
                  e.show('Optimize');
                }}
              >
                Optimize this page
              </button>
            )}
            <button type="button" onClick={() => e.warn('')}>
              Dismiss
            </button>
          </div>
        )}
        {candidate && !e.cancel.current && (
          <div className={css.summary}>
            <strong>Proposed layout</strong>
            <p>
              {mm(page.used)} → {mm(candidate.used)} mm used
            </p>
            {(['space', 'minGap', 'gap', 'surahSpace', 'wrap'] as const)
              .filter((k) => local[k] !== candidate.local?.[k] && candidate.local)
              .map((k) => (
                <div key={k}>
                  {
                    {
                      space: 'Row gap',
                      minGap: 'Word gap',
                      gap: 'Translation gap',
                      surahSpace: 'Surah gap',
                      wrap: 'Translation width',
                    }[k]
                  }{' '}
                  · {mm(local[k])} → {mm(candidate.local![k])} mm
                </div>
              ))}
            <button type="button" onClick={() => e.apply(proposal)}>
              Apply
            </button>
            <button type="button" onClick={() => e.stage(undefined)}>
              Cancel
            </button>
          </div>
        )}
      </div>
      <div className={css.body} key={mode + group + page.n}>
        {mode === 'Selected page range' && <Range />}
        {kind ? (
          <>
            <div className={css.info}>
              <strong>
                {w.c}:{w.v} – {tail.c}:{tail.v}
              </strong>
              <span>
                {page.rows.length} rows · {content(page).length} words
              </span>
              <meter max={height} value={page.used} />
              <span>{Math.round((100 * page.used) / height)}% filled</span>
              <span>{mm(height - page.used)} mm free</span>
            </div>
            {e.issues
              .filter((v) => v.n === page.n)
              .map((v) => (
                <p key={v.id + v.message}>{v.message}</p>
              ))}
            {patch?.pageBreak && (
              <>
                <button
                  type="button"
                  onClick={() => e.run((next) => removePage(next, e.book, page))}
                >
                  Remove page break
                </button>
                <button
                  type="button"
                  onClick={() =>
                    e.run((next) => {
                      touch(next, page).pageBreak =
                        patch.pageBreak === 'Locked' ? 'Fixed' : 'Locked';
                    })
                  }
                >
                  {patch.pageBreak === 'Locked' ? 'Unlock' : 'Lock'} break
                </button>
              </>
            )}
            {group === 'Review' && <Review />}
            {group === 'Move' && <Move />}
            {group === 'More' && <More />}
            {group === 'Optimize' && <Optimize />}
            {group === 'Spacing' && (
              <>
                <Field
                  name="Reflow"
                  value={e.flow}
                  choices={[
                    'Current page only',
                    'Current and next page',
                    'Current and previous page',
                    'Local reflow',
                  ]}
                  change={e.setFlow}
                />
                {e.flow === 'Local reflow' && (
                  <Field
                    name="Maximum pages"
                    value={e.span}
                    change={(n) => e.setSpan(Math.max(2, Math.min(12, Math.floor(n))))}
                  />
                )}
                <Fields />
              </>
            )}
          </>
        ) : mode.startsWith('Selected') && mode !== 'Selected page range' ? (
          <>
            <div className={css.reference}>
              <strong>{word.id}</strong>
              <span lang="ar" dir="rtl">
                {word.ar}
              </span>
              <p>{word.sq}</p>
            </div>
            {mode === 'Selected word' && <WordFields />}
            {mode === 'Selected row' && <RowFields />}
            {mode === 'Selected Ayah' && <AyahFields />}
          </>
        ) : (
          <Fields />
        )}
        <Notes />
      </div>
    </div>
  );
}
