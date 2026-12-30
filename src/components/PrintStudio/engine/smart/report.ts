import { first, Page } from '../paginate';
import type { Issue } from '../validate';

import { endOf, Metrics } from './measurements';
import { quality, Quality } from './quality';

export interface PaginationReport {
  baselinePages: number;
  maximumPages: number;
  boundaries: (number | null)[];
  before: Quality;
  after: Quality;
  fallback?: string;
  repair?: string;
  utilization: number[];
}
export function exceptions(pages: Page[], m: Metrics): Issue[] {
  const issues: Issue[] = [];
  pages.forEach((page) => {
    if (page.blank) return;
    const q = quality(page, m);
    const w = q.orphans ? first(page.rows[0]) : m.at(endOf(page) - 1)!;
    const message = [];
    if (q.orphans) message.push('Short continuation at the top.');
    if (q.splits) {
      const tail = m.at(endOf(page) - 1)!;
      message.push(`Ayah ${tail.c}:${tail.v} continues on the next page.`);
    }
    if (q.shortSplits) message.push('Short surah spans pages.');
    if (message.length) issues.push({ n: page.n, id: w.id, message: message.join(' ') });
  });
  return issues;
}
