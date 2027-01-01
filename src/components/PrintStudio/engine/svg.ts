import bismillah from '../../../../exports/print-studio/Bismillah.svg?raw';

import type { Mark } from './drawing';
import { arabicSurahName, surahGlyph } from './labels';
import { family, arabicFace } from './measure';
import { divider, frame, ink } from './ornament';
import { compact, geometry, Settings } from './settings';
import { surahCalligraphy } from './surahCalligraphy';
import { pageFace, pageFile, v2 } from './v2';

const escapeText = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const num = (n: number) => {
  if (!Number.isFinite(n) || n < 0 || n > 2200) {
    throw Error('Invalid print coordinate. Check page settings.');
  }
  return +n.toFixed(4);
};
// Both destinations use only these primitives. Never accept client HTML, URLs or styles.
export default function svg(marks: Mark[], s: Settings, page = 1) {
  const { w, h, width } = geometry(s);
  const classic = compact(s);
  const black = classic ? ink(s) : '#101010';
  let allowFrame = classic && s.frame !== 'None';
  const color = (value: string) => (classic && value === '#101010' ? black : value);
  const content = marks
    .map(([kind, left, top, value, text, sourcePage, glyph, index]) => {
      const x = num(left);
      const y = num(top);
      const size = num(value);
      let marker = '#222';
      if (classic) marker = s.markerStyle === 'Black' ? '#171717' : '#80602D';
      if (kind === 'bismillah') {
        // The SVG viewBox scales the calligraphy uniformly within the opening.
        return bismillah.replace(
          '<svg ',
          `<svg x="${x - width / 2}" y="${
            y - size / 2
          }" width="${width}" height="${size}" fill="${black}" `,
        );
      }
      if (kind === 'frame') {
        if (!allowFrame) throw Error('Unexpected page frame.');
        allowFrame = false;
        return frame(s, x, y, size, num(Number(text)), page);
      }
      if (kind === 'divider') return divider(s, x, y, size);
      if (kind === 'ring') {
        return `<circle cx="${x}" cy="${y}" r="${size}" fill="none" stroke="${marker}" stroke-width=".65"/>`;
      }
      if (kind === 'box') {
        return `<rect x="${x}" y="${y}" width="${size}" height="${num(
          Number(text),
        )}" fill="none" stroke="${
          s.borderInk === '#777777' ? '#777' : s.borderInk
        }" stroke-width="${s.borderWeight === 0.45 ? '.45' : s.borderWeight}"/>`;
      }
      if (
        !['ar', 'sq', 'number', 'label', 'title', 'verse', 'borderLabel', 'surah'].includes(kind)
      ) {
        throw Error('Invalid drawing command.');
      }
      if (size > 60 || typeof text !== 'string' || text.length > 200) {
        throw Error('Invalid text run.');
      }
      if (kind === 'surah') {
        const chapter = sourcePage ?? 0;
        const name = surahGlyph(chapter);
        const { arabicSize, dy, overhang } = surahCalligraphy(chapter, size, s.size);
        const center = num(x - overhang / 2);
        if (!s.titleArabic) {
          return `<text x="${x}" y="${y}" direction="ltr" fill="${color(
            s.headingInk,
          )}" font-family="${family(s.latin)}" font-size="${size}" font-weight="${
            s.titleWeight
          }">${escapeText(text)}</text>`;
        }
        return `<text x="${center}" y="${y}" direction="ltr" fill="${color(
          s.headingInk,
        )}" font-family="${family(s.latin)}" font-weight="${
          s.titleWeight
        }" font-size="${size}"><tspan>${escapeText(text)}</tspan><tspan dx="${
          size * 0.13
        }" font-size="${size * 1.35}" font-weight="250" aria-hidden="true">|</tspan><tspan dx="${
          size * 0.13
        }" dy="${num(dy)}" font-family="${family(
          'SurahNames',
        )}" font-weight="400" font-size="${arabicSize}" role="img" aria-label="${arabicSurahName(
          chapter,
        )}">${name}</tspan></text>`;
      }
      const ar = kind === 'ar' || kind === 'number' || kind === 'title';
      const encoded = ar && kind !== 'title' && s.arabic === v2;
      let face = family(s.latin);
      if (encoded) {
        if (!sourcePage || typeof glyph !== 'string' || !/^([\uFC41-\uFDFF] ?){1,4}$/.test(glyph)) {
          throw Error('Missing V2 mapping.');
        }
        pageFile(sourcePage);
        face = `${family(pageFace(sourcePage))}, ${face}`;
      } else if (ar) face = family(kind !== 'ar' ? 'Naskh' : arabicFace(s, text));
      const label = encoded ? ` aria-label="${escapeText(text).replace(/"/g, '&quot;')}"` : '';
      let fill = kind === 'sq' ? s.color : black;
      if (classic) fill = ink(s, index);
      if (kind === 'number' && classic) fill = marker;
      if (kind === 'ar' && !classic) fill = s.arabicInk;
      if (kind === 'label') fill = color(y > h / 2 ? s.footerInk : s.headerInk);
      if ((kind === 'number' || kind === 'verse') && s.markerInk !== '#101010') fill = s.markerInk;
      if (kind === 'title') fill = '#80602D';
      if (kind === 'borderLabel') fill = '#51351f';
      const anchor =
        kind === 'sq' && s.translationAlign !== 'Center'
          ? ` text-anchor="${s.translationAlign === 'Left' ? 'start' : 'end'}"`
          : '';
      const weight = {
        borderLabel: 600,
        title: 400,
        verse: s.weight,
        ar: 400,
        number: 400,
        sq: s.weight,
        label: 600,
      }[kind];
      return `<text x="${x}" y="${y}" font-family="${face}"${label}${anchor} font-size="${size}" font-weight="${weight}" direction="${
        ar ? 'rtl' : 'ltr'
      }" fill="${fill}">${escapeText(encoded ? glyph! : text)}</text>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%" text-anchor="middle" text-rendering="geometricPrecision" xml:space="preserve">${content}</svg>`;
}
