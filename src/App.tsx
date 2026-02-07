import { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import { Editor, EditorHandle } from "./components/Editor/Editor";
import { Preview } from "./components/Preview/Preview";
import { FileExplorer } from "./components/Sidebar/FileExplorer";
import {
  CommandPalette,
  Command,
} from "./components/CommandPalette/CommandPalette";
import { useEditorStore } from "./stores/editorStore";
import { useMenuHandler } from "./hooks/useMenuHandler";
import { getLastVault, readFile, indexVault } from "./lib/tauri-api";
import "./App.css";

function App() {
  const editorRef = useRef<EditorHandle>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const {
    sidebarVisible,
    previewVisible,
    setVaultPath,
    setContent,
    incrementIndexVersion,
    toggleSidebar,
    togglePreview,
  } = useEditorStore();

  const menuActions = useMenuHandler(
    () => editorRef.current?.getContent() ?? "",
    (content) => editorRef.current?.setContent(content),
  );

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  const commands: Command[] = useMemo(
    () => [
      {
        id: "new_file",
        label: "New File",
        shortcut: "Ctrl+N",
        action: menuActions.handleNewFile,
      },
      {
        id: "open_file",
        label: "Open File",
        shortcut: "Ctrl+O",
        action: menuActions.handleOpenFile,
      },
      {
        id: "open_folder",
        label: "Open Folder",
        shortcut: "Ctrl+Shift+O",
        action: menuActions.handleOpenFolder,
      },
      {
        id: "save",
        label: "Save",
        shortcut: "Ctrl+S",
        action: menuActions.handleSave,
      },
      {
        id: "save_as",
        label: "Save As...",
        shortcut: "Ctrl+Shift+S",
        action: menuActions.handleSaveAs,
      },
      {
        id: "export_pdf",
        label: "Export as PDF",
        shortcut: "Ctrl+E",
        action: menuActions.handleExportPdf,
      },
      {
        id: "toggle_sidebar",
        label: "Toggle Sidebar",
        shortcut: "Ctrl+B",
        action: toggleSidebar,
      },
      {
        id: "toggle_preview",
        label: "Toggle Preview",
        shortcut: "Ctrl+P",
        action: togglePreview,
      },
      {
        id: "find",
        label: "Find in Editor",
        shortcut: "Ctrl+F",
        action: () => editorRef.current?.openSearch(),
      },
      {
        id: "focus_editor",
        label: "Focus Editor",
        action: () => editorRef.current?.focus(),
      },
    ],
    [menuActions, toggleSidebar, togglePreview],
  );

  // Global keyboard shortcut for command palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "P") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Restore last opened vault on startup
  useEffect(() => {
    async function restoreVault() {
      try {
        const lastVault = await getLastVault();
        if (lastVault) {
          setVaultPath(lastVault);
        }
      } catch (error) {
        console.error("Failed to restore last vault:", error);
      }
    }
    restoreVault();
  }, [setVaultPath]);

  // Listen for file changes from the Rust file watcher
  useEffect(() => {
    const unlisten = listen<{ path: string; kind: string }>(
      "file-changed",
      async (event) => {
        const { path, kind } = event.payload;
        console.log(`File ${kind}: ${path}`);

        // Re-index vault on any .typ file change
        try {
          await indexVault();
          incrementIndexVersion();
        } catch (err) {
          console.error("Failed to re-index after file change:", err);
        }

        // Reload the file if it's currently open and was modified externally
        const openPath = useEditorStore.getState().currentFilePath;
        if (openPath && path === openPath && kind === "modified") {
          try {
            const content = await readFile(path);
            const currentContent = editorRef.current?.getContent() ?? "";
            if (content !== currentContent) {
              editorRef.current?.setContent(content);
              setContent(content);
            }
          } catch (error) {
            console.error("Failed to reload changed file:", error);
          }
        }
      },
    );

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [incrementIndexVersion, setContent]);

  return (
    <div className="app">
      {sidebarVisible && (
        <aside className="sidebar">
          <FileExplorer />
        </aside>
      )}
      <main className="main-content">
        <div className={`editor-pane ${!previewVisible ? "full-width" : ""}`}>
          <Editor ref={editorRef} />
        </div>
        {previewVisible && (
          <div className="preview-pane">
            <Preview />
          </div>
        )}
      </main>
      <CommandPalette
        commands={commands}
        isOpen={paletteOpen}
        onClose={closePalette}
      />
    </div>
  );
}

export default App;
