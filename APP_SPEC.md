# ORC Viewer App Spec

## Purpose

Open Apache ORC files locally and inspect schema, stripes, column statistics, metadata, and a paged data preview.

## Scope

- One or many `.orc` files
- Register supported files as separate tabs before parsing, so one broken file does not stop the remaining files from opening
- Allow additional `.orc` drag and drop while files are already open
- Per-file tab state; a broken file never leaks its error or content into another tab
- Tail-first inspection of PostScript and Footer
- Schema Tree / Raw views
- Stripe list and file-level column statistics for top-level and nested fields
- Data preview reads only stripes overlapping the current page
- Primitive types plus struct/list/map/union decoding
- Generic compression: NONE, ZLIB, SNAPPY, LZ4; ZSTD when browser-native decoding is available; LZO unsupported
- Table / Record views, column visibility, current-page sorting, Cell Inspector
- Current-page CSV copy/save
- Japanese / English and mobile bottom navigation
- Fully local processing; `connect-src 'none'`

## Non-goals

- Editing or rewriting ORC
- SQL/query engine
- Whole-file CSV export
- LZO decompression

## Root values and header labels

- Non-STRUCT roots retain the schema field name `root` in decoded row wrappers, Table, Record, Cell Inspector, current-page sorting, and CSV. Null, list, map, union, binary, and logical values are preserved by this wrapper; STRUCT root fields remain unchanged.
- The header language button shows the target language as EN or JA, with a localized accessible name and tooltip. Keep the existing Japanese/English fully-local badge and privacy explanation.
- Copy schema is enabled only for a successfully inspected file with a schema. Guard the handler against missing headers, invalid files and clipboard errors. A page decode failure does not invalidate a readable schema.

## ORC values and statistics

- TIMESTAMP uses the writer's local midnight on 2015-01-01 as the base for each stripe. Recover the wall clock using the offset at the resulting instant, including daylight saving changes. Use UTC when the zone is missing or unrecognized. The viewer's local time zone has no effect.
- Show TIMESTAMP as `YYYY-MM-DD HH:mm:ss.f` and TIMESTAMP_INSTANT as UTC `YYYY-MM-DDTHH:mm:ss.fZ`. Preserve up to nine fractional digits, trimming trailing zeros down to one digit. Table, Record, Inspector and current-page CSV use the same text. Inspector identifies the ORC timestamp type. Sorting must preserve subsecond order.
- All 12 rows in `TestOrcFile.testTimestamp.orc` must match the Apache gold strings, including rows 10 and 12.
- If a timestamp falls outside the browser's Date range, show the original ORC seconds and nanoseconds for that value. Omit out-of-range bounds from statistics.
- Display timestamp bounds at the precision in the footer. Prefer UTC statistics, which already encode the wall clock for TIMESTAMP. Older local statistics have no file-level zone. Use the first data stripe's writer zone when available, with the same UTC fallback. Do not read extra stripes for statistics.
- List schema paths in field order, including list items, map keys and values, and union members. Use the ORC type ID to look up each field's statistics. Exclude the enclosing STRUCT root, as in the schema view. Localize null indicators in both languages.
- Show empty BINARY as `binary (0 B)`, distinct from null and the empty string. GEOMETRY and GEOGRAPHY use the existing bounded hexadecimal byte preview, including in CSV. The viewer does not interpret coordinates or draw maps.

## Page result ownership and CSV readiness

- Each file owns independent inspection and page-request generations. Only the latest page request for the same header, page number, and page size may commit rows, errors, or loading state.
- Starting a page clears the previous result and disables both Copy CSV and Save CSV. Their handlers also reject unavailable results.
- CSV becomes available only after successful inspection and completion of the selected page. A successful empty page can export its column headers.
- Rapid page jumps and page-size changes must not mix the range label, visible records, and CSV. Superseded reads stop after their current stripe completes.
- Switching tabs preserves each file's latest result, sort, hidden columns, filename, and two-stripe cache. A completed empty page is not reloaded just because its tab is activated.
- A failed page can be retried by changing the rows per page or switching away and back. Inspection or page work from a closed tab cannot restore its rows, cache, progress, or UI.
- Reinspection invalidates old page results and cached stripes before parsing again.

## Column selection and current-page sorting

- Columns includes a Japanese/English column-name search, clear action, matching/total count, and no-match state.
- Search is a literal case-insensitive substring of top-level field names, including Japanese and punctuation. It does not search values or decode more stripes.
- All checkbox drafts stay mounted while nonmatching labels are hidden. Searching alone never changes visibility, rows, sorting, or CSV output.
- Done applies every checkbox, including search-hidden labels. Show all checks every column regardless of the query. Cancel, close, backdrop, and native Esc discard pending changes; opening Columns resets the query and focuses search.
- Table column names are native keyboard-operable buttons. Sorting retains the existing ascending → descending → original-order cycle and current-page comparator, including null-last ordering.
- Header `aria-sort` and a visible indicator expose direction; after a sort rerender, focus returns to the activated header button when it held focus.
- Keyboard-activated dialog controls must not be treated as backdrop clicks; only a click targeting the dialog itself and outside its bounds dismisses it.
- Column indexes remain the identity even for duplicate names. Labels render as text. DECIMAL fields sort by exact numeric value using normalized sign/integer/fraction digits, with nulls last and source-stable equal values in both directions.

## Automated regression checks

Run `scripts/check-repository.ps1` with PowerShell and Node.js 24 or later. It builds both standalone variants and runs the same checks against source, readable HTML, the self-extract payload and tracked root HTML. The page-state tests use decoder and DOM doubles. The root-value tests parse the [pinned Apache fixtures](scripts/fixtures/orc/README.md) and exercise Table, Record, Inspector, statistics and CSV. Use `node scripts/mobile-layout.browser.cjs` with Playwright and Chromium for browser checks.

## Responsive control behavior

- Help, Columns and Cell Inspector keep their Close controls visible in short windows. Dialog content scrolls without moving the page behind it.
- Opening any modal prevents background page scrolling.
- Above 620 CSS pixels, Tab reaches each file name and its close button separately. At 620 pixels or less, show a selector with a separate button to close the selected file and bottom navigation. A long file name wraps in File information so the full name remains readable. Keep focus in the file list after switching or closing a file. Closing the last file returns focus to the picker.
- Give the picker and the data cells one Tab stop each. Use arrow keys, Home or End to move between cells, Enter to open details and Tab to leave the table. A zero-byte file prompts the user to select another file.
- Tab reaches the metadata, stripes and column statistics regions individually. Arrow keys scroll the focused region. Accessible names and Help follow the selected language.
- The local-processing badge retains its shared shield/check icon and is hidden with the informational footer at 820 CSS pixels or less.

## Offline application information

- Keep the app title, language switch and Help in the header. Use the desktop footer for the version, the app license and the configured GitHub link. At 820 CSS pixels or less hide the informational footer, preserving controls and operational notices.
- Finish Help with a collapsed **アプリ情報 / About this app** section. Show the same release version, a UTC build timestamp and the original license. Keep the source address readable offline. A repository link opens only at the user's request.
- Copy only the public app name, version, build time, variant and source revision when available. If clipboard access fails, offer the same text for manual copying. Never read the clipboard or include file paths or user input in this operation.
- Test both languages with a keyboard, a narrow viewport and a clean offline browser. Verify the last line of the license is reachable, Escape closes Help and keyboard focus returns to the trigger.
- Keep `src/app-info.json` aligned with `LICENSE`, the repository configuration and the actual distributed components. The builder reads these files locally through `scripts/expand-app-info.ps1`. Review the original attribution, license, notice, applicable source and distribution terms before changing a component or its recorded digest. Bundled text hashes use UTF-8 without BOM, trimmed and with LF line endings.
