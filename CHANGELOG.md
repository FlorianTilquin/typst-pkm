# Changelog

## 2026-02-10 — Phase 5 Complete, Starting Phase 6

### Phase 5: Daily-Driver Essentials
- Compile errors now show line/column info (via `WorldExt::range()` + `Source::byte_to_line/column()`)
- Click-to-error: click an error in the preview panel to jump to the line in the editor
- File watching with auto-reload (notify v7, debounced 500ms)
- Auto re-index on external file changes
- Clickable wiki-links in editor (CodeMirror ViewPlugin with decorations)
- Command palette (Ctrl+Shift+P) with fuzzy filtering, 10 commands

### Phase 4ter: Infrastructure
- Typst package support (@preview/@local) via `typst-kit` crate, shares cache with Typst CLI
- Vault persistence: auto-reopen last vault on startup (~/.config/typst-pkm/config.json)
- Comprehensive Rust test suite (68 tests across parser, database, search)

### Bug fixes & improvements
- Filter hex color codes from tag extraction
- Index schema versioning to force re-index on parser changes
- Refresh file explorer after saving files

---

## 2026-01-31 — Phases 3 & 4 Complete

### Phase 3: PDF Export
- Added `export_pdf` Tauri command using typst-pdf crate
- File → Export as PDF (Ctrl+E) menu option

### Phase 4: Typst Editor Features
- Custom Typst syntax highlighting (keywords, functions, strings, comments, headings, wiki-links)
- Autocomplete for 80+ Typst functions with documentation
- Autocomplete for wiki-links `[[document]]` from vault
- Bracket auto-closing

### Phase 4bis: Template Selection
- Typst-native template pattern: templates export `apply(body)`, selecting one inserts `#import` + `#show: apply`
- Template scanner finds `templates/` folder or `*.template.typ` files
- Template preference stored per document in `.typst-pkm/template-prefs.json`
