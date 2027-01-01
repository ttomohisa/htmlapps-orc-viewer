# ORC Viewer

[![GitHub Pages](https://github.com/ttomohisa/htmlapps-orc-viewer/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/ttomohisa/htmlapps-orc-viewer/actions/workflows/deploy-pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Single HTML](https://img.shields.io/badge/distribution-single%20HTML-0ea5e9)](https://ttomohisa.github.io/htmlapps-orc-viewer/)

[日本語版 README](README.ja.md)

A privacy-focused, single-HTML viewer for opening Apache ORC files and inspecting schema, stripes, column statistics, metadata, compression, and paged data without uploading selected files to a server.

## 🚀 Live demo

### [Open ORC Viewer on GitHub Pages](https://ttomohisa.github.io/htmlapps-orc-viewer/)

GitHub Pages delivers the initial HTML. After it loads, selected files are read and processed locally on your device. The app does not upload the file contents.

[![ORC Viewer screenshot](assets/screenshot-en.png)](https://ttomohisa.github.io/htmlapps-orc-viewer/)

## Features

- **Inspect the ORC file tail first** — Read PostScript and Footer information before decoding row data.
- **Review schema, stripes and column statistics** — Inspect stripe layout, compression, metadata and file-level statistics for top-level and nested fields.
- **Decode only stripes needed for the current page** — Avoid expanding the entire ORC file into memory at once.
- **Inspect nested values** — Preview primitives, STRUCT, LIST, MAP and UNION. For a non-STRUCT root, the value appears in the `root` column in the preview and CSV.
- **Support common compression modes** — Read NONE, ZLIB, SNAPPY, and LZ4; use ZSTD when the browser exposes a compatible decoder.
- **Inspect and export current-page data** — Use Table / Record views, column-name search, visibility, keyboard-accessible sorting, Cell Inspector, and CSV copy/save.
- **Keep per-file state isolated** — A broken ORC file does not block other files or leave stale content in another tab.

CSV copy/save is enabled after the selected page finishes loading successfully. During a page change or after a read error, export is unavailable. To retry a failed page, change the rows per page or switch to another file tab and back. A valid empty file can export the CSV column headers.

## Quick start

### Use the web demo

Just [open the demo](https://ttomohisa.github.io/htmlapps-orc-viewer/). No installation or account is required.

### Use the standalone HTML

1. Open [`orc-viewer.html`](orc-viewer.html) on GitHub and choose **Download raw file**.
2. Open it directly in a current Chromium-based browser, Firefox, or Safari.

The local build also produces a compressed single-HTML version that expands in the browser when opened.

### Build it locally

1. Download or clone this repository.
2. Double-click `build-standalone.bat` on Windows.
3. The build generates and verifies `dist/index.html` and `dist/index.self-extract.html`.
4. Open either generated file directly from your device.

Python, Node.js, and a local web server are not required. The builder uses Windows PowerShell and the built-in `tar.exe`.

## Usage

1. Select or drop one or more `.orc` files. On a phone, choose a file from the list and use **Close** beside it to close that file.
2. Check the row count and compression in **File information**. Tab to **Metadata**, **Stripes** or **Column statistics** and scroll with the arrow keys.
3. Inspect the schema in Tree or Raw view. You can copy the schema after the file passes inspection.
4. Browse records with the paging controls. Only stripes needed for the current page are decoded.
5. Switch between Table and Record views. Select a cell to inspect nested values in Cell Inspector.
6. In **Columns**, search top-level column names (literal, case-insensitive), select the columns, and choose **Done**. Search preserves pending selections. **Show all** selects every column, even outside the results. **Cancel** or Esc discards changes. Reopening starts with an empty search.
7. Activate a Table column-name button by clicking or with Enter / Space to cycle ascending, descending, and original order for the current page. The arrow shows the direction, and keyboard focus stays on the header. DECIMAL columns sort numerically without rounding their string values.
8. Copy or save the current page as CSV. Search alone does not change the table or exported CSV.

### Keyboard and screen size

- Above 620px, Tab reaches each file name and its close button separately. At 620px or below, use the file selector and bottom navigation. Closing the last file returns focus to **Choose files**.
- In Table, use Tab to enter or leave the data cells. Move with the arrow keys, Home or End. Press Enter for cell details and Esc to close them.

### Reading values

- TIMESTAMP displays the writer's local time, including daylight saving changes. Missing or unrecognized time zones default to UTC. TIMESTAMP_INSTANT always shows UTC with a trailing `Z`.
- The preview and CSV retain up to nine fractional digits. Statistics show bounds at the precision stored in the file. Legacy bounds use the first data stripe's time zone.
- A zero-length BINARY value appears as `binary (0 B)`, distinct from null and the empty string. BINARY, GEOMETRY and GEOGRAPHY show hexadecimal bytes. Long values are shortened, including in CSV. The viewer does not draw maps.

## Publish with GitHub Pages

The repository includes a workflow that builds the standalone HTML and deploys `dist/` to GitHub Pages automatically.

1. Push the repository to GitHub as `htmlapps-orc-viewer`.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Push to `main`, or manually run **Deploy standalone app to GitHub Pages** from the Actions tab.
4. After a successful deployment, the demo is available at `https://ttomohisa.github.io/htmlapps-orc-viewer/`.

Each push to `main` runs the repository checks, rebuilds the standalone files, and publishes the verified `dist/` output when GitHub Pages is enabled.

## Development and build layout

```text
.
├─ src/index.template.html       # Application template
├─ app.config.json               # App metadata, version, and build settings
├─ dependencies.json             # Runtime dependency declarations
├─ dependencies.lock.json        # Dependency lock metadata
├─ build-standalone.bat          # Windows build entry point
├─ build-standalone.ps1          # Standalone HTML builder
├─ scripts/check-repository.ps1  # Repository/build verification
├─ dist/index.html               # Readable single-HTML artifact
├─ dist/index.self-extract.html  # Self-extracting single-HTML artifact
└─ .github/workflows/
   ├─ build-standalone.yml       # Build validation
   └─ deploy-pages.yml           # Automatic GitHub Pages deployment
```

### Build and verify

```bat
build-standalone.bat
```

Repository checks can also be run directly:

```powershell
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File .\scripts\check-repository.ps1
```

The build/verification flow checks the dependency lock, generates the standalone artifacts, verifies unresolved placeholders and runtime-network restrictions, and builds/verifies the self-extracting variant.

The full check also requires Node.js 24 or later. It exercises the reader against pinned Apache ORC fixtures and uses synthetic cases for page changes and export behavior. After changing source, rebuild and copy `dist/index.html` to the tracked `orc-viewer.html` before running the full check. The parity check normalizes the build time and source revision. With Playwright and Chromium installed, run `node scripts/mobile-layout.browser.cjs` for layout and keyboard checks.

## Privacy and runtime network protection

The generated standalone HTML includes a Content Security Policy with `connect-src 'none'`. Selected files are read through browser file APIs and stay on the device. The app does not require analytics, telemetry, an external API, or a runtime CDN.

The GitHub Pages version requires one initial request to load the HTML. After that, the files you select are processed locally by the app. For use with the network completely disconnected, open `dist/index.html` directly.

The ORC reader is implemented from the public Apache ORC file-format specification. Apache ORC is an Apache Software Foundation project; this viewer is an independent tool.

## Limitations

- Read-only: ORC files are not edited or rewritten.
- LZO decompression is not supported.
- ZSTD support depends on browser capabilities.
- CSV export covers the current page, not the whole file.
- This is a viewer rather than a SQL/query engine.

## Dependencies

ORC Viewer does not bundle third-party runtime JavaScript libraries.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for format/project notices.

## Contributing

Bug reports and feature proposals are welcome through GitHub Issues. See [CONTRIBUTING.md](CONTRIBUTING.md) for development guidance.

## License

Copyright © 2026 ttomohisa

Licensed under the [MIT License](LICENSE).

## Version and licensing

In Help, open **About this app** for the version, UTC build time, full app license and source address. This works even in a saved HTML file with no connection. **Copy version info** copies only public build details. Input and filenames stay out of the clipboard. The informational footer is hidden at widths of 820px or less.
