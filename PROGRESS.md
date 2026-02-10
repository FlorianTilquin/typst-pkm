# Typst-PKM Development Progress

Last Updated: 2026-02-07

---

## Current Status: Phase 5 Complete → Working on Phase 6

---

## Phase 1: Foundation (MVP) - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Set up Tauri project structure | ✅ Done | Tauri 2 + React 19 + TypeScript |
| Integrate Typst compiler in Rust backend | ✅ Done | typst 0.13, renders to PNG at 2.0 scale |
| Create basic file explorer UI | ✅ Done | Tree view with folder expansion |
| Implement CodeMirror editor with basic Typst highlighting | ✅ Done | Using Markdown fallback (Typst grammar deferred) |
| Build live preview panel (render to PNG/SVG) | ✅ Done | PNG rendering with base64 data URLs |
| Implement document CRUD operations | ✅ Done | New, Open, Save, Save As |
| Add basic settings (vault path, theme) | ✅ Done | Catppuccin dark theme, vault path in store |
| Create simple tab system | ⚠️ Partial | Single document only (tabs deferred) |
| Application menu with keyboard shortcuts | ✅ Done | File, Edit, View, Help menus |

---

## Phase 2: Knowledge Management Core - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Design and implement SQLite schema | ✅ Done | documents, links, tags, aliases tables |
| Build document parser for extracting links/tags | ✅ Done | Regex-based parser for [[links]] and #tags |
| Implement `[[wiki-link]]` syntax parsing | ✅ Done | Supports [[target]], [[target\|display]], [[target#section]] |
| Create backlinks panel | ✅ Done | Shows incoming links with context |
| Build full-text search with Tantivy | ✅ Done | Indexes title and content, returns snippets |
| Implement tag extraction and tag view | ✅ Done | TagsPanel shows all tags with document counts |
| Add unlinked mentions detection | ⚠️ Partial | Link resolution implemented, UI pending |

---

## Phase 3: PDF Export - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Implement PDF export command | ✅ Done | Uses typst-pdf crate |
| Add export dialog | ✅ Done | Save dialog with .pdf filter |
| Wire up menu handler | ✅ Done | Ctrl+E shortcut |

---

## Phase 4: Advanced Editor Features - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Typst syntax highlighting | ✅ Done | StreamLanguage-based with Catppuccin colors |
| Autocomplete for Typst functions | ✅ Done | 80+ functions with docs |
| Autocomplete for document links | ✅ Done | [[wiki-link]] completion |
| Bracket auto-closing | ✅ Done | |

---

## Phase 4bis: Template Selection - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Scan vault for template files | ✅ Done | `templates/` folder or `*.template.typ` |
| Create template selector UI | ✅ Done | Dropdown in editor header |
| Apply template via Typst-native import/show | ✅ Done | `#import` + `#show: apply` pattern |
| Remember last used template per document | ✅ Done | Stored in `.typst-pkm/template-prefs.json` |

---

## Phase 4ter: Infrastructure - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Typst package support (@preview/@local) | ✅ Done | typst-kit crate, shares cache with Typst CLI |
| Vault persistence (auto-reopen last vault) | ✅ Done | Config in ~/.config/typst-pkm/config.json |
| Rust test suite | ✅ Done | 68 tests across parser, database, search |

---

## Phase 5: Daily-Driver Essentials - COMPLETE ✅

**Goal**: Make the app usable as a primary editor for daily note-taking.

| Task | Status | Notes |
|------|--------|-------|
| Compile errors with line/column info | ✅ Done | Extracts span from SourceDiagnostic via WorldExt::range, includes hints |
| Click-to-error in editor | ✅ Done | Click error in preview to jump to line/column |
| File watching with auto-reload | ✅ Done | notify crate, debounced 500ms, emits file-changed events |
| Auto re-index on file changes | ✅ Done | Re-indexes vault + reloads open file on external changes |
| Clickable wiki-links in editor | ✅ Done | CodeMirror ViewPlugin, renders [[links]] as clickable, opens target |
| Command palette | ✅ Done | Ctrl+Shift+P with fuzzy filter, 10 commands |

---

## Phase 6: Multi-Document Editing - COMPLETE ✅

**Goal**: Work with multiple documents simultaneously.

| Task | Status | Notes |
|------|--------|-------|
| Tab system with persistent undo history | ✅ Done | Per-tab EditorState, view.setState() switching |
| Tab bar UI | ✅ Done | Dirty indicators, close button, middle-click, Ctrl+W/Ctrl+Tab |
| Stable Zustand selectors | ✅ Done | Extracted 11 selectors, eliminated whole-store subscriptions |
| Skip redundant recompilation | ✅ Done | Cached compileResult reused on tab switch |
| Split editor views | ⬜ Deferred | |
| Recent documents list | ⬜ Deferred | |

---

## Phase 7: Knowledge Graph - COMPLETE ✅

**Goal**: Visualize document connections.

| Task | Status | Notes |
|------|--------|-------|
| Build knowledge graph view with react-force-graph-2d | ✅ Done | Full-pane view, replaces preview via Ctrl+G toggle |
| Implement local graph (current doc + neighbors) | ✅ Done | Sidebar panel, 1-hop neighborhood, auto-updates on tab switch |
| Click-to-navigate on graph nodes | ✅ Done | Opens document in tab |
| Active document highlighting | ✅ Done | Yellow node for current doc, blue for others |
| Add graph filtering (by tag, folder) | ⬜ Deferred | |
| Create outline/TOC panel from headings | ⬜ Deferred | |

---

## Phase 8: Export & Publishing - NOT STARTED ⬜

**Goal**: Multiple output formats.

| Task | Status | Notes |
|------|--------|-------|
| HTML export pipeline | ⬜ Todo | Depends on Typst HTML export stability |
| Export settings UI | ⬜ Todo | |
| Batch export (multiple docs) | ⬜ Todo | |

---

## Phase 9: Experimental & Extras - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| React component integration | ⬜ Todo | Research only until HTML export matures |
| Plugin/extension system | ⬜ Todo | |
| Daily notes feature | ⬜ Todo | Auto-create dated notes with templates |
| Vim keybindings | ⬜ Todo | Optional modal editing |
| Random note | ⬜ Todo | Jump to random document |
| Sync capabilities | ⬜ Todo | Cloud sync |

---

## Technical Stack

| Component | Planned | Implemented |
|-----------|---------|-------------|
| Framework | Tauri | ✅ Tauri 2 |
| Frontend | React + TypeScript | ✅ React 19 + TS 5.8 |
| State Management | Zustand | ✅ Zustand 5 |
| Editor | CodeMirror 6 | ✅ Implemented |
| Typst Integration | typst crate | ✅ typst 0.13 |
| Typst Packages | typst-kit | ✅ @preview + @local support |
| PDF Export | typst-pdf | ✅ typst-pdf 0.13 |
| Database | SQLite + rusqlite | ✅ rusqlite 0.32 |
| Full-text Search | Tantivy | ✅ tantivy 0.22 |
| File Watching | notify crate | ✅ notify 7, debounced watcher |
| Styling | Custom CSS | ✅ Catppuccin dark theme |
| Graph Visualization | D3.js / react-force-graph | ⬜ Phase 7 |
| Tests | Rust unit tests | ✅ 68 tests |

---

## API Endpoints (Tauri Commands)

### File & Document Operations
- `compile_typst(source, base_path)` - Compile Typst to PNG pages
- `export_pdf(source, base_path, output_path)` - Export document to PDF
- `read_file(path)` - Read file contents
- `write_file(path, content)` - Write file contents
- `list_directory(path)` - List directory entries

### Vault & Indexing
- `init_vault(vault_path)` - Initialize vault database and search index
- `index_vault()` - Index all documents in vault
- `get_last_vault()` - Get last opened vault path
- `save_last_vault(vault_path)` - Save vault path to config

### Knowledge Management
- `get_all_documents()` - Get all indexed documents
- `get_backlinks(doc_path)` - Get backlinks for a document
- `get_all_tags()` - Get all tags with counts
- `get_documents_by_tag(tag)` - Get documents with a specific tag
- `get_graph_data()` - Get nodes and edges for knowledge graph
- `search_documents(query, limit)` - Full-text search

### Templates
- `list_templates()` - List available templates in vault
- `read_template(path)` - Read template file contents
- `get_document_template(doc_path)` - Get saved template for document
- `set_document_template(doc_path, template_path)` - Save template preference
