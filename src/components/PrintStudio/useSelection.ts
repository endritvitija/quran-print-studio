import { useRef, useLayoutEffect } from 'react';

import type { Mark } from './engine/drawing';
import type { Page } from './engine/paginate';
import css from './Studio.module.scss';
import { useWorkspace, Picked } from './workspace';

function targets(page: Page, marks: Mark[], bottom: number) {
  const words = page.rows.flatMap((row) => row.cells.map((c) => c.word));
  let i = -1;
  return marks.map(([type, , y], key): Picked => {
    const item = { page: page.n, key };
    if (type === 'ar') i += 1;
    if (type === 'surah' || type === 'bismillah') {
      return { ...item, kind: type === 'surah' ? 'Surah title' : 'Bismillah', word: words[i + 1] };
    }
    if (['title', 'label', 'borderLabel'].includes(type)) {
      return { ...item, kind: y > bottom ? 'Footer' : 'Header' };
    }
    if (['frame', 'divider', 'box'].includes(type)) return { ...item, kind: 'Border' };
    const kind =
      { ar: 'Arabic word', sq: 'Albanian translation' }[type as 'ar' | 'sq'] || 'Ayah marker';
    return { ...item, kind, word: words[i] };
  });
}
export default function useSelection(
  page: Page,
  marks: Mark[],
  bottom: number,
  scale: number,
  open: () => void,
) {
  const paper = useRef<HTMLDivElement>(null);
  const outline = useRef<HTMLSpanElement>(null);
  const { reading, focus, pick, selection } = useWorkspace();
  // eslint-disable-next-line react-func/max-lines-per-function -- Keep dependent checks and event handlers in one scope.
  useLayoutEffect(() => {
    const root = paper.current!;
    const border = outline.current!;
    border.hidden = true;
    if (reading || focus) return undefined;
    const nodes = Array.from(root.firstElementChild!.children);
    const items = targets(page, marks, bottom);
    const selected = items.findIndex(
      (item) =>
        item.kind === selection?.kind &&
        (item.word
          ? item.word.id === selection.word?.id
          : page.n === selection.page && item.key === selection.key),
    );
    const box = (i: number) => {
      const node = nodes[i];
      border.hidden = !node;
      if (node) {
        const pos = node.getBoundingClientRect();
        const parent = root.getBoundingClientRect();
        Object.assign(border.style, {
          left: `${pos.left - parent.left - 2}px`,
          top: `${pos.top - parent.top - 2}px`,
          width: `${pos.width + 4}px`,
          height: `${pos.height + 4}px`,
        });
        border.dataset.selected = String(i === selected);
      }
    };
    const index = (e: MouseEvent) => {
      const node = (e.target as Element).closest(`.${css.paper} > svg > *`);
      return node ? nodes.indexOf(node) : -1;
    };
    const hover = (e: MouseEvent) => {
      const i = index(e);
      box(i < 0 ? selected : i);
    };
    const reset = () => box(selected);
    const click = (e: MouseEvent) => {
      const i = index(e);
      pick(items[i]);
      if (i < 0 && e.detail === 2) open();
    };
    reset();
    root.addEventListener('mouseover', hover);
    root.addEventListener('mouseleave', reset);
    root.addEventListener('click', click);
    return () => {
      root.removeEventListener('mouseover', hover);
      root.removeEventListener('mouseleave', reset);
      root.removeEventListener('click', click);
    };
  }, [page, marks, scale, bottom, reading, focus, selection, pick, open]);
  return { paper, outline, editing: !reading && !focus };
}
