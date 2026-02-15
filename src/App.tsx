import { useRef, useEffect, useState, useMemo, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import { Editor, EditorHandle } from "./components/Editor/Editor";
import { Preview } from "./components/Preview/Preview";
import { FileExplorer } from "./components/Sidebar/FileExplorer";
import { TabBar } from "./components/TabBar/TabBar";
import { KnowledgeGraph } from "./components/Graph/KnowledgeGraph";
import { Assistant } from "./components/Assistant/Assistant";
import {
  CommandPalette,
  Command,
} from "./components/CommandPalette/CommandPalette";
import {
  useEditorStore,
  tabEditorStates,
  selectSidebarVisible,
  selectPreviewVisible,
  selectRightPanel,
} from "./stores/editorStore";
import { useMenuHandler } from "./hooks/useMenuHandler";
import { useOpenFile } from "./hooks/useOpenFile";
import { getLastVault, readFile, indexVault } from "./lib/tauri-api";
import "./App.css";

function App() {
  const editorRef = useRef<EditorHandle>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const sidebarVisible = useEditorStore(selectSidebarVisible);
  const previewVisible = useEditorStore(selectPreviewVisible);
  const rightPanel = useEditorStore(selectRightPanel);
  const setVaultPath = useEditorStore((s) => s.setVaultPath);
  const incrementIndexVersion = useEditorStore((s) => s.incrementIndexVersion);
  const toggleSidebar = useEditorStore((s) => s.toggleSidebar);
  const togglePreview = useEditorStore((s) => s.togglePreview);
  const toggleRightPanel = useEditorStore((s) => s.toggleRightPanel);

  const openFile = useOpenFile();

  const menuActions = useMenuHandler(
    () => editorRef.current?.getContent() ?? "",
  );

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  // Close active tab with dirty check
  const handleCloseActiveTab = useCallback(() => {
    const store = useEditorStore.getState();
    const { activeTabId, tabs } = store;
    if (!activeTabId) return;
    const tab = tabs.find((t) => t.id === activeTabId);
    if (tab?.isDirty) {
      if (
        !window.confirm(`"${tab.title}" has unsaved changes. Close anyway?`)
      ) {
        return;
      }
    }
    tabEditorStates.delete(activeTabId);
    store.closeTab(activeTabId);
  }, []);

  // Cycle to next/previous tab
  const handleNextTab = useCallback(() => {
    const { tabs, activeTabId, activateTab } = useEditorStore.getState();
    if (tabs.length < 2) return;
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    const nextIdx = (idx + 1) % tabs.length;
    activateTab(tabs[nextIdx].id);
  }, []);

  const handlePrevTab = useCallback(() => {
    const { tabs, activeTabId, activateTab } = useEditorStore.getState();
    if (tabs.length < 2) return;
    const idx = tabs.findIndex((t) => t.id === activeTabId);
    const prevIdx = (idx - 1 + tabs.length) % tabs.length;
    activateTab(tabs[prevIdx].id);
  }, []);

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
      {
        id: "close_tab",
        label: "Close Tab",
        shortcut: "Ctrl+W",
        action: handleCloseActiveTab,
      },
      {
        id: "toggle_graph",
        label: "Toggle Graph View",
        shortcut: "Ctrl+Shift+G",
        action: toggleRightPanel,
      },
      {
        id: "toggle_assistant",
        label: "Toggle AI Assistant",
        shortcut: "Ctrl+Shift+A",
        action: () => {
          const store = useEditorStore.getState();
          if (store.rightPanel === "assistant") {
            store.setRightPanel("preview");
          } else {
            store.setRightPanel("assistant");
            store.setPreviewVisible(true);
          }
        },
      },
    ],
    [
      menuActions,
      toggleSidebar,
      togglePreview,
      handleCloseActiveTab,
      toggleRightPanel,
    ],
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "P") {
        e.preventDefault();
        setPaletteOpen((open) => !open);
      } else if (e.ctrlKey && e.shiftKey && e.key === "G") {
        e.preventDefault();
        toggleRightPanel();
      } else if (e.ctrlKey && e.shiftKey && e.key === "A") {
        e.preventDefault();
        const store = useEditorStore.getState();
        if (store.rightPanel === "assistant") {
          store.setRightPanel("preview");
        } else {
          store.setRightPanel("assistant");
          store.setPreviewVisible(true);
        }
      } else if (e.ctrlKey && e.key === "w") {
        e.preventDefault();
        handleCloseActiveTab();
      } else if (e.ctrlKey && e.key === "Tab") {
        e.preventDefault();
        if (e.shiftKey) {
          handlePrevTab();
        } else {
          handleNextTab();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseActiveTab, handleNextTab, handlePrevTab, toggleRightPanel]);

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

        // Reload the file if it's open in any tab and was modified externally
        if (kind === "modified") {
          const { tabs } = useEditorStore.getState();
          const openTab = tabs.find((t) => t.filePath === path);
          if (openTab) {
            try {
              const content = await readFile(path);
              // Only reload if content actually differs
              const cmState = tabEditorStates.get(openTab.id);
              const currentContent = cmState?.doc.toString() ?? "";
              if (content !== currentContent) {
                // If this is the active tab, update the editor view
                const { activeTabId } = useEditorStore.getState();
                if (openTab.id === activeTabId) {
                  editorRef.current?.setContent(content);
                } else {
                  // For background tabs, replace the stored EditorState
                  tabEditorStates.delete(openTab.id);
                  useEditorStore
                    .getState()
                    .updateTab(openTab.id, { initialContent: content });
                }
              }
            } catch (error) {
              console.error("Failed to reload changed file:", error);
            }
          }
        }
      },
    );

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [incrementIndexVersion]);

  return (
    <div className="app">
      {sidebarVisible && (
        <aside className="sidebar">
          <FileExplorer onFileSelect={openFile} />
        </aside>
      )}
      <main className="main-content">
        <TabBar />
        <div className="content-area">
          <div className={`editor-pane ${!previewVisible ? "full-width" : ""}`}>
            <Editor ref={editorRef} />
          </div>
          {previewVisible && (
            <div className="preview-pane">
              {rightPanel === "preview" ? (
                <Preview />
              ) : rightPanel === "graph" ? (
                <KnowledgeGraph onOpenFile={openFile} />
              ) : (
                <Assistant
                  getEditorContent={() => editorRef.current?.getContent() ?? ""}
                  getEditorSelection={() =>
                    editorRef.current?.getSelection() ?? null
                  }
                  onApplyEdits={(edits) => {
                    const currentContent =
                      editorRef.current?.getContent() ?? "";
                    let result = currentContent;
                    for (const edit of edits) {
                      const idx = result.indexOf(edit.search);
                      if (idx === -1) {
                        console.warn(
                          "Search text not found:",
                          edit.search.slice(0, 80),
                        );
                        continue;
                      }
                      result =
                        result.slice(0, idx) +
                        edit.replace +
                        result.slice(idx + edit.search.length);
                    }
                    if (result !== currentContent) {
                      editorRef.current?.setContent(result);
                      useEditorStore.getState().setRightPanel("preview");
                      setTimeout(() => editorRef.current?.focus(), 0);
                    }
                  }}
                  onApplyFullReplace={(code) => {
                    editorRef.current?.setContent(code);
                    useEditorStore.getState().setRightPanel("preview");
                    setTimeout(() => editorRef.current?.focus(), 0);
                  }}
                />
              )}
            </div>
          )}
        </div>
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
