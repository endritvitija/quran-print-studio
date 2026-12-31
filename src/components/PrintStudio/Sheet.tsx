import { memo, useContext, useMemo } from 'react';

import { draw } from './engine/drawing';
import { Page } from './engine/paginate';
import { Settings, geometry, pixels } from './engine/settings';
import svg from './engine/svg';
import { GuideContext } from './guides/editor';
import PageGuides from './guides/PageGuides';
import reflow from './guides/reflow';
import css from './Studio.module.scss';

interface SheetProps {
  page: Page;
  s: Settings;
  scale: number;
  guides: string[];
  leftPage?: boolean;
}

const Sheet = memo(({ page, s, scale, guides, leftPage }: SheetProps) => {
  const editor = useContext(GuideContext)!;
  const { live } = editor;
  const box = useMemo(() => geometry(live, page.n, leftPage), [live, page.n, leftPage]);
  const proof = useMemo(() => {
    try {
      const placed = reflow(page, s, live);
      return { rows: placed.rows, markup: svg(draw(placed, live, box), live, page.n) };
    } catch {
      // Keep the last validated drawing intact until the layout job reports a failure.
      return {
        rows: page.rows,
        markup: svg(draw(page, s, geometry(s, page.n, leftPage)), s, page.n),
      };
    }
  }, [page, s, live, box, leftPage]);
  const { w, h, x, y, width, height, headerTop, frameHeight } = box;
  return (
    <article
      aria-label={`Book page ${page.n}`}
      className={css.sheet}
      style={{ width: pixels(w) * scale, height: pixels(h) * scale }}
    >
      <div dangerouslySetInnerHTML={{ __html: proof.markup }} />
      <svg
        viewBox={`0 0 ${w} ${h}`}
        fill="none"
        stroke="#12827a"
        strokeWidth=".6"
        strokeDasharray="3,3"
        aria-hidden="true"
      >
        {guides.includes('Margins') && (
          <rect x={x} y={headerTop} width={width} height={frameHeight} />
        )}
        {guides.includes('Content') && (
          <rect x={x} y={y} width={width} height={height} stroke="#895c27" />
        )}
        {guides.includes('Rows') &&
          proof.rows.map((r) => (
            <rect key={r.y} x={x} y={y + r.y} width={width} height={r.height} />
          ))}
      </svg>
      {editor.enabled && <PageGuides box={box} />}
    </article>
  );
});

export default Sheet;
