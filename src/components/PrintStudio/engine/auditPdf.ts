import { PDFDocument, PDFDict, PDFName } from 'pdf-lib';

export default function auditPdf(doc: PDFDocument, count: number, w: number, h: number) {
  const pages = doc.getPages();
  if (
    pages.length !== count ||
    pages.some((p) => Math.abs(p.getWidth() - w) > 0.01 || Math.abs(p.getHeight() - h) > 0.01)
  ) {
    throw Error('Final PDF dimensions or page count failed validation.');
  }
  let fonts = 0;
  doc.context.enumerateIndirectObjects().forEach(([, obj]) => {
    if (!(obj instanceof PDFDict)) return;
    if (obj.get(PDFName.of('Type')) !== PDFName.of('Font')) return;
    const type = obj.get(PDFName.of('Subtype'));
    if (type === PDFName.of('Type0')) return; // Descendant CID fonts are checked separately.
    if (type === PDFName.of('Type3')) {
      const glyphs = obj.lookup(PDFName.of('CharProcs'), PDFDict);
      if (!glyphs.keys().length) throw Error('Missing Type 3 glyph outlines.');
    } else {
      const descriptor = obj.lookup(PDFName.of('FontDescriptor'), PDFDict);
      if (!['FontFile', 'FontFile2', 'FontFile3'].some((k) => descriptor.lookup(PDFName.of(k)))) {
        throw Error('Missing embedded font program in generated PDF.');
      }
    }
    fonts += 1;
  });
  return fonts;
}
