import { createReadStream } from 'fs';
import { readFile } from 'fs/promises';
import path from 'path';

import type { NextApiRequest, NextApiResponse } from 'next';

import {
  readSource,
  Word,
  ref,
  range,
  total,
  RowData,
} from '@/components/PrintStudio/engine/source';
import lines from '@/data/print-lines.json';
import codes from '@/data/print-v2.json';
import counts from '@/data/print-verse-counts.json';

const file = path.join(process.cwd(), 'albanian-wbw.json');
let loaded: Promise<Word[]> | undefined;
const source = async () =>
  readSource(JSON.parse(await readFile(file, 'utf8')), lines, counts, codes);

async function opening(end: number) {
  // The source is a JSON array of flat word records. Stop after the last complete record
  // in the first chunk that covers the preview, without reading the remaining surahs.
  let text = '';
  // eslint-disable-next-line no-restricted-syntax -- Returning closes the file stream.
  for await (const chunk of createReadStream(file, { encoding: 'utf8' })) {
    text += chunk;
    const last = text.lastIndexOf('}');
    if (last >= 0) {
      const rows: RowData[] = JSON.parse(`${text.slice(0, last + 1)}]`);
      if (rows.length >= end) return readSource(rows.slice(0, end), lines, counts, codes, false);
    }
  }
  throw Error('Incomplete preview source. Check albanian-wbw.json.');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).end();
  const { from = range.from, to = range.to, offset = 0, limit = 3000 } = req.query;
  if (
    Number(limit) < 1 ||
    Number(limit) > 3000 ||
    ![from, to, offset, limit].every((v) => Number.isInteger(Number(v)) && Number(v) >= 0)
  ) {
    return res.status(400).end();
  }
  try {
    const end = Number(offset) + Number(limit);
    const fullRange = Number(from) === range.from && Number(to) === range.to;
    if (fullRange && !loaded && end < 3000) {
      const words = await opening(end);
      res.setHeader('Cache-Control', 'private, max-age=300');
      return res.json({ total, words: words.slice(Number(offset)) });
    }
    loaded = loaded || source();
    const all = await loaded;
    const words = fullRange
      ? all
      : all.filter((w) => ref(w) >= Number(from) && ref(w) <= Number(to));
    res.setHeader('Cache-Control', 'private, max-age=300');
    return res.json({ total: words.length, words: words.slice(Number(offset), end) });
  } catch (e) {
    loaded = undefined;
    return res.status(422).json({ error: (e as Error).message });
  }
}
