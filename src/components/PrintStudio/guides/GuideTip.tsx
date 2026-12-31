/* eslint-disable i18next/no-literal-string -- English print controls. */
import { useLayoutEffect, useRef } from 'react';

import { createPortal } from 'react-dom';

import type { Settings } from '../engine/settings';

import { Handle, labels, Point, Field, increment, snap } from './geometry';
import css from './Guides.module.scss';

export interface Tip {
  handle: Handle;
  point: Point;
  warning?: string;
  step?: number;
  editing?: boolean;
}
interface Props {
  tip: Tip;
  s: Settings;
  close: () => void;
  apply: (values: Partial<Record<Field, number>>) => void;
}

export default function GuideTip({ tip, s, close, apply }: Props): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const { point, handle, editing, warning, step } = tip;
  useLayoutEffect(() => {
    const node = ref.current!;
    const { offsetWidth: w, offsetHeight: h } = node;
    const place = (at: number, extent: number, limit: number) =>
      Math.max(
        4,
        Math.min(limit - extent - 4, at + 14 + extent < limit ? at + 14 : at - extent - 14),
      );
    node.style.left = `${place(point.x, w, window.innerWidth)}px`;
    node.style.top = `${place(point.y, h, window.innerHeight)}px`;
  });
  useLayoutEffect(() => {
    if (!editing) return undefined;
    ref.current?.querySelector('input')?.select();
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside, true);
    return () => document.removeEventListener('pointerdown', outside, true);
  }, [editing, close]);
  return createPortal(
    <div
      ref={ref}
      className={css.tip}
      data-warning={!!warning}
      data-editing={!!editing}
      role={editing ? 'dialog' : 'tooltip'}
      aria-label={editing ? 'Edit measurement' : undefined}
    >
      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const values: Partial<Record<Field, number>> = {};
            const data = new FormData(event.currentTarget);
            handle.lines.forEach(({ key }) => {
              values[key] = snap(Number(data.get(key)), 0.1);
            });
            apply(values);
          }}
        >
          {handle.lines.map(({ key }) => (
            <label key={key} htmlFor={`edit-${key}`}>
              {labels[key]}
              <input
                id={`edit-${key}`}
                type="number"
                name={key}
                required
                step="any"
                defaultValue={s[key]}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') close();
                  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                    event.preventDefault();
                    const delta = increment(event) * (event.key === 'ArrowUp' ? 1 : -1);
                    const input = event.currentTarget;
                    input.value = String(snap((input.valueAsNumber || 0) + delta, 0.1));
                  }
                }}
              />
              mm
            </label>
          ))}
          <button type="submit">Apply</button>
        </form>
      ) : (
        handle.lines.map(({ key }) => (
          <div key={key}>
            {labels[key]} · {+s[key].toFixed(1)} mm
          </div>
        ))
      )}
      {step && <small>{step} mm step</small>}
      {warning && <div role="alert">{warning}</div>}
    </div>,
    document.fullscreenElement ?? document.body,
  );
}
