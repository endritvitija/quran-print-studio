// Center the Latin capitals and the Arabic ink in the same heading band.
export const latinBaseline = 0.34;

export function surahCalligraphy(chapter: number, size: number, bodySize: number) {
  // Match the ayah type size, scaling down with the heading on narrow pages.
  const arabicSize = Math.min(bodySize, size * 1.35);
  const dy = arabicSize * 0.33 - size * latinBaseline;
  // In surah-name-v4 these three glyphs extend 239 units beyond the usual
  // side bearing. Center the visible pair without stretching the outlines.
  const overhang = [17, 98, 113].includes(chapter) ? (239 / 1024) * arabicSize : 0;
  return { arabicSize, dy, overhang };
}
