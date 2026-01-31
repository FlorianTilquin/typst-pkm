# Typst-PKM Development Progress

Last Updated: 2026-01-31

---

## Current Status: Phase 4bis Complete → Ready for Phase 5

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

### Phase 1 Deliverables
- [x] Working Tauri desktop application
- [x] CodeMirror 6 editor with live compilation
- [x] File explorer with directory browsing
- [x] Preview pane showing compiled Typst pages
- [x] Embedded fonts (New Computer Modern)
- [x] System font scanning (Linux/macOS/Windows)
- [x] Zustand state management
- [x] Dark theme (Catppuccin)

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
| Create daily notes feature | ⬜ Deferred | Moved to later phase |

### Phase 2 Deliverables
- [x] SQLite database for document metadata (rusqlite)
- [x] Wiki-style `[[links]]` parsing and resolution
- [x] Backlinks panel showing incoming links
- [x] Full-text search across all documents (Tantivy)
- [x] Tag extraction from `#tags` in documents
- [x] Tags panel with document counts
- [x] Search panel with query input and results
- [x] Automatic vault indexing on folder open

---

## Phase 3: PDF Export - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Implement PDF export command | ✅ Done | Uses typst-pdf crate |
| Add export dialog | ✅ Done | Save dialog with .pdf filter |
| Wire up menu handler | ✅ Done | Ctrl+E shortcut |

### Phase 3 Deliverables
- [x] PDF export via File → Export as PDF (Ctrl+E)
- [x] Proper error handling for compilation failures
- [x] Default filename based on current document

---

## Phase 4: Advanced Editor Features - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Typst syntax highlighting | ✅ Done | StreamLanguage-based with Catppuccin colors |
| Autocomplete for Typst functions | ✅ Done | 80+ functions with docs |
| Autocomplete for document links | ✅ Done | [[wiki-link]] completion |

### Phase 4 Deliverables
- [x] Typst syntax highlighting (keywords, functions, strings, numbers, comments, headings, links)
- [x] Autocomplete for Typst functions with documentation
- [x] Autocomplete for wiki-links with document list
- [x] Bracket auto-closing

---

## Phase 4bis: Template Selection - COMPLETE ✅

| Task | Status | Notes |
|------|--------|-------|
| Scan vault for template files | ✅ Done | `templates/` folder or `*.template.typ` |
| Create template selector UI | ✅ Done | Dropdown in editor header |
| Apply template to preview on-the-fly | ✅ Done | Supports `// CONTENT`, `/* CONTENT */`, `#CONTENT` placeholders |
| Remember last used template per document | ✅ Done | Stored in `.typst-pkm/template-prefs.json` |

### Phase 4bis Deliverables
- [x] Template discovery from vault folder
- [x] UI to select/switch templates
- [x] Live preview with selected template applied
- [x] Template preference persistence per document

---

## Phase 5: Visualization & Navigation - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| Build knowledge graph view with D3/force-graph | ⬜ Todo | GraphData API ready |
| Implement local graph (current doc context) | ⬜ Todo | |
| Add graph filtering (by tag, folder) | ⬜ Todo | |
| Create outline/TOC panel from document headings | ⬜ Todo | |
| Add breadcrumb navigation | ⬜ Todo | |

---

## Phase 6: HTML Export & Publishing - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| Build HTML export pipeline | ⬜ Todo | |
| Create export settings UI | ⬜ Todo | |
| Add batch export (multiple docs) | ⬜ Todo | |
| Implement publish to static site | ⬜ Todo | |

---

## Phase 7: React Integration (Future) - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| Design Typst package for React component markers | ⬜ Todo | |
| Build React hydration runtime | ⬜ Todo | |
| Create component registry system | ⬜ Todo | |
| Implement basic chart component | ⬜ Todo | |
| Add interactive flashcard component | ⬜ Todo | |
| Build Kanban/task board component | ⬜ Todo | |
| Create embeddable code playground | ⬜ Todo | |
| Design component development workflow | ⬜ Todo | |

---

## Phase 8: Polish & Ecosystem - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| Implement plugin/extension system | ⬜ Todo | |
| Add keyboard shortcut customization | ⬜ Todo | |
| Create onboarding flow | ⬜ Todo | |
| Build template gallery | ⬜ Todo | |
| Performance optimization | ⬜ Todo | |
| Accessibility audit and fixes | ⬜ Todo | |
| Cross-platform testing (Win/Mac/Linux) | ⬜ Todo | |

---

## Phase 9: Optional Extras - NOT STARTED ⬜

| Task | Status | Notes |
|------|--------|-------|
| Daily notes feature | ⬜ Todo | Auto-create dated notes with templates |
| Split editor views | ⬜ Todo | Side-by-side editing |
| Command palette | ⬜ Todo | Ctrl+Shift+P searchable commands |
| Vim keybindings | ⬜ Todo | Optional modal editing |
| Minimap | ⬜ Todo | Code overview sidebar |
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
| PDF Export | typst-pdf | ✅ typst-pdf 0.13 |
| Database | SQLite + rusqlite | ✅ rusqlite 0.32 |
| Full-text Search | Tantivy | ✅ tantivy 0.22 |
| File Watching | notify crate | ⬜ Phase 4 |
| Styling | Tailwind CSS | ⚠️ Custom CSS (Catppuccin) |
| Graph Visualization | D3.js / react-force-graph | ⬜ Phase 5 |

---

## File Structure (Current)

```
typst-pkm/
├── src/                          # React Frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── App.css
│   ├── stores/
│   │   └── editorStore.ts
│   ├── components/
│   │   ├── Editor/
│   │   │   ├── Editor.tsx
│   │   │   └── Editor.css
│   │   ├── Preview/
│   │   │   ├── Preview.tsx
│   │   │   └── Preview.css
│   │   └── Sidebar/
│   │       ├── FileExplorer.tsx
│   │       ├── FileExplorer.css
│   │       ├── SearchPanel.tsx
│   │       ├── SearchPanel.css
│   │       ├── BacklinksPanel.tsx
│   │       ├── BacklinksPanel.css
│   │       ├── TagsPanel.tsx
│   │       └── TagsPanel.css
│   ├── hooks/
│   │   └── useMenuHandler.ts
│   └── lib/
│       └── tauri-api.ts
│
├── src-tauri/                    # Rust Backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs
│   │   ├── typst_compiler/
│   │   │   ├── mod.rs
│   │   │   └── world.rs
│   │   ├── database/
│   │   │   ├── mod.rs
│   │   │   ├── schema.rs
│   │   │   ├── documents.rs
│   │   │   ├── links.rs
│   │   │   └── tags.rs
│   │   ├── parser/
│   │   │   ├── mod.rs
│   │   │   ├── links.rs
│   │   │   ├── tags.rs
│   │   │   └── title.rs
│   │   └── search/
│   │       └── mod.rs
│   ├── fonts/
│   ├── Cargo.toml
│   └── tauri.conf.json
│
├── package.json
├── tsconfig.json
├── vite.config.ts
├── typst-pkm-architecture.md
├── PROGRESS.md
└── README.md
```

---

## API Endpoints (Tauri Commands)

### Phase 1 Commands
- `compile_typst(source, base_path)` - Compile Typst to PNG pages
- `read_file(path)` - Read file contents
- `write_file(path, content)` - Write file contents
- `list_directory(path)` - List directory entries

### Phase 2 Commands
- `init_vault(vault_path)` - Initialize vault database and search index
- `index_vault()` - Index all documents in vault
- `get_all_documents()` - Get all indexed documents
- `get_backlinks(doc_path)` - Get backlinks for a document
- `get_all_tags()` - Get all tags with counts
- `get_documents_by_tag(tag)` - Get documents with a specific tag
- `get_graph_data()` - Get nodes and edges for knowledge graph
- `search_documents(query, limit)` - Full-text search

### Phase 3 Commands
- `export_pdf(source, base_path, output_path)` - Export document to PDF

---

## Next Steps

1. **Phase 4 Priority Tasks:**
   - Implement Typst-specific syntax highlighting
   - Add autocomplete for wiki-links (`[[`)
   - Create command palette (Ctrl+Shift+P)
   - Add daily notes feature

2. **Phase 5 Priority Tasks:**
   - Implement knowledge graph visualization
   - Add outline/TOC panel
