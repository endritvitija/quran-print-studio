/* eslint-disable max-lines -- Keep guide interaction and rendering together. */
import { CSSProperties, useContext } from 'react';

import { geometry } from '../engine/settings';

import { bounds } from './constraints';
import { GuideContext } from './editor';
import { handles, Line } from './geometry';
import css from './Guides.module.scss';
import GuideTip from './GuideTip';
import Rulers from './Rulers';
import useGuideDrag from './useGuideDrag';

const percent = (fraction: number) => `${fraction * 100}%`;
const offset = (line: Line) => (line.axis === 'x' ? 'left' : 'top');
const band = (line: Line): CSSProperties => ({
  [offset(line)]: percent(Math.min(line.position, line.origin)),
  [line.axis === 'x' ? 'width' : 'height']: percent(Math.abs(line.position - line.origin)),
});

function tipPosition({ axis, position }: Line): CSSProperties {
  const distance = `calc(${percent(Math.min(position, 1 - position))} + 12px)`;
  if (axis === 'x') {
    return {
      [position < 0.5 ? 'left' : 'right']: distance,
      top: 0,
      transform: 'translateY(-50%)',
    };
  }
  return {
    [position < 0.5 ? 'top' : 'bottom']: distance,
    left: '50%',
    transform: 'translateX(-50%)',
  };
}

export default function PageGuides({
  box,
  scale,
  right,
  rulers,
}: {
  box: ReturnType<typeof geometry>;
  scale: number;
  right: boolean;
  rulers: boolean;
}): JSX.Element {
  const { live, mode, minimum, dragging, gutterActive, locked, measurements, focused } =
    useContext(GuideContext)!;
  const items = handles(live, box, gutterActive, focused);
  const { root, tip, events, apply, close, active } = useGuideDrag(items, box);
  const selected = items.find((item) => item.id === (tip?.handle.id ?? focused));
  const showBleed = !tip && focused === 'bleed';
  const visible = rulers || mode === 'Always visible' || !!selected || showBleed || dragging;
  return (
    <div
      ref={root}
      className={css.overlay}
      data-visible={visible}
      data-rulers={rulers}
      data-hidden={mode === 'Hidden' && !active}
      data-right={right}
      data-active={active}
      data-locked={locked}
      data-restricted={!!tip?.warning}
      data-always={mode === 'Always visible'}
    >
      {rulers && <Rulers box={box} scale={scale} right={right} />}
      {showBleed && (
        <div
          className={css.trim}
          style={{ inset: `${percent(box.bleed / box.h)} ${percent(box.bleed / box.w)}` }}
        >
          <div role="tooltip" className={`${css.tip} ${css.fieldTip}`}>
            {`Bleed · ${+live.bleed.toFixed(1)} mm`}
          </div>
        </div>
      )}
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
            {rulers && (
              <div
                role="slider"
                aria-label={`${item.label} ruler`}
                tabIndex={locked ? -1 : 0}
                aria-valuenow={live[key]}
                aria-valuemin={low}
                aria-valuemax={high}
                className={css.indicator}
                style={style}
                {...events(item)}
              />
            )}
            {(key === 'gutter' || highlight) && (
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
            {highlight && !tip && (
              <div
                role="tooltip"
                className={`${css.tip} ${css.fieldTip}`}
                style={tipPosition(line)}
              >
                {`${item.label} · ${+live[key].toFixed(1)} mm`}
              </div>
            )}
          </div>
        );
      })}
      {tip && <GuideTip tip={tip} s={live} close={close} apply={apply} />}
    </div>
  );
}
