# Typst PKM

A personal knowledge management application powered by [Typst](https://typst.app), built with Tauri, React, and TypeScript.

## Features

- **Typst Editor**: Write documents in Typst markup with live preview
- **Wiki-style Linking**: Link documents with `[[Document Name]]` syntax
- **Tags**: Organize notes with `#tags` (use in comments: `// #tag`)
- **Backlinks**: See which documents link to the current note
- **Full-text Search**: Search across all documents with Tantivy
- **Knowledge Graph**: Visualize document connections (coming soon)

## Screenshots

*Coming soon*

## Installation

### Prerequisites

#### All Platforms

- [Node.js](https://nodejs.org/) 18+ 
- [pnpm](https://pnpm.io/) (recommended) or npm
- [Rust](https://rustup.rs/) toolchain

#### Linux (Debian/Ubuntu)

```bash
# Install system dependencies
sudo apt update
sudo apt install -y \
    build-essential \
    libwebkit2gtk-4.1-dev \
    libssl-dev \
    libgtk-3-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source $HOME/.cargo/env

# Install Node.js (via nvm recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20

# Install pnpm
npm install -g pnpm
```

#### macOS

```bash
# Install Xcode Command Line Tools
xcode-select --install

# Install Homebrew (if not installed)
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source $HOME/.cargo/env

# Install Node.js
brew install node

# Install pnpm
npm install -g pnpm
```

#### Windows

1. Install [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with "Desktop development with C++" workload
2. Install [WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (usually pre-installed on Windows 10/11)
3. Install [Rust](https://rustup.rs/) - download and run rustup-init.exe
4. Install [Node.js](https://nodejs.org/) LTS version
5. Install pnpm: `npm install -g pnpm`

### Build & Run

```bash
# Clone the repository
git clone https://github.com/yourusername/typst-pkm.git
cd typst-pkm

# Install dependencies
pnpm install

# Run in development mode
pnpm tauri dev

# Build for production
pnpm tauri build
```

The production build will be in `src-tauri/target/release/bundle/`.

## Usage

### Getting Started

1. Launch the application
2. Open a folder (File → Open Folder or `Ctrl+Shift+O`)
3. Create or edit `.typ` files in the folder
4. Your documents are automatically indexed for search and linking

### Wiki Links

Link to other documents using double brackets:

```typst
See [[Other Document]] for more details.
See [[Other Document|custom text]] for a custom link text.
See [[Other Document#section]] to link to a specific section.
```

### Tags

Add tags in comments to categorize your notes:

```typst
= My Note

// #project #important #todo

Content goes here...
```

Tags are indexed and browsable in the Tags panel.

### Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| New File | `Ctrl+N` |
| Open File | `Ctrl+O` |
| Open Folder | `Ctrl+Shift+O` |
| Save | `Ctrl+S` |
| Save As | `Ctrl+Shift+S` |
| Toggle Sidebar | `Ctrl+B` |
| Toggle Preview | `Ctrl+P` |
| Find | `Ctrl+F` |

## Project Structure

```
typst-pkm/
├── src/                          # React Frontend
│   ├── components/
│   │   ├── Editor/               # CodeMirror editor
│   │   ├── Preview/              # Typst preview pane
│   │   └── Sidebar/              # File explorer, search, tags, backlinks
│   ├── hooks/                    # React hooks
│   ├── lib/                      # Tauri API wrappers
│   └── stores/                   # Zustand state management
│
├── src-tauri/                    # Rust Backend
│   ├── src/
│   │   ├── database/             # SQLite operations
│   │   ├── parser/               # Wiki-link and tag parsing
│   │   ├── search/               # Tantivy full-text search
│   │   └── typst_compiler/       # Typst integration
│   └── fonts/                    # Embedded fonts
│
├── PROGRESS.md                   # Development progress tracker
└── typst-pkm-architecture.md     # Architecture documentation
```

## Technology Stack

| Component | Technology |
|-----------|------------|
| Framework | [Tauri 2](https://tauri.app/) |
| Frontend | React 19 + TypeScript |
| Editor | [CodeMirror 6](https://codemirror.net/) |
| State | [Zustand](https://zustand-demo.pmnd.rs/) |
| Typst | [typst](https://crates.io/crates/typst) 0.13 |
| Database | [SQLite](https://www.sqlite.org/) via rusqlite |
| Search | [Tantivy](https://github.com/quickwit-oss/tantivy) |

## Development

### Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/)
  - [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode)
  - [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
  - [Typst LSP](https://marketplace.visualstudio.com/items?itemName=nvarner.typst-lsp)

### Running Tests

```bash
# Run Rust tests
cd src-tauri
cargo test

# Run frontend tests (if configured)
pnpm test
```

## Roadmap

- [x] Phase 1: Foundation (MVP) - Editor, preview, file explorer
- [x] Phase 2: Knowledge Management - Links, tags, search, backlinks
- [x] Phase 3: PDF Export - Export documents to PDF
- [ ] Phase 4: Advanced Editor - Typst syntax highlighting, autocomplete
- [ ] Phase 5: Visualization - Knowledge graph, outline panel
- [ ] Phase 6: HTML Export & Publishing
- [ ] Phase 7: React Integration - Interactive components in documents

See [PROGRESS.md](PROGRESS.md) for detailed progress tracking.

## License

MIT

## Acknowledgments

- [Typst](https://typst.app/) - Modern typesetting system
- [Tauri](https://tauri.app/) - Desktop app framework
- [Obsidian](https://obsidian.md/) - Inspiration for knowledge management features
