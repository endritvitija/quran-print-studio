/* eslint-disable max-lines -- Pointer capture and keyboard behavior share the same overlay. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
/* eslint-disable jsx-a11y/no-static-element-interactions,jsx-a11y/click-events-have-key-events -- Native buttons provide all movement actions. */
import { useRef, useState } from 'react';

import { GripVertical } from 'lucide-react';

import { first, Page } from '../engine/paginate';
import { geometry, pixels } from '../engine/settings';

import { shiftWord } from './actions';
import { spaceOf } from './compose';
import { useManual } from './editor';
import css from './Manual.module.scss';
import { ayah, mm, start, styleFor } from './model';

interface Props {
  page: Page;
  original: Page;
  box: ReturnType<typeof geometry>;
  scale: number;
}
export default function Overlay({ page, original, box, scale }: Props) {
  const e = useManual();
  const active = page.n === e.page.n;
  const { x, y, width, height } = box;
  const px = (v: number) => pixels(v) * scale;
  const [drag, set] = useState(-1);
  const [drop, indicate] = useState(-1);
  const dragStart = useRef({ y: 0, gap: 0, value: 0 });
  const stop = () => {
    set(-1);
    indicate(-1);
    e.stage(undefined);
    e.cancel.current = undefined;
  };
  const s = styleFor(page, e.s);
  return (
    <div
      className={css.overlay}
      data-current={active}
      data-invalid={active && !!e.message.includes('needs')}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) e.pick('Current page', undefined, original);
      }}
    >
      <i
        className={css.bounds}
        style={{ left: px(x), top: px(y), width: px(width), height: px(height) }}
      />
      {e.m.pages.find((p) => p.start === start(page).index)?.pageBreak && (
        <span
          className={css.pageBreak}
          title="Manual page break"
          style={{ top: px(y), left: px(x), width: px(width) }}
        />
      )}
      {page.rows.map((r, k) => {
        const w = first(r);
        const above = Math.max(0, spaceOf(page, k, s));
        const selected =
          active &&
          e.mode === 'Selected row' &&
          (e.row === original.rows[k] || e.marked.includes(w.index));
        return (
          <div
            className={css.line}
            key={w.id}
            data-row={k}
            onClick={(ev) => {
              if (ev.currentTarget === ev.target) e.pick('Selected row', w, original, ev.shiftKey);
            }}
            data-drop={drop === k}
            data-selected={selected}
            style={{ top: px(y + r.y), left: px(x), width: px(width), height: px(r.height) }}
            onDragOver={(ev) => {
              const src = Number(ev.dataTransfer.types.find((t) => t.startsWith('row-'))?.slice(4));
              if (
                active &&
                Math.abs(k - src) === 1 &&
                page.rows[src] &&
                first(page.rows[src]).c === w.c
              ) {
                ev.preventDefault();
                indicate(k);
              }
            }}
            onDrop={(ev) => {
              ev.preventDefault();
              const value = ev.dataTransfer.getData('application/word-index');
              const src = page.rows.findIndex((row) => row.cells.some((c) => c.word.id === value));
              const item = page.rows[src]?.cells.find((c) => c.word.id === value);
              if (active && item && Math.abs(src - k) === 1) {
                e.run((m) => shiftWord(m, original, item.word, k - src));
              }
              indicate(-1);
            }}
          >
            <button
              type="button"
              className={css.handle}
              aria-label={`Select row ${k + 1} on page ${page.n}`}
              title="Select row · Shift-click for multiple"
              onClick={(ev) => e.pick('Selected row', w, original, ev.shiftKey)}
            >
              <GripVertical size={13} />
            </button>
            {r.cells.map((c) => {
              const chosen =
                (e.mode === 'Selected word' && e.word?.index === c.word.index) ||
                (e.mode === 'Selected Ayah' && e.word && ayah(c.word) === ayah(e.word));
              return (
                <div
                  key={c.word.id}
                  style={{ left: px(c.x), width: px(c.width) }}
                  className={css.cell}
                  data-selected={chosen}
                  data-break={!!e.m.breaks[c.word.index]}
                  title={e.m.breaks[c.word.index] ? 'Manual line break' : undefined}
                >
                  <button
                    type="button"
                    className={css.block}
                    draggable
                    aria-label={`Select word ${c.word.id}`}
                    onDragStart={(ev) => {
                      e.pick('Selected word', c.word, original);
                      ev.dataTransfer.setData('application/word-index', c.word.id);
                      ev.dataTransfer.setData(`row-${k}`, '1');
                      Object.assign(ev.dataTransfer, { effectAllowed: 'move' });
                    }}
                    onDragEnd={() => indicate(-1)}
                    onClick={() => e.pick('Selected word', c.word, original)}
                  />
                  {!!c.marker && (
                    <button
                      type="button"
                      aria-label={`Select Ayah ${c.word.c}:${c.word.v}`}
                      className={css.marker}
                      style={{ width: px(c.marker) }}
                      onClick={() => e.pick('Selected Ayah', c.word, original)}
                    />
                  )}
                </div>
              );
            })}
            {k > 0 && active && (
              <button
                type="button"
                className={css.gap}
                data-drag={drag === k}
                style={{ top: -px(above) / 2 - 4 }}
                aria-label={`Row gap before row ${k + 1}`}
                onPointerDown={(ev) => {
                  ev.preventDefault();
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                  dragStart.current = { y: ev.clientY, gap: above, value: above };
                  set(k);
                  e.pick('Selected row', w, original, e.gapScope === 'Selected rows');
                  e.cancel.current = stop;
                }}
                onPointerMove={(ev) => {
                  if (drag !== k || !ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
                  const d = dragStart.current;
                  d.value = Math.max(0, d.gap + (ev.clientY - d.y) / px(1));
                  e.setGap(original, k, d.value, true);
                }}
                onPointerUp={(ev) => {
                  if (drag !== k) return;
                  const d = dragStart.current;
                  if (d.value !== d.gap) e.saveGap(original, k, d.value);
                  stop();
                  ev.currentTarget.releasePointerCapture(ev.pointerId);
                }}
                onPointerCancel={stop}
                onLostPointerCapture={() => {
                  if (e.cancel.current) e.cancel.current();
                }}
                onKeyDown={(ev) => {
                  if (['ArrowDown', 'ArrowUp'].includes(ev.key)) {
                    ev.preventDefault();
                    e.saveGap(
                      original,
                      k,
                      Math.max(0, above + ((ev.key === 'ArrowDown' ? 1 : -1) * 72) / 254),
                    );
                  }
                }}
              >
                <span>Row gap · {mm(above)} mm</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
