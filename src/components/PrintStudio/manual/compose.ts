/* eslint-disable no-nested-ternary, no-loop-func -- Synchronous reductions for measured wrapping. */
/* eslint-disable max-lines, react-func/max-lines-per-function -- One measured page, from source blocks to validated rows. */
import { composeBlocks, position, Row } from '../engine/compose';
import { headerMeter, runningHeader } from '../engine/header';
import { block, canvasMeasure, Measure, wraps } from '../engine/measure';
import { verseCaption } from '../engine/metrics';
import { first, intro, openingSettings, Page, Placed, composeOpening } from '../engine/paginate';
import { checkDrawing } from '../engine/preflight';
import { checkSettings, compact, geometry, pt, separator, Settings } from '../engine/settings';
import type { Word } from '../engine/source';
import { validate } from '../engine/validate';

import { ayah, clean, mm, Manual, Patch, RowStyle, Snapshot, Style, WordStyle } from './model';

const cache = new WeakMap<Measure, Map<string, ReturnType<typeof wraps>>>();
function variants(word: Word, meter: Measure, width: number) {
  const entries = cache.get(meter) ?? new Map();
  cache.set(meter, entries);
  const key = `${word.id}:${word.sq}:${width}`;
  if (!entries.has(key)) entries.set(key, wraps(word.sq, meter, width));
  return entries.get(key)! as ReturnType<typeof wraps>;
}
const split = (text: string, cuts: number[]) => {
  const parts = text.split(' ');
  const stops = [0, ...cuts, parts.length];
  return stops.slice(1).map((stop, i) => {
    if (!Number.isInteger(stop) || stop <= stops[i] || stop > parts.length) {
      throw Error('Choose breaks between existing translation words.');
    }
    return parts.slice(stops[i], stop).join(' ');
  });
};
export function freeze(page: Page, base: Settings): Snapshot {
  const style = { ...clean(page.local ?? base), ...page.spacing };
  return {
    style,
    used: page.used,
    dedicated: page.dedicated,
    rows: page.rows.map(({ y, baseline, translationY, advance, height, used }) => ({
      y,
      baseline,
      translationY,
      advance,
      height,
      used,
    })),
    cells: page.rows.map((r) =>
      r.cells.map((c) => [
        c.x,
        c.width,
        c.marker,
        ...c.lines.slice(0, -1).map((line) => line.split(' ').length),
      ]),
    ),
  };
}
function thaw(snapshot: Snapshot, words: Word[], s: Settings, meter: Measure): Placed[] {
  let index = 0;
  return snapshot.rows.map((row, i) => ({
    ...row,
    cells: snapshot.cells[i].map(([x, width, marker, ...parts]) => {
      const word = words[index];
      index += 1;
      let count = 0;
      const lines = split(
        word.sq,
        parts.map((n) => {
          count += n;
          return count;
        }),
      );
      const caption = marker ? verseCaption(word.v, marker, s, meter) : undefined;
      return { word, x, width, marker, lines, caption };
    }),
  }));
}
function manualBlock(w: Word, s: Settings, meter: Measure, width: number, v: WordStyle) {
  const b = block(w, s, meter, width);
  const extra = (v.before ?? 0) + (v.after ?? 0);
  if (
    [v.before, v.after, v.width].some(
      (value) => value !== undefined && (!Number.isFinite(value) || value < 0),
    ) ||
    v.width === 0
  ) {
    throw Error('Use positive widths and nonnegative word spacing.');
  }
  if (v.cuts?.length || v.lines || v.width) {
    const pad = compact(s) ? 0.4 : 2;
    const options = variants(w, meter, v.width ?? s.wrap);
    let list = options;
    if (v.cuts?.length) {
      const lines = split(w.sq, v.cuts);
      list = [{ lines, width: Math.max(...lines.map((l) => meter(l).width)) }];
    } else if (v.lines) list = [options[Math.min(options.length, v.lines) - 1]];
    b.variants = list
      .filter((o) => !v.width || o.width <= v.width)
      .map((o) => ({ ...o, width: Math.max(o.width, b.ink.width) + pad + b.marker }))
      .filter((o) => o.width + extra <= width);
    if (!b.variants.length) {
      throw Error(
        `The translation at ${w.id} cannot fit that width. Increase its maximum width or reset wrapping.`,
      );
    }
  }
  if (extra) b.variants = b.variants.map((o) => ({ ...o, width: o.width + extra }));
  return b;
}
function rowStyle(s: Settings, r?: RowStyle) {
  const gap = r?.gap;
  if (gap !== undefined && (!Number.isFinite(gap) || gap < 1)) {
    throw Error('Word spacing must be at least 1 pt.');
  }
  return {
    ...s,
    justify: r?.align ?? s.justify,
    ...(gap === undefined ? {} : { minGap: gap, maxGap: gap, preferredGap: gap }),
  };
}
function composeLines(
  words: Word[],
  s: Settings,
  m: Manual,
  width: number,
  meter: Measure,
  template?: Page,
) {
  const rows: Row[] = [];
  const original = new Map(template?.rows.map((r) => [first(r).index, r]));
  for (let i = 0; i < words.length; ) {
    const w = words[i];
    const r = m.rows[w.index];
    const old = original.get(w.index);
    let j = i + 1;
    while (
      j < words.length &&
      words[j].c === w.c &&
      !m.breaks[words[j].index] &&
      !m.rows[words[j].index] &&
      (!r || words[j].index <= r.end) &&
      (r || !old || j < i + old.cells.length)
    ) {
      j += 1;
    }
    if (r && words[j - 1].index !== r.end) {
      throw Error(`A break crosses the row at ${w.id}. Reset or unlock the row first.`);
    }
    const batch = words.slice(i, j);
    const style = rowStyle(s, r);
    if (m.words[w.index]?.width || m.ayahs[ayah(w)]?.width) {
      style.wrap = m.words[w.index]?.width ?? m.ayahs[ayah(w)]!.width!;
    }
    const blocks = batch.map((word) =>
      manualBlock(word, style, meter, width, {
        width: m.ayahs[ayah(word)]?.width,
        ...m.words[word.index],
      }),
    );
    let placed: Row[];
    if (r) {
      const need =
        blocks.reduce((sum, b) => sum + b.variants.at(-1)!.width, 0) +
        (blocks.length - 1) * style.minGap;
      if (need > width + 0.001) {
        throw Error(
          `Row ${w.id} needs ${mm(
            need - width,
          )} mm more width. Reduce word spacing or split this row.`,
        );
      }
      let depth = Math.max(...blocks.map((b) => b.variants[0].lines.length));
      while (
        blocks.reduce(
          (sum, b) => sum + b.variants.filter((v) => v.lines.length <= depth).at(-1)!.width,
          0,
        ) +
          (blocks.length - 1) * style.minGap >
        width + 0.001
      ) {
        depth += 1;
      }
      placed = [position(blocks, depth, style, width, meter, true)];
    } else {
      placed = composeBlocks(
        blocks,
        { ...style, mode: style.mode === 'Original Mushaf' ? 'Smart' : style.mode },
        width,
        meter,
      );
    }
    placed.forEach((line) => {
      const tail = line.cells.at(-1)!;
      const center =
        style.justify === 'Smart' &&
        tail.word.end &&
        tail.word.index === words[j - 1].index &&
        j < words.length &&
        words[j].c !== w.c
          ? (width - line.used) / 2 - tail.x
          : 0;
      line.cells.forEach((c) => {
        const opt = m.words[c.word.index];
        Object.assign(c, {
          x: c.x + center + (opt?.after ?? 0),
          width: c.width - (opt?.before ?? 0) - (opt?.after ?? 0),
        });
      });
      rows.push(line);
    });
    i = j;
  }
  return rows;
}
export function styleOf(base: Settings, style: Style) {
  const { vertical, offset, maxStretch, contentWidth, contentHeight, ...patch } = style;
  if (
    vertical &&
    !['Natural', 'Top', 'Bottom', 'Center', 'Custom', 'Even', 'Smart'].includes(vertical)
  ) {
    throw Error('Invalid vertical alignment.');
  }
  const s = { ...clean(base), ...patch };
  const box = geometry(s);
  if (contentWidth !== undefined) {
    const delta = (mm(box.width) - contentWidth) / 2;
    s.inner += delta;
    s.outer += delta;
  }
  if (contentHeight !== undefined) s.bottom += mm(box.height) - contentHeight;
  if (
    [offset, maxStretch, contentWidth, contentHeight].some(
      (v) => v !== undefined && (!Number.isFinite(v) || v < 0),
    )
  ) {
    throw Error('Check content size and alignment.');
  }
  checkSettings(s);
  return s;
}
export function spaceOf(page: Page, k: number, s: Settings) {
  const row = page.rows[k];
  const prev = page.rows[k - 1];
  return (
    row.y -
    (prev ? prev.y + prev.height + separator(s) : page.header?.extra ?? 0) -
    intro(page.dedicated ? openingSettings(s) : s, first(row))
  );
}
function arrange(
  rows: Row[],
  s: Settings,
  style: Style,
  m: Manual,
  extra: number,
  n: number,
  dedicated: boolean,
  template?: Page,
) {
  const box = geometry(s);
  const width = dedicated ? (box.width * s.openingWidth) / 100 : box.width;
  const dx = (box.width - width) * ({ Left: 0, Center: 0.5, Right: 1 }[s.openingHorizontal] ?? 0);
  let used = extra;
  const eligible = new Set<number>();
  const placed = rows.map((row, k) => {
    const w = first(row);
    const here = m.rows[w.index];
    const prior = k ? m.rows[first(rows[k - 1]).index] : undefined;
    const inherited =
      k &&
      template &&
      !dedicated &&
      style.space === undefined &&
      style.vertical === undefined &&
      template.rows[k] &&
      first(template.rows[k]).index === w.index
        ? spaceOf(template, k, { ...(template.local ?? s), ...template.spacing })
        : s.space;
    const gap = here?.above ?? prior?.below ?? (k ? inherited : 0);
    if (gap < 0 || !Number.isFinite(gap)) throw Error('A row gap cannot be negative.');
    if (
      k &&
      !here?.locked &&
      !prior?.locked &&
      here?.above === undefined &&
      prior?.below === undefined &&
      !intro(s, w)
    ) {
      eligible.add(k);
    }
    const y = used + gap + (k ? separator(s) : 0) + intro(s, w);
    used = y + row.height;
    return { ...row, y, cells: dx ? row.cells.map((c) => ({ ...c, x: c.x + dx })) : row.cells };
  });
  used += m.rows[first(rows.at(-1)!).index]?.below ?? 0;
  const mode = style.vertical ?? (dedicated ? s.openingVertical : 'Natural');
  const free = box.height - used;
  const offset =
    mode === 'Custom'
      ? style.offset ?? s.openingOffset
      : mode === 'Center'
      ? free / 2
      : mode === 'Bottom'
      ? free
      : 0;
  if (free < -0.001 || offset > free + 0.001) {
    throw Error(
      `Page ${n} needs ${mm(Math.max(-free, offset - free))} mm more height. Required ${mm(
        used + Math.max(0, offset),
      )} mm · available ${mm(box.height)} mm. Reduce spacing or expand reflow.`,
    );
  }
  const cap = style.maxStretch ?? pt(1.5);
  const add =
    eligible.size && ['Even', 'Smart'].includes(mode)
      ? Math.min(cap, free / eligible.size, mode === 'Smart' ? s.space * 0.6 : Infinity)
      : 0;
  let shift = offset;
  placed.forEach((row, k) => {
    if (eligible.has(k)) shift += add;
    Object.assign(row, { y: row.y + shift });
  });
  return { rows: placed, used: used + shift };
}
export function composePage(
  words: Word[],
  base: Settings,
  m: Manual,
  p: Patch,
  n: number,
  template?: Page,
): Page {
  const style = { ...m.chapters[words[0].c], ...p.style };
  const { frozen } = p;
  if (
    frozen &&
    [
      'width',
      'height',
      'landscape',
      'rtl',
      'duplex',
      'bleed',
      'format',
      'arabic',
      'latin',
      'mode',
      'gutter',
    ].some((k) => frozen.style[k as keyof Settings] !== base[k as keyof Settings])
  ) {
    throw Error(
      `Page ${n} is locked to another format, binding or typeface. Undo the global change or unlock it.`,
    );
  }
  const local = frozen ? clean(frozen.style) : styleOf({ ...base, ...template?.spacing }, style);
  if (style.preferredGap !== undefined && !compact(local)) {
    if (style.preferredGap > local.maxGap) {
      throw Error('Preferred spacing exceeds the maximum word gap.');
    }
    local.minGap = Math.max(local.minGap, style.preferredGap);
  }
  checkSettings(local);
  const dedicated = !!(frozen?.dedicated ?? p.dedicated);
  const s = dedicated ? openingSettings(local) : local;
  const meter = canvasMeasure(s);
  const { width: area } = geometry(s);
  const width = dedicated ? (area * s.openingWidth) / 100 : area;
  const custom = words.some(
    (w) => m.words[w.index] || m.breaks[w.index] || m.rows[w.index] || m.ayahs[ayah(w)]?.width,
  );
  const horizontal = [
    'size',
    'translation',
    'inner',
    'outer',
    'contentWidth',
    'minGap',
    'preferredGap',
    'maxGap',
    'wrap',
    'justify',
    'rows',
  ];
  const preserve =
    template &&
    !p.recompose &&
    !horizontal.some((k) => k in style) &&
    !words.some((w) => m.words[w.index]?.width || m.ayahs[ayah(w)]?.width);
  const verticalOnly =
    template &&
    words.every((w) => {
      const r = m.rows[w.index];
      if (m.words[w.index] || m.breaks[w.index] || m.ayahs[ayah(w)]?.width) return false;
      return (
        !r ||
        (!r.align &&
          r.gap === undefined &&
          template.rows.some(
            (v) => first(v).index === w.index && v.cells.at(-1)!.word.index === r.end,
          ))
      );
    });
  const reuse = preserve && verticalOnly && !['line', 'leading', 'gap'].some((k) => k in style);
  let batch: Row[];
  if (frozen) batch = thaw(frozen, words, s, meter);
  else if (reuse) batch = template.rows;
  else if (dedicated && !custom && !p.recompose) {
    batch = composeOpening(words, s, meter, headerMeter(s));
  } else {
    batch = composeLines(words, s, m, width, meter, preserve && !dedicated ? template : undefined);
  }
  if (!frozen && style.rows && batch.length > style.rows) {
    throw Error(
      `Page ${n} requires ${batch.length} rows. Increase the preferred row count or adjust wrapping.`,
    );
  }
  const header = runningHeader(batch, local, n, headerMeter(local));
  const intact = reuse && !custom && Object.keys(style).length === 0;
  if (reuse && dedicated && s.openingWidth !== 100) {
    const dx = (area - width) * ({ Left: 0, Center: 0.5, Right: 1 }[s.openingHorizontal] ?? 0);
    batch = batch.map((row) => ({ ...row, cells: row.cells.map((c) => ({ ...c, x: c.x - dx })) }));
  }
  const layout = frozen
    ? { rows: batch as Placed[], used: frozen.used }
    : intact
    ? { rows: template.rows, used: template.used }
    : arrange(batch, s, style, m, header.extra, n, dedicated, reuse ? template : undefined);
  const page = { ...layout, n, header, dedicated, local, blank: false, manual: true };
  validate([page], words, local, meter, true, n);
  checkDrawing(page, local);
  return page;
}
