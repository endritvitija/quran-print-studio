# Quran Print Studio

Use Node 18 and Yarn Classic from the repository root. The Next.js server must be able to start the
matching Playwright Chromium binary.

```sh
yarn install --frozen-lockfile
yarn playwright install chromium
yarn dev
```

Open [the studio](http://localhost:3000/) in Chromium. The same editor is available at
`/print-studio`. The selected settings and named presets stay in this browser's local storage. Use
**Presets → JSON** to transfer them between devices.

## Compose and export

1. Choose a preset. The preview opens in **Facing** view with the first six newly composed pages.
   The preview menu also offers twelve pages, a surah, a starting ayah, a continuous range or exact
   generated pages. A surah or ayah selection starts a new layout at page 1. Generated pages retain
   full-book placement, numbering and parity.
2. Use **Book settings** on the left for typography, labels and layout. **Page settings** on the
   right contains **Document**, **Margins** and **Spacing**. All three start collapsed. Open them
   independently or use **Expand all** and **Collapse all**. The two panel buttons beside the studio
   title show or hide each panel. On smaller screens, open one panel at a time. Type uses points.
   Traditional spacing uses the document unit. Other layouts use points for spacing. Line heights
   are multipliers. A side-specific opening may insert an intentional blank. The extra binding
   gutter is inside the trim and outside the text area. The inner margin plus the gutter must exceed
   the outer margin. **Facing** pairs the first two pages of the preview, then the next two, and so
   on. With right-to-left binding, page 1 appears on the right and page 2 on the left. Mirrored
   margins face the center of each preview pair. PDF export keeps the physical binding sides.
3. Use **Optimize layout** for a comparison. It tries a bounded set of alternatives. Typeface sizes
   and margins can only decrease with permission. Smart estimates sample nine sections including
   long verses and short surahs. Target mode paginates the candidates fully. Counts are estimates
   until marked exact.
4. Choose **Calculate exact page count** to check the complete Quran. The status bar opens
   statistics and validation details. Only visible pages and nearby scroll buffers mount. Guide
   overlays and zoom affect the screen only.
5. Choose **Export PDF** and confirm the scope. The preview defaults to six pages but the default
   export includes the complete Quran. Both quality options preserve vector text. Compact mode
   compresses PDF objects. Print at actual size with extra browser/printer scaling disabled. When
   bleed is enabled the trim box specifies the finished book size.

## Adjust margins on the page

Move the pointer onto the paper to see its boundaries. Drag a line to adjust a margin, header,
footer or binding gutter. The four corner handles adjust two margins together. A blue band at the
spine marks the gutter when its value is above zero. The adjacent inner guide changes only the inner
margin. The dashed header and footer guides follow the content area, including the reserved label
gaps. Moving them leaves the top and bottom margins unchanged.

- The ruler button opens **Page guides**. Choose **Auto**, **Always visible** or **Hidden**. Press
  **G** outside a field to cycle through the three modes. Guide preferences stay in this browser.
  **Lock guides** leaves the sidebar available. **Reset margins** restores the selected preset's
  four margins and gutter in one edit.
- Focus a field under **Margins** to highlight its guide in blue on each preview page. The
  measurement follows your edits until focus leaves the field. **Bleed** highlights the trim
  boundary. The **Hidden** guide setting also hides these highlights.
- Drag in 0.5 mm steps. Hold **Alt/Option** for 0.1 mm or **Shift** for 1 mm. Turn off snapping for
  0.1 mm by default. Measurements on the paper use millimeters in every document unit.
- Double-click a guide or focus it and press **Enter** to type a measurement. Arrow keys adjust a
  focused guide. Press **Escape** to cancel. **Ctrl/Cmd+Z** undoes one drag, including a corner
  resize. Add **Shift** to redo it.
- The visible sheets show a provisional layout during a drag. Release to recalculate pagination and
  validate the book. If the new measurements cannot accommodate the text, the studio restores the
  previous settings. Guides and handles never appear in the PDF.

## Smart Pagination

Open **Smart Pagination** in **Book settings**. The default **Balanced** mode allows a 2% increase.
**Strict** keeps the original page count or fewer. **Readability** favors complete ayahs more
strongly and allows up to 5%. Editing **Maximum Page Increase** selects **Custom**. The limit rounds
down to whole pages. For example, a 49-page selection has no extra pages in Balanced mode.

The studio first lays out the requested content with your existing settings and checks the source
and page geometry. It measures each ayah and complete surah, then compares nearby page breaks in
overlapping windows. It can rewrap Albanian at spaces, move whole word pairs, and reduce gaps
uniformly across a page. It first tries to preserve the page count, ranks larger improvements across
the book, then checks whether it can recover a page. Original Mushaf and strict Fixed lines keep
their prescribed layout. Intentional openings, blanks and binding sides stay in place.

- The default preview loads the opening text and fonts for six pages, with a small lookahead to
  balance the last page. The twelve-page option works the same way. Statistics cover the preview.
  **Calculate exact page count** and full PDF export check the entire book. Page breaks can change
  when Smart Pagination applies the page budget across the complete Quran.
- **Advanced** sets how many rows and pages to reconsider and the preferred continuation length. The
  search starts with five nearby rows and can retry unresolved breaks with up to ten. The
  short-surah threshold measures the fraction of one usable page including the opening.
- With **Smart** alignment, the final pass balances neighboring rows within each surah on a page. It
  favors complete short ayahs and avoids a lone word at either side of a line break when space
  permits. It keeps page boundaries fixed. The split counts in **Validation** refer to page breaks.
- When only one or two rows of a continuing surah fit below its heading, **Adaptive Horizontal
  Spacing** distributes the word pairs across the text width. These gaps can exceed the usual
  maximum. Lock spacing to keep the normal limit. Surah closing lines remain centered.
- Adaptive spacing limits use millimeters. If a preferred gap is already smaller, it stays at its
  configured size. Existing spacing and wrapping locks take precedence. Page breaks never change
  type size, margins or paper size. The font and margin locks also apply to **Optimize layout**.
- **Book statistics** and **Validation** compare the baseline and final pages, split ayahs,
  short-surah splits and orphan rows. Page fill includes dedicated openings and the last page.
  Select a warning to inspect a continuation. A long ayah may still need multiple pages.
- Preset JSON includes the settings under `pagination`. Its `weights` object holds scoring costs,
  four ascending ayah height thresholds ending at 1, and five ayah split penalties. These costs
  cannot override content validation or the page limit. **Reset to Recommended Settings** resets
  only the pagination section.

## Opening pages

**Layout → Separate opening pages** is on by default. When the book starts at 1:1, the first page
contains El-Fatiha and the second contains El-Bekare 1–5. Both passages are centered vertically.
Normal layout resumes at 2:6 on page 3. Side-specific surah starts apply after these pages.

With **Smart** or **Center** alignment, El-Fatiha uses seven centered rows and El-Bekare uses six.
The rows widen toward the middle and taper at the bottom. **Adaptive Horizontal Spacing** can widen
gaps on these two pages to preserve the rounded shape. Lock word spacing to keep the normal maximum.
If the opening cannot fit the paper or row limit, the studio reflows it within its page. Choose
**Right** for the regular right-aligned layout.

**Smart** alignment also centers the last line of every surah. The Arabic words, translations and
ayah marker stay together, even when several surahs share a page.

Turn the option off for continuous flow. Selections starting later than 1:1 keep their usual layout.
Original Mushaf already uses these page boundaries and keeps its source lines.

## Traditional Compact Mushaf

Choose **B5 — Traditional Word-by-Word** in the preset menu. **El-Bekare · 2:17–24** opens the
reference passage. **First six pages** returns to the book. To use your current paper and type
sizes, select **Layout → Traditional Compact Mushaf** instead.

- [First six physical pages](../exports/print-studio/Traditional-six.pdf)
- [Plain opening page](../exports/print-studio/Traditional-plain.png)
- [El-Bekare 2:17–24](../exports/print-studio/Traditional-2-17-24.pdf)
- [Preview screenshot](../exports/print-studio/Traditional-reference.png)
- [Measured comparison](../exports/print-studio/Traditional-comparison.png)

**Traditional style** controls the word palette, verse markers, vector frame, separators and row
limit. **Spacing** sets the gap between rows around each rule. The rule thickness is reserved
separately. The default **Quran border** fits
[quran-border.svg](../exports/print-studio/quran-border.svg) inside the existing margins. Allow at
least 6 mm per side. Saved floral and geometric frames use the new design.

Open **Book labels** to select a surah or xhuz and edit its printed name throughout the book. Clear
the field to restore its original name. **Starting page number** sets the number printed on the
first page. Generated ranges keep their book numbering. A reflowed selection starts at the chosen
number. Navigation, binding and range selection still use physical page positions.

The header lists each surah on the page once, in reading order on the left. The xhuz stays on the
right, including on mirrored pages. For example, **112. El-Ihlas — 113. El-Felek — 114. En-Nas**
appears opposite **Xhuzi 30**. Long lists wrap between names. The page number sits at the bottom.
The plain layout reserves an extra 2 mm below the running labels and 2 mm above the footer number
when shown. Labels embedded in the Quran border keep their original positions.

**Book elements → Surah headings** centers each opening on one line above the Bismillah where
applicable, as in **1. El-Fatiha (Hapja) — Mekke | الفاتحة**. The Albanian meaning and place of
revelation (Mekke or Medine) come from `data/chapters/sq.json`. The Arabic name uses
`sura_names.woff2`. Editing the transliteration leaves the meaning, place and Arabic name unchanged.
**Book elements** also lets you add Arabic names, surah numbers and ayah ranges in the running
header. For a plain page, set **Page frame** and **Separators** to **None** under **Traditional
style**.

The preset uses Uthmanic V2 at 17 pt and Source Serif 4 at 8 pt. Arabic header names use Naskh
because V2 is indexed by Quran word and page. The word index controls alternating colors across
pages and reflowed selections. The V2 data provides whole-word glyphs and no verified letter-level
Tajweed colors. Every visible ayah marker has a centered Latin number in parentheses, such as
**(7)**, underneath it in both the preview and PDF.

**Compare layouts** paginates both complete books with matched paper, margins, header and footer
allowances, fonts and sizes. It also tests row limits of 12 through 15 against automatic fitting.
The recommendation weighs page count, unused height and variation in rows per page. A limit that no
page can reach is excluded. The historical comparison below predates Smart Pagination. It used ISO
B5 with 15 mm inner, 9 mm outer and 10 mm top and bottom margins, a 7 mm header and no footer or
extra gutter.

| Layout      | Words per row | Rows per page | Words per page | Height used | Estimated pages | Exact pages |
| ----------- | ------------: | ------------: | -------------: | ----------: | --------------: | ----------: |
| Smart       |           9.3 |          11.5 |          107.1 |       98.6% |             749 |         723 |
| Traditional |          10.4 |          12.6 |          131.7 |       98.0% |             614 |         588 |

## Measured starting points

The bundled Playwright Chromium produced these full-book results with the default Balanced
pagination settings. Each run checked 77,429 Arabic and Albanian pairs and 6,236 ayah markers. The
numbers compare the same preset before and after Smart Pagination. Font rendering on other platforms
can change the results.

| Preset                        |     Pages | Split ayahs | Orphan rows | Short surah splits |
| ----------------------------- | --------: | ----------: | ----------: | -----------------: |
| B5 — Book Edition             | 799 → 799 |    645 → 13 |     384 → 0 |              2 → 0 |
| B5 — Traditional Word-by-Word | 589 → 589 |    512 → 16 |     336 → 0 |              0 → 0 |
| A4 — Balanced                 | 653 → 653 |     532 → 4 |     344 → 0 |              1 → 0 |
| A4 — Large Print              | 977 → 977 |    826 → 26 |     529 → 0 |              0 → 0 |
| B5 — Compact Edition          | 673 → 673 |    535 → 21 |     361 → 0 |              0 → 0 |

Fixed lines caps the number of rows. Strict mode reports an error when the requested rows exceed the
available height. End-of-content and forced surah breaks can produce shorter pages. Original Mushaf
preserves the source word lines and page boundaries. Its opening pages have substantial white space.
For a tested 604-page layout, select B5 Book Edition, switch to Custom at 310 × 430 mm, and choose
Original Mushaf. Many smaller formats cannot hold the original lines and translated text. Recheck
the exact count after changing fonts or platforms.

## Text and font provenance

- The API reads `albanian-wbw.json` from the project root. Each print word uses `arabisht` and
  `shqip` from the same record. IDs are surah, ayah and word number. The server checks the loaded
  records during preview and all 77,429 IDs and 6,236 verse lengths for the full book. Empty fields
  block rendering. No translation service runs at export.
- **Uthmanic V2** uses the King Fahad Complex V2 page fonts in WOFF2 format. The visible Arabic
  word, including any pause signs, is drawn with its original `code_v2` and source page. Ayah
  markers also use these fonts. Reflow never changes the glyph mapping.
- The [opening Bismillah](../exports/print-studio/Bismillah.svg) uses the same black as the Arabic
  text and scales proportionally in preview and PDF.
- The Arabic Unicode string from the JSON remains the accessibility label and the basis for
  comparison. Glyph codes in a V2 PDF are page-specific, so copying or searching Arabic can yield
  presentation codes. Select Naskh for Unicode Arabic typography. The two editions can differ in
  orthography and pause signs. Both use the same Albanian words.
- Source Serif 4 is the default for translations, headings and page labels. The first full
  pagination loads all 604 local V2 font files. Subsequent adjustments can reuse them.
- `data/print-v2.json` records the glyph runs for each source page in reading order, including verse
  markers. The line index encodes each source line as its line number multiplied by 100,000 plus the
  one-based position of the last word. Number markers follow their final word even when the source
  placed the marker on the next line. The numeric marker at 2:181 is tagged as a word by the CDN.
  The indexing script verifies its number explicitly.
- To rebuild metadata, save one response per chapter as `1.json` through `114.json` from
  `https://api.qurancdn.com/api/qdc/verses/by_chapter/{chapter}?words=true&per_page=all&mushaf=1&word_fields=location,line_number,page_number,code_v2,text_uthmani`.
  Run `node scripts/index-print-lines.js /path/to/responses` and format the three output files with
  Prettier. Normal operation needs no CDN calls.
- Noto Naskh covers the source combining marks. In the optional Hafs + Naskh setting, words
  containing U+06DF, U+06E3 or U+06EB use Naskh throughout the word. Hafs v18 renders these marks as
  spacing placeholders. The Latin Source Serif 4 variable file and its SIL OFL license are from
  `@fontsource-variable/source-serif-4@6.0.1`.

## Verification

```sh
yarn test src/components/PrintStudio
PRINT_FULL=1 yarn test:integration print-studio.spec.ts --project=chromium --workers=1 --reporter=list --output=/tmp/print-studio-tests
python3 -m venv /tmp/print-proof
/tmp/print-proof/bin/pip install pymupdf numpy pillow
/tmp/print-proof/bin/python scripts/check-print-preview.py /tmp/print-studio-tests
```

The full integration test checks every pair, marker count, source page and V2 glyph run in the
drawing batches. The Python check compares rasterized PDF pages 1–6 against preview screenshots and
checks paper dimensions and nonempty text on every B5 page. The PDF route uses a network-isolated
Chromium page and checks for system font fallback. The browser merges batches of up to 24 pages.
Memory for the merged PDF grows with book length. For deployment, include the data files, local
fonts, Chromium executable and its system dependencies. The renderer limits concurrent jobs per
process. Protect this resource-intensive route with the deployment's access and rate controls before
public use.

Use the exports as proofs. Arabic text extraction can reorder shaped glyphs and combining marks. The
checks establish consistency with the supplied text and layout, not independent scholarly
certification, publication rights, or PDF/X compliance. Have a qualified reviewer check the Arabic,
stop signs and Albanian translation and approve a physical proof before distribution.
