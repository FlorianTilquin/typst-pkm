# Typst-Based Personal Knowledge Management Editor

## Technical Architecture & Implementation Roadmap

---

## 1. Project Vision

A personal knowledge management system that leverages Typst's powerful typesetting capabilities, with a forward-looking architecture designed to incorporate React components via Typst's HTML export feature.

### Core Principles
- **Typst-native**: Documents are stored as `.typ` files, preserving full Typst capabilities
- **Extensible**: Architecture supports future React component integration
- **Local-first**: Data ownership and offline capability
- **Interlinked**: Wiki-style bidirectional linking between documents

---

## 2. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend Layer                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Editor    │  │   Preview   │  │   Knowledge Graph View  │ │
│  │  (Monaco/   │  │  (Typst     │  │   (D3.js / Force Graph) │ │
│  │  CodeMirror)│  │   Render)   │  │                         │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Application Core                           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │  Document   │  │    Link     │  │      Search Engine      │ │
│  │  Manager    │  │   Resolver  │  │   (Full-text + Tags)    │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │   Typst     │  │   Plugin    │  │      Export Engine      │ │
│  │  Compiler   │  │   System    │  │   (PDF/HTML/React)      │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       Storage Layer                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐ │
│  │ File System │  │   SQLite    │  │     Index Store         │ │
│  │ (.typ files)│  │  (Metadata) │  │  (Search/Links/Tags)    │ │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

### Frontend
| Component | Technology | Rationale |
|-----------|------------|-----------|
| Framework | **Tauri** (Rust + Web) | Native performance, small bundle, Rust backend |
| UI Library | **React + TypeScript** | Future HTML export compatibility |
| Editor | **CodeMirror 6** | Extensible, good Typst grammar support potential |
| State Management | **Zustand** | Lightweight, TypeScript-friendly |
| Styling | **Tailwind CSS** | Rapid UI development |
| Graph Visualization | **D3.js** or **react-force-graph** | Knowledge graph rendering |

### Backend (Tauri/Rust Side)
| Component | Technology | Rationale |
|-----------|------------|-----------|
| Typst Integration | **typst** crate | Direct compiler access |
| Database | **SQLite** via rusqlite | Metadata, search index |
| Full-text Search | **tantivy** | Rust-native search engine |
| File Watching | **notify** crate | Live reload on external changes |
| Async Runtime | **tokio** | Concurrent operations |

### Storage Format
| Data Type | Format | Location |
|-----------|--------|----------|
| Documents | `.typ` files | User-defined vault folder |
| Metadata | SQLite DB | App data directory |
| Search Index | Tantivy index | App data directory |
| Settings | JSON/TOML | App config directory |
| Cache (rendered) | PNG/SVG/HTML | Temp directory |

---

## 4. Core Features Breakdown

### 4.1 Document Management
- Create, rename, delete, move documents
- Folder/hierarchy organization
- Template system for new documents
- Daily notes / journal feature
- Document metadata (created, modified, tags, aliases)

### 4.2 Editor
- Syntax highlighting for Typst
- Autocomplete for Typst functions and document links
- Vim/Emacs keybinding options
- Split view (edit + preview)
- Multiple tabs/buffers

### 4.3 Linking System
- Wiki-style links: `[[Document Name]]`
- Section links: `[[Document Name#Section]]`
- Backlinks panel (what links to current doc)
- Unlinked mentions detection
- Alias support for flexible linking

### 4.4 Preview & Rendering
- Live preview with incremental compilation
- PDF export
- HTML export (foundation for React integration)
- Print support

### 4.5 Search & Discovery
- Full-text search across all documents
- Tag-based filtering
- Recent documents
- Random note (serendipity feature)

### 4.6 Knowledge Graph
- Visual graph of document connections
- Zoom to local graph (current doc + neighbors)
- Filter by tags or folders
- Click to navigate

---

## 5. Future: React Component Integration

### Architecture for HTML + React Export

```
┌──────────────────────────────────────────────────────────────┐
│                    Typst Document                            │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  #import "@local/react-widgets": *                     │ │
│  │                                                        │ │
│  │  = My Note                                             │ │
│  │  Some content here...                                  │ │
│  │                                                        │ │
│  │  #react-chart(data: my-data, type: "bar")             │ │
│  │                                                        │ │
│  │  More content...                                       │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼ Typst HTML Export
┌──────────────────────────────────────────────────────────────┐
│                      HTML Output                             │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  <article>                                             │ │
│  │    <h1>My Note</h1>                                    │ │
│  │    <p>Some content here...</p>                         │ │
│  │    <div data-react-component="Chart"                   │ │
│  │         data-props='{"data":...,"type":"bar"}'>        │ │
│  │    </div>                                              │ │
│  │    <p>More content...</p>                              │ │
│  │  </article>                                            │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼ React Hydration
┌──────────────────────────────────────────────────────────────┐
│                  Interactive Document                        │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Static content rendered from Typst                    │ │
│  │  + Live React components hydrated in placeholders      │ │
│  └────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────┘
```

### Component Registry System
- Define React components that can be invoked from Typst
- Typst package that outputs semantic HTML markers
- Client-side hydration script that finds markers and mounts components
- Component library: charts, interactive diagrams, flashcards, etc.

---

## 6. Data Models

### Document
```typescript
interface Document {
  id: string;                    // UUID
  path: string;                  // Relative path in vault
  title: string;                 // Extracted from content or filename
  aliases: string[];             // Alternative names for linking
  tags: string[];                // Extracted #tags
  created_at: Date;
  modified_at: Date;
  content_hash: string;          // For change detection
}
```

### Link
```typescript
interface Link {
  id: string;
  source_doc_id: string;
  target_doc_id: string | null;  // null if unresolved
  target_text: string;           // Original link text
  line_number: number;
  context: string;               // Surrounding text
}
```

### Tag
```typescript
interface Tag {
  name: string;
  document_ids: string[];
  count: number;
}
```

---

## 7. Implementation Phases

### Phase 1: Foundation (MVP)
**Goal**: Basic working editor with Typst preview

| Task | Priority | Complexity |
|------|----------|------------|
| Set up Tauri project structure | High | Low |
| Integrate Typst compiler in Rust backend | High | Medium |
| Create basic file explorer UI | High | Low |
| Implement CodeMirror editor with basic Typst highlighting | High | Medium |
| Build live preview panel (render to PNG/SVG) | High | Medium |
| Implement document CRUD operations | High | Low |
| Add basic settings (vault path, theme) | Medium | Low |
| Create simple tab system | Medium | Low |

### Phase 2: Knowledge Management Core
**Goal**: Wiki-style linking and discovery

| Task | Priority | Complexity |
|------|----------|------------|
| Design and implement SQLite schema | High | Medium |
| Build document parser for extracting links/tags | High | High |
| Implement `[[wiki-link]]` syntax in editor | High | Medium |
| Create backlinks panel | High | Medium |
| Build full-text search with Tantivy | High | High |
| Implement tag extraction and tag view | Medium | Medium |
| Add unlinked mentions detection | Medium | Medium |
| Create daily notes feature | Medium | Low |

### Phase 3: Advanced Editor Features
**Goal**: Polished editing experience

| Task | Priority | Complexity |
|------|----------|------------|
| Advanced Typst syntax highlighting (tree-sitter grammar) | High | High |
| Autocomplete for Typst functions | High | High |
| Autocomplete for document links | High | Medium |
| Implement Vim keybindings (optional) | Low | Medium |
| Add split editor views | Medium | Medium |
| Create command palette | Medium | Medium |
| Implement find & replace | Medium | Low |
| Add minimap | Low | Low |

### Phase 4: Visualization & Navigation
**Goal**: Knowledge graph and advanced navigation

| Task | Priority | Complexity |
|------|----------|------------|
| Build knowledge graph view with D3/force-graph | High | High |
| Implement local graph (current doc context) | High | Medium |
| Add graph filtering (by tag, folder) | Medium | Medium |
| Create outline/TOC panel from document headings | Medium | Medium |
| Add breadcrumb navigation | Low | Low |
| Implement "random note" feature | Low | Low |

### Phase 5: Export & Publishing
**Goal**: Multiple output formats

| Task | Priority | Complexity |
|------|----------|------------|
| Implement PDF export | High | Low (Typst native) |
| Build HTML export pipeline | High | Medium |
| Create export settings UI | Medium | Low |
| Add batch export (multiple docs) | Medium | Medium |
| Implement publish to static site | Low | High |

### Phase 6: React Integration (Future)
**Goal**: Interactive documents via HTML export

| Task | Priority | Complexity |
|------|----------|------------|
| Design Typst package for React component markers | High | High |
| Build React hydration runtime | High | High |
| Create component registry system | High | Medium |
| Implement basic chart component | Medium | Medium |
| Add interactive flashcard component | Medium | Medium |
| Build Kanban/task board component | Low | High |
| Create embeddable code playground | Low | High |
| Design component development workflow | Medium | Medium |

### Phase 7: Polish & Ecosystem
**Goal**: Production-ready application

| Task | Priority | Complexity |
|------|----------|------------|
| Implement plugin/extension system | Medium | High |
| Add keyboard shortcut customization | Medium | Medium |
| Create onboarding flow | Medium | Low |
| Build template gallery | Low | Medium |
| Add sync capabilities (optional) | Low | High |
| Performance optimization | High | Medium |
| Accessibility audit and fixes | High | Medium |
| Cross-platform testing (Win/Mac/Linux) | High | Medium |

---

## 8. File Structure

```
typst-pkm/
├── src-tauri/                    # Rust backend
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs
│   │   ├── commands/             # Tauri command handlers
│   │   │   ├── mod.rs
│   │   │   ├── documents.rs
│   │   │   ├── search.rs
│   │   │   ├── typst_compile.rs
│   │   │   └── export.rs
│   │   ├── typst/                # Typst integration
│   │   │   ├── mod.rs
│   │   │   ├── compiler.rs
│   │   │   ├── world.rs          # Custom Typst World impl
│   │   │   └── packages.rs
│   │   ├── database/             # SQLite operations
│   │   │   ├── mod.rs
│   │   │   ├── schema.rs
│   │   │   ├── documents.rs
│   │   │   └── links.rs
│   │   ├── search/               # Tantivy search
│   │   │   ├── mod.rs
│   │   │   ├── indexer.rs
│   │   │   └── query.rs
│   │   ├── parser/               # Document parsing
│   │   │   ├── mod.rs
│   │   │   ├── links.rs
│   │   │   └── tags.rs
│   │   └── watcher.rs            # File system watcher
│   ├── Cargo.toml
│   └── tauri.conf.json
│
├── src/                          # React frontend
│   ├── main.tsx
│   ├── App.tsx
│   ├── components/
│   │   ├── Editor/
│   │   │   ├── Editor.tsx
│   │   │   ├── extensions/       # CodeMirror extensions
│   │   │   │   ├── typst-language.ts
│   │   │   │   ├── wiki-links.ts
│   │   │   │   └── autocomplete.ts
│   │   │   └── EditorTabs.tsx
│   │   ├── Preview/
│   │   │   ├── Preview.tsx
│   │   │   └── HtmlPreview.tsx   # For React component preview
│   │   ├── Sidebar/
│   │   │   ├── FileExplorer.tsx
│   │   │   ├── SearchPanel.tsx
│   │   │   ├── BacklinksPanel.tsx
│   │   │   └── TagsPanel.tsx
│   │   ├── Graph/
│   │   │   ├── KnowledgeGraph.tsx
│   │   │   └── LocalGraph.tsx
│   │   └── common/
│   │       ├── Modal.tsx
│   │       ├── CommandPalette.tsx
│   │       └── Tooltip.tsx
│   ├── hooks/
│   │   ├── useDocument.ts
│   │   ├── useSearch.ts
│   │   ├── useTypstCompiler.ts
│   │   └── useGraph.ts
│   ├── stores/
│   │   ├── documentStore.ts
│   │   ├── editorStore.ts
│   │   └── settingsStore.ts
│   ├── lib/
│   │   ├── tauri-api.ts          # Typed Tauri invoke wrappers
│   │   ├── typst-utils.ts
│   │   └── graph-utils.ts
│   └── styles/
│       └── globals.css
│
├── packages/                     # Typst packages for the editor
│   └── pkm/                      # Custom PKM Typst package
│       ├── typst.toml
│       ├── lib.typ
│       ├── links.typ
│       └── react-markers.typ     # Future: React component markers
│
├── react-components/             # Future: Embeddable React components
│   ├── package.json
│   ├── src/
│   │   ├── index.ts
│   │   ├── hydrate.ts            # Hydration runtime
│   │   ├── registry.ts           # Component registry
│   │   └── components/
│   │       ├── Chart.tsx
│   │       ├── Flashcard.tsx
│   │       └── CodePlayground.tsx
│   └── tsconfig.json
│
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 9. Key Technical Decisions

### Why Tauri over Electron?
- Significantly smaller bundle size (10-20MB vs 150MB+)
- Better performance (native Rust backend)
- Direct Typst integration via Rust crate
- Memory efficiency

### Why CodeMirror 6 over Monaco?
- More extensible architecture
- Better for custom language support
- Smaller bundle size
- Mobile-friendly (future consideration)

### Why SQLite + Tantivy over pure file-based?
- Fast metadata queries without parsing all files
- Efficient full-text search
- Backlinks/forward links indexed
- Still keeps source of truth in `.typ` files

### Wiki-link Syntax Design
```
[[Document Name]]           → Links to "Document Name.typ"
[[folder/Document]]         → Links to "folder/Document.typ"
[[Document Name|Display]]   → Custom display text
[[Document Name#heading]]   → Links to specific heading
```

---

## 10. Risk Assessment & Mitigations

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Typst HTML export not mature enough | High | Medium | Abstract export layer; fallback to PDF-only initially |
| CodeMirror Typst grammar incomplete | Medium | Medium | Start with basic highlighting; iterate |
| Performance with large vaults | Medium | Low | Index incrementally; lazy load; pagination |
| Typst API changes | Medium | Medium | Pin Typst version; abstract compiler interface |
| React hydration complexity | Medium | Medium | Design clean component contract; extensive testing |

---

## 11. Success Metrics

### MVP Success
- Can create/edit/save Typst documents
- Live preview works within 500ms of typing
- Basic wiki-linking functional
- Search returns results in <100ms

### V1.0 Success
- Knowledge graph renders smoothly for 1000+ documents
- Full-text search across 10,000+ documents in <200ms
- Backlinks panel updates in real-time
- PDF export matches Typst CLI output

### Future Success (React Integration)
- React components render in HTML export
- Component development workflow documented
- At least 5 useful built-in components

---

## 12. Development Environment Setup Checklist

- [ ] Install Rust toolchain (rustup)
- [ ] Install Node.js 18+ and pnpm
- [ ] Install Tauri CLI: `cargo install tauri-cli`
- [ ] Install Typst CLI for testing: `cargo install typst-cli`
- [ ] Set up VS Code with extensions:
  - rust-analyzer
  - Typst LSP
  - Tailwind CSS IntelliSense
  - ESLint + Prettier
- [ ] Create GitHub repository
- [ ] Set up CI/CD (GitHub Actions)
- [ ] Configure pre-commit hooks (rustfmt, eslint)

---

## 13. Resources & References

### Typst
- Typst Documentation: https://typst.app/docs
- Typst GitHub: https://github.com/typst/typst
- Typst crate: https://crates.io/crates/typst

### Tauri
- Tauri Docs: https://tauri.app/v1/guides/
- Tauri + React: https://tauri.app/v1/guides/getting-started/setup/vite

### CodeMirror
- CodeMirror 6: https://codemirror.net/
- Language Support: https://codemirror.net/examples/lang-package/

### Inspiration
- Obsidian: https://obsidian.md
- Logseq: https://logseq.com
- Notion: https://notion.so

---

## Next Steps

1. **Validate architecture** - Review this document, adjust based on your specific needs
2. **Set up development environment** - Complete the checklist above
3. **Create project skeleton** - Initialize Tauri + React + Typst structure
4. **Build MVP** - Focus on Phase 1 tasks
5. **Iterate** - Get something working, then refine

---

*Document Version: 1.0*
*Last Updated: January 2025*
