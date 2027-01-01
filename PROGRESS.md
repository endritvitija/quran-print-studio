# Print Studio redesign

- [x] 1. Repository and UI audit
- [x] 2. Design system
- [x] 3. Editor shell
- [x] 4. Interactive editing
- [x] 5. Navigation
- [x] 6. Publishing tools
- [x] 7. Project management
- [x] 8. Dark mode and polish
- [x] 9. Verification

## 1. Inventory and migration checklist

Baseline at 293e6ff28. The attachment contains a text brief only. Captured the live editor and six
rendered SVG sheets under /tmp/qps-redesign. Keep proof files outside the repository. No replacement
state library or typesetting engine.

- Preserve project-local quran-print-v1 presets, legacy upgrades, save, rename, duplicate, delete,
  reset, JSON import/export, undo and redo. Add explicit project history above the same store.
- Keep page size, format, orientation, units, binding, duplex, all four margins, gutter, bleed, head
  and foot, min/preferred/max gaps, row, translation and surah gaps in shared fields.
- Retain typefaces, sizes, leading, vertical alignment, weight, text color and wrap. Traditional
  style includes palette, ink pair, marker style, frame, divider color/weight, automatic and maximum
  rows. Retain custom surah/xhuz names, page origin, headings, Bismillah, markers, header details,
  footer numbers and border.
- Retain all four layout modes, justification, opening behavior, surah start, fixed row
  count/strictness, smart mode, budget, lookback, lookahead, thresholds, orphan and split
  preferences, compression floors, adaptive switches and locks. Retain optimizer objective, target,
  minima, reduction permissions and locks.
- Keep the six-page initial preview, reference passage, exact count, statistics, comparisons,
  warnings, page/ayah/surah ranges, both PDF qualities, cancellation and retry. Keep
  single/facing/continuous, fit/width/actual/manual zoom, fullscreen, paging, guide modes, locks,
  measurements, snapping, margin reset, line/corner keyboard and drag handling, G, Escape and
  Ctrl/Cmd Z with Shift for redo.
- Reuse SettingsPanel, Numeric, SmartPagination, Scope, useJob, Sheet, guides, book →
  compose/paginate → smart → validate → draw → SVG → Chromium → pdf-lib. Test shared content
  positions separately from overlays.
- Replace crowded toolbar, unrelated accordions, repeated counts and unused inspector space. Use the
  local Figtree UI font, indigo wordmark and gold icon. No standalone Inter or full gold wordmark
  found.

Baseline complete. All 21 Chromium tests passed including full export, source integrity, six-page
geometry and guide tests. Captures and PDFs in /tmp/qps-redesign/baseline and before.png. Created
this log. Remaining migration work tracked below.

## 2. Design system

Added \_tokens.scss and restyled Studio.module.scss. Centralized surface, ink, paper, typography,
button, focus and motion defaults. Stylelint passed and Chromium confirmed all six single-page SVGs
were byte-identical. Dark theme activation and responsive refinement follow in phase 8.

## 3. Editor shell

Added Toolbar, PagesPanel, navigation, Miniature, Inspector, workspace, preferences, projects and
\_shell. Updated index, SettingsPanel, Sidebar, Numeric, Preview and usePresets. Tabs retain
independent scroll. The inspector and layout panel share settings. Chromium at 1440 × 900 verified
opening and regular spreads, switching tabs, resizing, panel visibility and single-page navigation.
Switched to the existing development server after competing Next caches returned a temporary 404.
Replaced an unavailable icon. Project dialogs, selection and advanced actions follow.

## 4. Interactive editing

Added useSelection, useCanvas and guides/Rulers. Updated Preview, Sheet, PageGuides, Numeric,
SettingsPanel, engine settings, labels, header, paginate, validate, drawing and svg. Hit testing
uses the generated mark order and keeps selection and ruler nodes outside the printed SVG. Dedicated
opening pages use local settings. Existing guide transactions remain the source of drag updates.
Chromium selected Arabic and surah text, displayed rulers, changed opening alignment, undid it and
zoomed. Inspected four screenshots. Fixed title weight validation and verified exact equality of the
default six SVGs. The inspector intentionally applies supported changes book-wide. Traditional
ornament artwork retains its built-in palette.

## 5. Navigation

Added Commands and connected PagesPanel, Miniature, navigation, Scope and useJob. Search uses local
Albanian chapter and juz metadata and grows the preview for references outside its generated prefix.
Verified 2:5, the outline, palette focus on Translation size, keyboard rulers, and 2:255 on page 53
after generating 72 pages. Reviewed outline, command and search screenshots. Fixed an initial
context placement error. Page positions can change with different settings. Selecting a remote
reference can require calculating most of the book.

## 6. Publishing tools

Added engine/preflight, engine/auditPdf, Preflight and Optimization. Updated useJob, Scope, index
and engine/export. Added SVG reconciliation, scope checks, actual PDF count, dimensions and font
inspection, naming and page options, exact candidate calculations, synchronized affected-page
previews and review before applying. Existing source, metrics, page budget and Chromium font checks
remain active. Browser checked 479 preview words and exported six pages. Verified the generated PDF
again, including 14 embedded font resources. Corrected a false failure on Type 3 CharProcs. Reviewed
preflight, export and comparison screenshots and discarded an optimized candidate after comparing
799 and 745 measured pages. Validation covers the selected layout and this session’s generated file.
It cannot certify commercial compliance or verify the source against an external edition.

## 7. Project management

Added ProjectDialogs and finished projects and usePresets integration. Working settings are
validated before local autosave. Explicit Save creates a reset point. Snapshots include schema,
scope, source references and available statistics. Verified rename, create and duplicate version,
compare, Save as, reopen, reload, restore and Undo in Chromium. A fast reload initially lost label
changes. Moved validation acceptance and pagehide registration before paint. The prior failing
reload and PDF test passed. Renamed the dialog file to avoid a module name collision on macOS. Local
storage remains browser-specific and finite.

## 8. Dark mode and polish

Updated \_tokens, \_shell, Studio, Toolbar, Preview and Miniature. Integrated light, system and
charcoal themes with blue controls and a white wordmark, focus mode, shortcut hints, overflow
actions and keyboard-sized panels. Captured all eight requested desktop sizes, plus 840, 390 and 320
px. Inspected screenshots and measured header, controls, canvas and footer overflow. Fixed narrow
toolbar and status clipping and rechecked all widths. No horizontal overflow in those regions.
Mobile controls wrap and one sidebar opens at a time. Focus hides all editing overlays. The revised
dark mode brief supersedes the original navy palette. The repo had no standalone white wordmark. The
dark header uses a white CSS mask with the supplied indigo vector. The favicon is unchanged.

Added \_dark.scss and src/pages/\_document.tsx. The theme resolves before React loads, then tracks
the stored preference and system changes. A test with Next.js chunks blocked detected an escaped CSS
selector. Corrected it and verified the initial charcoal background with client bundles blocked,
persistence after reload, and live system switching. Reviewed the dark workspace, numeric focus,
guides, palette, menus, optimization, loading, preflight, export and traditional borders. Theme
changes produced no preview job status transitions. The six page SVGs remained byte-identical and
the two dark six-page PDFs matched baseline page boxes, drawing streams and rendered pixels.

## 9. Verification

Added tests/integration/print-editor.spec.ts. Updated print-guides.spec.ts, print-studio.spec.ts,
engine/opening.test.ts and the Playwright health check to use the editor route. Tested switching
themes before hydration, stored preferences, opening settings, navigation, inspection, history,
guide transactions and PDF checks. The first theme run exposed the startup selector issue above. One
PDF download timed out during that run. All 26 tests passed on a fresh Chromium run with
PRINT_FULL=1, including the guide export and complete Quran. All 86 unit tests passed. TypeScript,
Stylelint, git diff checks and yarn ai:check passed. ESLint found no errors and warned about native
dialogs and rendering generated SVGs or the inline theme script.

Compared five exports against the original editor, including the full 799-page B5 edition, both
six-page presets, a Traditional passage and a changed-margin sample. Page counts, boxes and
decompressed drawing streams matched across all 814 pages. A separate CoreGraphics comparison at 72
dpi found no changed pixels. Checked 77,429 Arabic and Albanian word pairs, glyph order and 6,236
markers. Full preflight found 0 errors and 13 existing ayah continuations to review. Inspected live
captures and verified all 48 local gallery images load in Chromium, including light and dark editor
controls, dialogs, proofs and viewport sizes. The gallery and comparison files are temporary review
artifacts under /tmp/qps-redesign.

No new runtime dependencies. PDF generation still needs the existing Chromium installation and font
assets. Settings and versions stay in the local browser. Further editorial review of continuations
and physical printer proofing remain outside automated checks.

# Manual page editing

- [x] 1. Architecture analysis
- [x] 2. Scoped layout overrides
- [x] 3. Direct manipulation
- [x] 4. Content redistribution
- [x] 5. Optimization and locks
- [x] 6. Review
- [x] 7. Persistence and export
- [ ] 8. Verification

## 1. Architecture

Inspected source, compose, paginate, book, smart, validate, drawing, SVG, PDF, useJob, project
storage, guide and preview lifecycles. The automatic Book remains the source for local transactions.
Use immutable Word.id and index with source fingerprints. Keep versioned editorial metadata in a
separate branch of project settings so undo, JSON and versions share transactions. Resolve the
branch before drawing. Keep private metadata out of PDF requests. Before changes the browser suite
passed all 26 tests and the engine passed 86 tests.

## 2–4. Local composition and editing

Implemented the versioned manual model, projection, measured composer and scoped controls in
manual/. Extended Page, settings, validation and book calculation to reuse automatic pages and check
each changed source interval. Added toolbar, inspector and separate overlays in Preview, Sheet and
Studio. Row and word moves change contiguous boundaries. Wrapped lines are rebuilt from immutable
translation tokens. The six new engine tests use all 77,429 real source words with a deterministic
measuring fixture. They include 2:282, 8 to 9, 109 to 110 and the closing Surahs. Corrected a
boundary constraint that prevented extending a row and fixed the test fixture to measure running
headers.

## 5–7. Protection, review and publishing

Added measured page candidates, content and layout protection, review fingerprints and anchored
private notes. Page filters and thumbnails reflect editorial status. Applied local settings to
drawings, thumbnails, preflight and PDF batches. The automatic optimizer evaluates actual layouts
when overrides exist. Tested optimization of a book with a locked page, local adjustment preview,
multi-page Undo, approval and reload. The PDF request omits the manual branch. Three Chromium tests
passed using the real typefaces. Inspected the dragging, review and optimization captures and
rendered the edited page PDF in PDFKit. The sample printed the amended 14 pt Arabic on B5 without
editorial artwork. The measured pull preview checks real neighboring layouts and includes available
and recoverable spacing.

## 8. Verification stopped on request

The six manual engine tests and three new browser tests passed before the final refinements.
Captured light and dark interactions, including validation errors. A locked page retained identical
SVG content on expanding to the 799-page book. The page 245 interaction ran into duplicate labels in
the automation after the change. Renamed the footer setting to distinguish it from page navigation.
The user asked to stop testing. Final edits and the full regression suite remain unverified. Local
persistence depends on browser storage. Surah style inheritance uses the first word on each page. To
preserve corrected boundaries, selections cutting through an anchored page require a broader range.

## 9. Auto-Fix Page

The preview corner and Properties sidebar now open a measured page proposal. The editor compares
local spacing and line breaks, validates the drawing and preserves source order before showing an
alternative. A separate preview and checkbox are required for a change to a neighboring page.
Approved pages, frozen layouts, locked rows and the dedicated openings stay intact. Apply uses the
existing manual history and project storage. Restore original discards the pending proposal.

On the B5 proof, page 4 changed from 100% to 94% at 11 rows and page 245 from 100% to 95.8% at 12
rows. The edited complete PDF retained 799 pages. The renderer received all 77,429 Arabic and
Albanian word pairs in order and 6,236 Ayah markers. The page 4 export matched the Single view
coordinates and text. Facing view mirrors the gutter around the displayed pair, so the physical
duplex placement can differ horizontally. The existing Single view shows the print placement.

All 95 unit tests passed. All 32 Chromium cases passed across the main run and focused reruns. The
locked-page test now checks the full approval label and refuses Auto-Fix on approved artwork. The
preset export timed out during concurrent exports and passed separately.
