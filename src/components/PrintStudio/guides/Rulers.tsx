/* eslint-disable react/no-multi-comp -- Local keyboard and ruler helpers. */
/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { memo, useEffect, useRef } from 'react';

import { pt, pixels, geometry } from '../engine/settings';

import css from './Guides.module.scss';

const Scale = memo(({ length, scale }: { length: number; scale: number }) => {
  const mm = length / pt(1);
  const step = pixels(pt(1)) * scale;
  const interval = [10, 20, 50, 100, 200].find((t) => step * t > 32) || 200;
  return (
    <svg width={mm * step} height={16} aria-hidden="true">
      {Array.from({ length: Math.floor(mm) + 1 }, (unused, i) => {
        const x = i * step;
        const major = i % interval === 0;
        const tick = i % 5 ? 2 : 4;
        if (!major && i % 5 && step < 2) return null;
        return (
          <g key={i}>
            <path stroke="currentColor" strokeWidth=".65" d={`M${x} 16v-${major ? 7 : tick}`} />
            {major && (
              <text fill="currentColor" x={x + 2} y={10}>
                {i}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
});
export default function Rulers({
  box,
  scale,
  right,
}: {
  box: ReturnType<typeof geometry>;
  scale: number;
  right: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const paper = el.closest('article')!;
    const move = (e: PointerEvent) => {
      const r = paper.getBoundingClientRect();
      el.style.setProperty('--rx', `${e.clientX - r.left}px`);
      el.style.setProperty('--ry', `${e.clientY - r.top}px`);
    };
    paper.addEventListener('pointermove', move);
    return () => paper.removeEventListener('pointermove', move);
  }, []);
  return (
    <span ref={ref} className={css.rulers} data-right={right}>
      <span>
        <Scale length={box.w} scale={scale} />
      </span>
      <span>
        <Scale length={box.h} scale={scale} />
      </span>
    </span>
  );
}
