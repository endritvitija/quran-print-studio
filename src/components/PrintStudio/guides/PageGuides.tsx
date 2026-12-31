import { CSSProperties, useContext } from 'react';

import { geometry } from '../engine/settings';

import { bounds } from './constraints';
import { GuideContext } from './editor';
import { handles, Line } from './geometry';
import css from './Guides.module.scss';
import GuideTip from './GuideTip';
import useGuideDrag from './useGuideDrag';

const percent = (fraction: number) => `${fraction * 100}%`;
const offset = (line: Line) => (line.axis === 'x' ? 'left' : 'top');
const band = (line: Line): CSSProperties => ({
  [offset(line)]: percent(Math.min(line.position, line.origin)),
  [line.axis === 'x' ? 'width' : 'height']: percent(Math.abs(line.position - line.origin)),
});

export default function PageGuides({ box }: { box: ReturnType<typeof geometry> }): JSX.Element {
  const { live, mode, minimum, dragging, gutterActive, locked, measurements } =
    useContext(GuideContext)!;
  const items = handles(live, box, gutterActive);
  const { root, tip, events, apply, close, active } = useGuideDrag(items, box);
  const selected = items.find((item) => item.id === tip?.handle.id);
  const visible = mode === 'Always visible' || !!tip || dragging;
  return (
    <div
      ref={root}
      className={css.overlay}
      data-visible={visible}
      data-active={active}
      data-locked={locked}
      data-restricted={!!tip?.warning}
      data-always={mode === 'Always visible'}
    >
      {items.map((item) => {
        const [line, second] = item.lines;
        const { key, axis, position } = line;
        const style: CSSProperties = { [offset(line)]: percent(position), cursor: item.cursor };
        if (second) {
          style[offset(second)] = percent(second.position);
          return (
            <div
              key={item.id}
              className={css.corner}
              role="button"
              tabIndex={locked ? -1 : 0}
              aria-disabled={locked}
              aria-label={item.label}
              data-highlight={selected === item}
              style={style}
              {...events(item)}
            />
          );
        }
        const { low, high } = bounds(live, key, minimum);
        const highlight = selected?.lines.includes(line) ?? false;
        return (
          <div
            key={key}
            className={css.region}
            data-axis={axis}
            data-highlight={highlight}
            data-gutter={key === 'gutter'}
          >
            {(key === 'gutter' || (active && highlight)) && (
              <div className={css.band} style={band(line)}>
                {active && highlight && measurements && (
                  <span className={css.dimension}>
                    <b>{`${+live[key].toFixed(1)} mm`}</b>
                  </span>
                )}
              </div>
            )}
            <div
              role="slider"
              tabIndex={locked ? -1 : 0}
              aria-disabled={locked}
              aria-label={item.label}
              aria-orientation={axis === 'x' ? 'horizontal' : 'vertical'}
              aria-valuenow={live[key]}
              aria-valuemin={low}
              aria-valuemax={high}
              aria-valuetext={`${+live[key].toFixed(2)} mm`}
              className={css.line}
              style={style}
              {...events(item)}
            >
              <span />
            </div>
          </div>
        );
      })}
      {tip && <GuideTip tip={tip} s={live} close={close} apply={apply} />}
    </div>
  );
}
