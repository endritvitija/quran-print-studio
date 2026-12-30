/* eslint-disable i18next/no-literal-string -- Print Studio uses English controls. */
import type { PaginationReport } from './engine/smart';

export default function PaginationStats({ report }: { report: PaginationReport }) {
  const { before, after, baselinePages, maximumPages, utilization, fallback, repair } = report;
  const bands = [0, 0, 0, 0, 0];
  utilization.forEach((fill) => {
    bands[[0.95, 0.9, 0.85, 0.8].filter((threshold) => fill < threshold).length] += 1;
  });
  return (
    <>
      <strong>Smart Pagination</strong>
      <p>
        Baseline {baselinePages} pages · Final {utilization.length} · Limit {maximumPages}
      </p>
      <p>
        Split ayahs {before.splits} → {after.splits} · Orphan rows {before.orphans} →{' '}
        {after.orphans}
      </p>
      <p>
        Short surah splits {before.shortSplits} → {after.shortSplits} · Surah endings{' '}
        {before.surahEndings} → {after.surahEndings}
      </p>
      <p>Page fill, including opening and final pages</p>
      <p>
        95–100% · {bands[0]} / 90–95% · {bands[1]} / 85–90% · {bands[2]} / 80–85% · {bands[3]} /
        Below 80% · {bands[4]}
      </p>
      {repair && <p>{repair}</p>}
      {fallback && <p>Kept the last valid layout. {fallback}</p>}
    </>
  );
}
