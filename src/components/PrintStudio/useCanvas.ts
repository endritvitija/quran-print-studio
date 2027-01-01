import { RefObject, useEffect, useLayoutEffect, useRef } from 'react';

import { editable } from './workspace';

export default function useCanvas(
  ref: RefObject<HTMLDivElement>,
  scale: number,
  adjust: (n: number) => void,
  dragging: boolean,
) {
  const anchor = useRef<{ node: Element; x: number; y: number; left: number; top: number }>();
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a || !ref.current) return;
    const r = a.node.getBoundingClientRect();
    ref.current.scrollBy(r.left + r.width * a.x - a.left, r.top + r.height * a.y - a.top);
    anchor.current = undefined;
  }, [ref, scale]);
  // eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
  useEffect(() => {
    const el = ref.current!;
    const main = el.closest('main')!;
    let start: number[] | undefined;
    const cancel = () => {
      delete el.dataset.pan;
      start = undefined;
    };
    const down = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !editable(e) &&
        !dragging &&
        main.contains(e.target as Node) &&
        !(e.target as HTMLElement).closest('button,[role=slider]')
      ) {
        e.preventDefault();
        el.dataset.pan = 'true';
      }
    };
    const up = (e: KeyboardEvent) => {
      if (['Space', 'Escape'].includes(e.code)) cancel();
    };
    const begin = (e: PointerEvent) => {
      if (!el.dataset.pan) {
        if (!(e.target as HTMLElement).closest('input,button,[role=slider]')) {
          el.focus({ preventScroll: true });
        }
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      start = [el.scrollLeft + e.clientX, el.scrollTop + e.clientY];
    };
    const move = (e: PointerEvent) => {
      if (start) el.scrollTo(start[0] - e.clientX, start[1] - e.clientY);
    };
    const end = () => {
      start = undefined;
    };
    const wheel = (e: WheelEvent) => {
      if (!(e.metaKey || e.ctrlKey) || !main.contains(document.activeElement) || dragging) return;
      e.preventDefault();
      const node = (e.target as Element).closest('article') || el.querySelector('article');
      if (!node) return;
      const r = node.getBoundingClientRect();
      const { clientX: left, clientY: top } = e;
      anchor.current = {
        node,
        x: (left - r.left) / r.width,
        y: (top - r.top) / r.height,
        left,
        top,
      };
      adjust(scale * (Math.exp(-e.deltaY * 0.003) - 1));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', cancel);
    el.addEventListener('pointerdown', begin, true);
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', end);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      cancel();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', cancel);
      el.removeEventListener('pointerdown', begin, true);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('lostpointercapture', end);
      el.removeEventListener('wheel', wheel);
    };
  }, [ref, adjust, dragging, scale]);
}
