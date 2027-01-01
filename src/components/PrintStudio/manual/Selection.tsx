/* eslint-disable no-param-reassign, react/no-array-index-key -- Immutable translation offsets and isolated drafts. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
/* eslint-disable react/no-multi-comp, max-lines */
import { first } from '../engine/paginate';
import { geometry, pt } from '../engine/settings';

import { insertPage, lineBreak, move, rowChange, shiftWord, touch, verseMove } from './actions';
import { spaceOf } from './compose';
import { useManual } from './editor';
import { Field } from './Fields';
import css from './Manual.module.scss';
import { ayah, content, mm, RowStyle, styleFor, WordStyle } from './model';

export function Breaks() {
  const e = useManual();
  const { page, m, word, mode } = e;
  const a = mode === 'Selected Ayah' ? ayah(word) : word.index;
  const b =
    mode === 'Selected Ayah'
      ? content(page).find((w) => ayah(w) === a && w.end)?.index
      : word.index;
  return (
    <details open>
      <summary>Breaks</summary>
      <div className={css.actions}>
        {[a, b === undefined ? undefined : b + 1].map((i, k) => {
          if (i === undefined) return null;
          const pos = k ? 'after' : 'before';
          const rule = m.breaks[i];
          return (
            <div key={i}>
              {rule ? (
                <>
                  <button type="button" onClick={() => e.run((next) => lineBreak(next, page, i))}>
                    Remove line break {pos}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      e.run((next) =>
                        lineBreak(next, page, i, rule === 'Locked' ? 'Fixed' : 'Locked'),
                      )
                    }
                  >
                    {rule === 'Locked' ? 'Unlock' : 'Lock'} line break
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => e.run((next) => lineBreak(next, page, i, 'Fixed'))}
                >
                  Line break {pos}
                </button>
              )}
              <button type="button" onClick={() => e.run((next) => insertPage(next, page, i))}>
                Page break {pos}
              </button>
            </div>
          );
        })}
      </div>
    </details>
  );
}
export function WordFields() {
  const e = useManual();
  const { word, page, m } = e;
  const v = m.words[word.index] ?? {};
  const update = (patch?: WordStyle) =>
    e.run((next) => {
      touch(next, page);
      if (patch) next.words[word.index] = { ...v, ...patch };
      else delete next.words[word.index];
    });
  const parts = word.sq.split(' ');
  const options = ['Automatic', 'Single line', 'Two lines', 'Three lines'];
  return (
    <>
      <details open>
        <summary>Placement</summary>
        <div className={css.actions}>
          <button type="button" onClick={() => e.run((next) => shiftWord(next, page, word, -1))}>
            Move to previous row
          </button>
          <button type="button" onClick={() => e.run((next) => shiftWord(next, page, word, 1))}>
            Move to next row
          </button>
          <button
            type="button"
            onClick={() =>
              e.run((next) => move(next, e.book, page, -1, false, 'Selected content', word))
            }
          >
            Push through word to previous page
          </button>
          <button
            type="button"
            onClick={() =>
              e.run((next) => move(next, e.book, page, 1, false, 'Selected content', word))
            }
          >
            Push from word to next page
          </button>
        </div>
        <div className={css.fields}>
          {(['before', 'after'] as const).map((k) => (
            <Field
              key={k}
              name={`Space ${k}`}
              unit="mm"
              value={mm(v[k] ?? 0)}
              change={(n) => update({ [k]: pt(n) })}
              reset={v[k] !== undefined ? () => update({ [k]: undefined }) : undefined}
            />
          ))}
        </div>
      </details>
      <details open>
        <summary>Translation wrapping</summary>
        <Field
          name="Wrapping"
          value={options[v.lines ?? 0]}
          choices={options}
          change={(name) => update({ lines: options.indexOf(name), cuts: undefined })}
        />
        <Field
          name="Maximum width"
          unit="mm"
          value={mm(v.width ?? m.ayahs[ayah(word)]?.width ?? styleFor(page, e.s).wrap)}
          change={(n) => update({ width: pt(n) })}
          reset={v.width ? () => update({ width: undefined }) : undefined}
        />
        {parts.length > 1 && (
          <div className={css.cuts}>
            <p>Choose a break between words</p>
            {parts.map((part, i) => (
              <span key={part + i}>
                {part}
                {i < parts.length - 1 && (
                  <button
                    type="button"
                    aria-label={`Break after ${part} ${i + 1}`}
                    aria-pressed={!!v.cuts?.includes(i + 1)}
                    onClick={() => {
                      const cuts = v.cuts ?? [];
                      update({
                        lines: undefined,
                        cuts: cuts.includes(i + 1)
                          ? cuts.filter((n) => n !== i + 1)
                          : [...cuts, i + 1].sort((a, b) => a - b),
                      });
                    }}
                  >
                    ↵
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => update({ lines: undefined, cuts: undefined, width: undefined })}
        >
          Reset wrapping
        </button>
      </details>
      <Breaks />
      <button type="button" onClick={() => update()}>
        Reset word layout
      </button>
    </>
  );
}
export function RowFields() {
  const e = useManual();
  const { page, m, row, s } = e;
  const i = page.rows.indexOf(row);
  const w = first(row);
  const v = m.rows[w.index];
  const local = styleFor(page, s);
  const displayed = e.proposal?.pages[page.n - 1] ?? page;
  const change = (patch?: Partial<RowStyle>) =>
    e.run((next) => {
      rowChange(next, page, row, patch);
      if (patch?.below !== undefined && page.rows[i + 1]) {
        const key = first(page.rows[i + 1]).index;
        if (next.rows[key]?.above !== undefined) {
          rowChange(next, page, page.rows[i + 1], { above: undefined });
        }
      }
    });
  return (
    <>
      <p>
        Row {i + 1} · {row.cells.length} words · {mm(row.height)} mm high ·{' '}
        {mm(geometry(local).width - row.used)} mm free
      </p>
      <Field
        name="Drag spacing"
        value={e.gapScope}
        choices={['This gap only', 'Selected rows', 'Entire current page', 'Entire document']}
        change={e.setGapScope}
      />
      <div className={css.fields}>
        <Field
          name="Space above"
          unit="mm"
          value={mm(Math.max(0, spaceOf(displayed, i, local)))}
          change={(n) => change({ above: pt(n) })}
          reset={v?.above !== undefined ? () => change({ above: undefined }) : undefined}
        />
        <Field
          name="Space below"
          unit="mm"
          value={mm(v?.below ?? (page.rows[i + 1] ? spaceOf(page, i + 1, local) : 0))}
          change={(n) => change({ below: pt(n) })}
          reset={v?.below !== undefined ? () => change({ below: undefined }) : undefined}
        />
        <Field
          name="Word gap"
          unit="mm"
          value={mm(v?.gap ?? local.minGap)}
          change={(n) => change({ gap: pt(n) })}
          reset={v?.gap !== undefined ? () => change({ gap: undefined }) : undefined}
        />
        <Field
          name="Row alignment"
          choices={['Right', 'Center', 'Smart']}
          value={v?.align ?? local.justify}
          change={(align) => change({ align })}
        />
      </div>
      <div className={css.actions}>
        <button type="button" onClick={() => change({ locked: !v?.locked })}>
          {v?.locked ? 'Unlock row' : 'Lock row'}
        </button>
        <button type="button" onClick={() => change()}>
          Reset row
        </button>
        {i > 0 && (
          <button type="button" onClick={() => e.run((next) => shiftWord(next, page, w, -1, true))}>
            Merge with previous
          </button>
        )}
        {i < page.rows.length - 1 && (
          <button type="button" onClick={() => e.run((next) => shiftWord(next, page, w, 1, true))}>
            Merge with next
          </button>
        )}
        {(!i || i === page.rows.length - 1) && (
          <button
            type="button"
            onClick={() => e.run((next) => move(next, e.book, page, !i ? -1 : 1, false, 'One row'))}
          >
            Move to {!i ? 'previous' : 'next'} page
          </button>
        )}
      </div>
      <p>Split before a word</p>
      <div className={css.actions}>
        {row.cells.slice(1).map((c) => (
          <button
            type="button"
            key={c.word.id}
            onClick={() => e.run((next) => lineBreak(next, page, c.word.index, 'Fixed'))}
          >
            {c.word.sq}
          </button>
        ))}
      </div>
    </>
  );
}
export function AyahFields() {
  const e = useManual();
  const { word, page, m, book } = e;
  const id = ayah(word);
  const v = m.ayahs[id];
  return (
    <>
      <div className={css.actions}>
        {[-1, 0, 1].map((dir) => (
          <button
            type="button"
            key={dir}
            onClick={() => e.run((next) => verseMove(next, book, page, word, dir))}
          >
            {
              ['Move Ayah to previous page', 'Keep Ayah together', 'Move Ayah to next page'][
                dir + 1
              ]
            }
          </button>
        ))}
        <button
          type="button"
          onClick={() =>
            e.run((next) => {
              touch(next, page);
              next.ayahs[id] = { ...v, together: false };
            })
          }
        >
          Allow Ayah continuation
        </button>
      </div>
      {(['before', 'after'] as const).map((k) => (
        <Field
          key={k}
          name={`Prevent break ${k}`}
          value={!!v?.[k]}
          change={(val) =>
            e.run((next) => {
              touch(next, page);
              next.ayahs[id] = { ...v, [k]: val };
            })
          }
        />
      ))}
      <Field
        name="Translation width"
        unit="mm"
        value={mm(v?.width ?? styleFor(page, e.s).wrap)}
        change={(val) =>
          e.run((next) => {
            touch(next, page);
            next.ayahs[id] = { ...v, width: pt(val) };
          })
        }
      />
      <Breaks />
      <button
        type="button"
        onClick={() =>
          e.run((next) => {
            touch(next, page);
            delete next.ayahs[id];
          })
        }
      >
        Reset Ayah layout
      </button>
    </>
  );
}
