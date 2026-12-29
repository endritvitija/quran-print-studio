import fs from 'fs';

import { names, RowData } from './source';

import counts from '@/data/print-verse-counts.json';

// Keep the full page and verse structure in unit tests without distributing the source text.
export default function testRows(): RowData[] {
  const file = 'albanian-wbw.json';
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));

  const rows: RowData[] = [];
  let verse = 0;
  names.forEach(({ versesCount }, chapter) => {
    for (let ayah = 1; ayah <= versesCount; ayah += 1) {
      for (let word = 1; word <= counts[verse]; word += 1) {
        rows.push({
          /* eslint-disable @typescript-eslint/naming-convention -- Match the source JSON keys. */
          surah_no: chapter + 1,
          ayah_no: ayah,
          word_no: word,
          /* eslint-enable @typescript-eslint/naming-convention */
          arabisht: `كلمة ${word}`,
          shqip: `test ${word} text`,
        });
      }
      verse += 1;
    }
  });
  return rows;
}
