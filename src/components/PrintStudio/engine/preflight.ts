import type { Job } from './book';
import { draw } from './drawing';
import { first, hasBismillah, opening, Page, openingSettings, pause } from './paginate';
import { geometry, isLeft, pt, Settings } from './settings';
import svg from './svg';

// Source order, metrics and pair integrity are checked during calculate().
// Independently reconcile the rendered marks against the validated rows.
// eslint-disable-next-line react-func/max-lines-per-function -- Reconcile the effective page settings.
export function checkDrawing(page: Page, base: Settings) {
  const s = page.local ?? base;
  const { n, rows } = page;
  const box = geometry(s, n);
  const inner = s.duplex ? isLeft(s, n) : s.rtl;
  const expected = pt(s.inner + s.gutter);
  const inset = (inner ? box.w - box.width - box.x : box.x) - box.bleed;
  if (Math.abs(inset - expected) > 0.001) throw Error(`Check mirrored margins on page ${n}.`);
  const style = page.dedicated ? openingSettings(s) : s;
  const marks = draw(page, s, box);
  const words = rows.flatMap((row) => row.cells.map((c) => c.word));
  const ar = marks.filter((m) => m[0] === 'ar');
  const markers = marks.filter((m) => m[0] === 'number');
  const prayers = marks.filter((m) => m[0] === 'bismillah');
  const titles = marks.filter((m) => m[0] === 'surah');
  const starts = rows.filter((r) => opening(first(r)));
  const bands = starts.filter((r) => hasBismillah(first(r)));
  if (
    words.length !== ar.length ||
    words.some((word, i) => word.ar !== ar[i][4]) ||
    markers.length !== (s.markers ? words.filter((w) => w.end).length : 0) ||
    prayers.length !== (style.bismillah ? bands.length : 0) ||
    titles.length !== (style.headers ? starts.length : 0) ||
    titles.some((m, i) => m[5] !== first(starts[i]).c || m[2] >= box.y + starts[i].y) ||
    prayers.some((m, i) => m[2] + m[3] / 2 > box.y + bands[i].y) ||
    marks.some(([, x, y]) => !Number.isFinite(x + y) || x < 0 || x > box.w || y < 0 || y > box.h)
  ) {
    throw Error(
      `Page ${n} has an invalid word, marker or opening. Review typography and page size.`,
    );
  }
  return marks;
}
export async function inspect(pages: Page[], s: Settings, job: Job) {
  if (!pages.length) throw Error('No generated pages. Refresh the preview first.');
  const parser = new DOMParser();
  let count = 0;
  for (let i = 0; i < pages.length; i += 1) {
    job.signal.throwIfAborted();
    const page = pages[i];
    const marks = checkDrawing(page, s);
    count += marks.filter((m) => m[0] === 'ar').length;
    const xml = svg(marks, page.local ?? s, page.n);
    if (parser.parseFromString(xml, 'image/svg+xml').querySelector('parsererror')) {
      throw Error(`Invalid SVG on page ${page.n}. Check page elements.`);
    }
    if (i % 12 === 0) {
      job.progress(`Checking drawings · ${i + 1} of ${pages.length}`);
      // eslint-disable-next-line no-await-in-loop -- Yield between batches.
      await pause();
    }
  }
  return count;
}
