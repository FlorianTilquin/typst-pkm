# Changelog

## 2026-01-31 - Session Summary

### Phase 3: PDF Export
- Added `export_pdf` Tauri command using typst-pdf crate
- File → Export as PDF (Ctrl+E) menu option

### Phase 4: Typst Editor Features
- Custom Typst syntax highlighting (keywords, functions, strings, comments, headings, wiki-links)
- Autocomplete for 80+ Typst functions with documentation
- Autocomplete for wiki-links `[[document]]` from vault
- Bracket auto-closing

### Phase 4bis: Template Selection
- Initial approach: runtime content wrapping (didn't work well)
- Refactored to Typst-native pattern:
  - Templates export an `apply(body)` function
  - Selecting a template inserts `#import` + `#show: apply` at document top
  - Template detected by parsing document content
  - User can see/edit the import directly

### Roadmap Reorganization
- Moved optional features (daily notes, split editor, command palette, vim mode, minimap) to Phase 9
- Phase 5: Visualization & Navigation (graph view, outline panel)
- Phase 6: HTML Export
- Phase 7: React Integration
- Phase 8: Polish & Ecosystem

### Template Usage
Templates go in `vault/templates/` folder:
```typst
// templates/article.typ
#let apply(body) = {
  set page(paper: "a4", margin: 2cm)
  show heading.where(level: 1): set text(fill: red)
  body
}
```

Select from dropdown → inserts at document top:
```typst
#import "templates/article.typ": apply
#show: apply
```
