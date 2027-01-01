/* eslint-disable i18next/no-literal-string, react-func/max-lines-per-function -- English publishing controls. */
import { memo, useId, useMemo } from 'react';

import { draw } from './engine/drawing';
import { Page } from './engine/paginate';
import { geometry, Settings } from './engine/settings';
import svg from './engine/svg';
import css from './Studio.module.scss';

const drawings = new WeakMap<Page, { settings: Settings; markup: string }>();
const Miniature = memo(({ page, s: base }: { page: Page; s: Settings }) => {
  const s = page.local ?? base;
  const id = useId().replace(/:/g, '');
  const { w, h } = geometry(s);
  let cached = drawings.get(page);
  if (cached?.settings !== s) {
    cached = { settings: s, markup: svg(draw(page, s), s, page.n) };
    drawings.set(page, cached);
  }
  const markup = useMemo(
    () => cached!.markup.replace(/quran-(\d+)-/g, `thumb-${id}-$1-`),
    [cached, id],
  );
  return (
    <span
      aria-hidden="true"
      style={{ aspectRatio: String(w / h) }}
      className={css.mini}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
});
export default Miniature;
