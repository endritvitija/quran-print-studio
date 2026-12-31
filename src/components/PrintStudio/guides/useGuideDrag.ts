/* eslint-disable max-lines, react-func/max-lines-per-function -- Shared pointer, keyboard and cancellation lifecycle. */
import {
  KeyboardEvent,
  PointerEvent,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

import { geometry, Settings } from '../engine/settings';

import { constrain } from './constraints';
import { GuideContext } from './editor';
import { coordinates, dragValues, Field, Handle, increment, Point, snap } from './geometry';
import type { Tip } from './GuideTip';

interface Drag {
  pointer: number;
  node: HTMLElement;
  handle: Handle;
  start: Point;
  initial: Settings;
  frame: number;
  cursor: string;
  selection: string;
}

function nearest(items: Handle[], event: React.MouseEvent, rect: DOMRect): Handle {
  const distance = (item: Handle) => {
    const offsets = item.lines.map((line) =>
      Math.abs(
        line.axis === 'x'
          ? event.clientX - rect.left - line.position * rect.width
          : event.clientY - rect.top - line.position * rect.height,
      ),
    );
    // Keep the quarter-height gutter grip usable even with zero inner margin.
    if (
      item.id === 'gutter' &&
      offsets[0] <= 7 &&
      Math.abs(event.clientY - rect.top - rect.height / 4) < 7
    ) {
      return -2;
    }
    if (offsets.length === 2 && Math.max(...offsets) <= 7) return -1;
    return Math.max(...offsets);
  };
  let best = items[0];
  items.forEach((item) => {
    if (distance(item) < distance(best)) best = item;
  });
  return best;
}

export default function useGuideDrag(items: Handle[], box: ReturnType<typeof geometry>) {
  const editor = useContext(GuideContext)!;
  const { live, minimum } = editor;
  const [tip, setTip] = useState<Tip>();
  const close = useCallback(() => setTip(undefined), []);
  const drag = useRef<Drag>();
  const root = useRef<HTMLDivElement>(null);
  const rect = () => root.current!.getBoundingClientRect();
  const stop = useCallback(() => {
    const d = drag.current;
    if (!d) return;
    drag.current = undefined;
    cancelAnimationFrame(d.frame);
    if (d.node.hasPointerCapture(d.pointer)) d.node.releasePointerCapture(d.pointer);
    document.body.style.cursor = d.cursor;
    document.body.style.userSelect = d.selection;
  }, []);
  const cancel = () => {
    if (drag.current) {
      stop();
      editor.preview(null);
    }
    close();
  };
  const lastCancel = useRef(cancel);
  lastCancel.current = cancel;
  useEffect(() => {
    const blur = () => lastCancel.current();
    const escape = (e: globalThis.KeyboardEvent) => {
      if (drag.current && e.key === 'Escape') {
        e.preventDefault();
        blur();
      }
    };
    const scroll = () => {
      if (!drag.current) close();
    };
    window.addEventListener('keydown', escape);
    window.addEventListener('blur', blur);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', scroll);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('blur', blur);
      window.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', scroll);
      if (drag.current) blur();
    };
  }, [close]);

  const update = (event: globalThis.PointerEvent, finish: boolean) => {
    const d = drag.current;
    if (!d || event.pointerId !== d.pointer) return;
    const point = { x: event.clientX, y: event.clientY };
    const step = editor.snapping || event.shiftKey ? increment(event) : 0.1;
    const end = coordinates(event, rect(), box);
    const values = dragValues(d.handle, d.initial, d.start, end, step);
    const { settings, warning } = constrain(d.initial, values, minimum);
    if (finish) {
      stop();
      editor.commit(settings);
      close();
    } else {
      editor.preview(settings);
      setTip({ point, handle: d.handle, step, warning });
    }
  };
  const down = (event: PointerEvent<HTMLElement>) => {
    if (!event.isPrimary || event.button !== 0 || editor.dragging || editor.locked) return;
    // Finish a local Numeric draft so that the live value can replace it.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    event.preventDefault();
    const handle = nearest(items, event, rect());
    const node = event.currentTarget;
    node.setPointerCapture(event.pointerId);
    drag.current = {
      node,
      pointer: event.pointerId,
      handle,
      frame: 0,
      cursor: document.body.style.cursor,
      selection: document.body.style.userSelect,
      start: coordinates(event, rect(), box),
      initial: live,
    };
    document.body.style.cursor = handle.cursor;
    document.body.style.userSelect = 'none';
    setTip({ handle, point: { x: event.clientX, y: event.clientY } });
    editor.preview(live);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (d) {
      if (event.pointerId !== d.pointer) return;
      cancelAnimationFrame(d.frame);
      const { nativeEvent } = event;
      d.frame = requestAnimationFrame(() => update(nativeEvent, false));
    } else if (!editor.dragging && !tip?.editing && event.pointerType !== 'touch') {
      const handle = nearest(items, event, rect());
      const { style } = event.currentTarget;
      style.cursor = handle.cursor;
      setTip({ handle, point: { x: event.clientX, y: event.clientY } });
    }
  };
  const focus = (node: HTMLElement, handle: Handle, editing = false, warning = '') => {
    const { x, y, width, height } = node.getBoundingClientRect();
    setTip({ handle, point: { x: x + width / 2, y: y + height / 2 }, editing, warning });
  };
  const keyboard = (e: KeyboardEvent<HTMLElement>, handle: Handle) => {
    if (drag.current || editor.locked) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' || (e.key === ' ' && handle.lines.length === 2)) {
      e.preventDefault();
      focus(e.currentTarget, handle, true);
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)) return;
    e.preventDefault();
    const horizontal = ['ArrowRight', 'ArrowLeft'].includes(e.key);
    const line = handle.lines.find((l) => l.axis === (horizontal ? 'x' : 'y')) ?? handle.lines[0];
    const step = increment(e);
    const direction = ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1;
    const value = snap(live[line.key] + direction * step, 0.1);
    const result = constrain(live, { [line.key]: value }, minimum);
    editor.commit(result.settings);
    focus(e.currentTarget, handle, false, result.warning);
  };
  const apply = (values: Partial<Record<Field, number>>) => {
    const result = constrain(live, values, minimum);
    if (result.warning && tip) setTip({ ...tip, warning: result.warning });
    else {
      editor.commit(result.settings);
      close();
    }
  };
  const events = (handle: Handle) => ({
    onPointerDown: down,
    onPointerMove: move,
    onPointerEnter: move,
    onPointerLeave: () => {
      if (!drag.current && !tip?.editing) close();
    },
    onPointerUp: (e: PointerEvent<HTMLElement>) => update(e.nativeEvent, true),
    onPointerCancel: cancel,
    onLostPointerCapture: () => {
      if (drag.current) cancel();
    },
    onDoubleClick: (e: React.MouseEvent) =>
      setTip({
        point: { x: e.clientX, y: e.clientY },
        handle: nearest(items, e, rect()),
        editing: true,
      }),
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => keyboard(e, handle),
    onFocus: (e: React.FocusEvent<HTMLElement>) => focus(e.currentTarget, handle),
    onBlur: () => {
      if (!tip?.editing && !drag.current) close();
    },
  });
  return { root, tip, events, apply, close, active: !!drag.current };
}
