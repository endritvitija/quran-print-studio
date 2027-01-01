import { memo, useContext, useMemo } from 'react';

import { draw } from './engine/drawing';
import { Page } from './engine/paginate';
import { Settings, geometry, pixels } from './engine/settings';
import svg from './engine/svg';
import { GuideContext } from './guides/editor';
import PageGuides from './guides/PageGuides';
import reflow from './guides/reflow';
import { AutoFixButton } from './manual/AutoFix';
import { useManual } from './manual/editor';
import Overlay from './manual/Overlay';
import css from './Studio.module.scss';
import useSelection from './useSelection';
import { useWorkspace } from './workspace';

interface SheetProps {
  page: Page;
  s: Settings;
  scale: number;
  guides: string[];
  open: () => void;
  leftPage?: boolean;
}

const Sheet = memo(({ page: original, s, scale, guides, leftPage, open }: SheetProps) => {
  const manual = useManual();
  const page =
    (manual.fix.active?.result?.candidate ?? manual.proposal)?.pages[original.n - 1] ?? original;
  const editor = useContext(GuideContext)!;
  const live = page.local ?? editor.live;
  const box = useMemo(() => geometry(live, page.n, leftPage), [live, page.n, leftPage]);
  const proof = useMemo(() => {
    try {
      const placed = page.local ? page : reflow(page, s, live);
      const marks = draw(placed, live, box);
      return { rows: placed.rows, marks, markup: svg(marks, live, page.n) };
    } catch {
      // Keep the last validated drawing intact until the layout job reports a failure.
      return {
        rows: page.rows,
        marks: draw(page, s, geometry(s, page.n, leftPage)),
        markup: svg(draw(page, s, geometry(s, page.n, leftPage)), s, page.n),
      };
    }
  }, [page, s, live, box, leftPage]);
  const { w, h, x, y, width, height, headerTop, frameHeight } = box;
  const { paper, outline, editing } = useSelection(page, proof.marks, y + height, scale, open);
  const { rulers } = useWorkspace();
  return (
    <article
      aria-label={`Book page ${page.n}`}
      className={css.sheet}
      style={{ width: pixels(w) * scale, height: pixels(h) * scale }}
    >
      <div
        className={css.paper}
        data-editing={editing}
        ref={paper}
        dangerouslySetInnerHTML={{ __html: proof.markup }}
      />
      <span ref={outline} hidden className={css.selection} />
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
      <AutoFixButton target={original} />
      {!manual.fix.active && manual.enabled && !page.blank && (
        <Overlay page={page} original={original} box={box} scale={scale} />
      )}
      {editing &&
        !manual.fix.active &&
        !manual.enabled &&
        !page.local &&
        (editor.enabled || rulers) && (
          <PageGuides box={box} scale={scale} right={leftPage === false} rulers={rulers} />
        )}
    </article>
  );
});

export default Sheet;
