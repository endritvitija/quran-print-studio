import { compact, geometry, pt, Settings } from '../engine/settings';

export const labels = {
  top: 'Top margin',
  bottom: 'Bottom margin',
  outer: 'Outer margin',
  inner: 'Inner margin',
  gutter: 'Binding gutter',
  head: 'Header height',
  foot: 'Footer height',
};
export type Field = keyof typeof labels;
export type MarginField = Field | 'bleed';
export interface Point {
  x: number;
  y: number;
}
export interface Line {
  key: Field;
  axis: keyof Point;
  sign: number;
  position: number;
  origin: number;
}
export interface Handle {
  id: string;
  label: string;
  lines: Line[];
  cursor: string;
}

export function coordinates(
  pointer: Pick<PointerEvent, 'clientX' | 'clientY'>,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  box: ReturnType<typeof geometry>,
): Point {
  return {
    x: ((pointer.clientX - rect.left) / rect.width) * (box.w / pt(1)),
    y: ((pointer.clientY - rect.top) / rect.height) * (box.h / pt(1)),
  };
}

// Fractions of the rendered sheet, including bleed. Reserved label gaps belong
// to the layout engine and are never added to the editable measurement.
export function handles(
  s: Settings,
  box: ReturnType<typeof geometry>,
  keepGutter?: boolean,
  focused?: MarginField,
): Handle[] {
  const { innerRight, bleed, x, width, headerTop, frameHeight, y, height, w, h } = box;
  const line = (key: Field, axis: keyof Point, sign: number, at: number): Line => {
    const size = axis === 'x' ? w : h;
    return { key, axis, sign, position: at / size, origin: (at - sign * pt(s[key])) / size };
  };
  const left = line(innerRight ? 'outer' : 'inner', 'x', 1, x);
  const right = line(innerRight ? 'inner' : 'outer', 'x', -1, x + width);
  const top = line('top', 'y', 1, headerTop);
  const bottom = line('bottom', 'y', -1, headerTop + frameHeight);
  const lines = [top, bottom, left, right];
  if (
    focused === 'head' ||
    s.running ||
    s.juz ||
    (compact(s) && (s.headerPage || s.arabicTitle || s.surahNumber || s.ayahRange))
  ) {
    lines.push(line('head', 'y', 1, y));
  }
  if (focused === 'foot' || s.number !== 'Off') lines.push(line('foot', 'y', -1, y + height));
  if (focused === 'gutter' || s.gutter || keepGutter) {
    const edge = bleed + pt(s.gutter);
    lines.push(line('gutter', 'x', innerRight ? -1 : 1, innerRight ? w - edge : edge));
  }
  return makeHandles(lines);
}

function makeHandles(lines: Line[]): Handle[] {
  const [top, bottom, left, right] = lines;
  const singles = lines.map((item) => ({
    id: item.key,
    label: labels[item.key],
    lines: [item],
    cursor: item.axis === 'x' ? 'ew-resize' : 'ns-resize',
  }));
  const corners = [top, bottom].flatMap((vertical) =>
    [left, right].map((horizontal) => {
      const id = `${vertical.key}-${horizontal === left ? 'left' : 'right'}`;
      return {
        id,
        label: `${id} corner`,
        lines: [vertical, horizontal],
        cursor: vertical.sign === horizontal.sign ? 'nwse-resize' : 'nesw-resize',
      };
    }),
  );
  return [...singles, ...corners];
}

export const increment = (event: { altKey: boolean; shiftKey: boolean }): number => {
  if (event.altKey) return 0.1;
  return event.shiftKey ? 1 : 0.5;
};

export const snap = (value: number, step: number): number =>
  Number((Math.round(value / step) * step).toFixed(1));

export function dragValues(
  handle: Handle,
  initial: Settings,
  start: Point,
  point: Point,
  step: number,
): Partial<Record<Field, number>> {
  const result: Partial<Record<Field, number>> = {};
  handle.lines.forEach(({ key, axis, sign }) => {
    const delta = sign * (point[axis] - start[axis]);
    if (Math.abs(delta) > 0.00001) result[key] = snap(initial[key] + delta, step);
  });
  return result;
}
