import { useRef, useEffect } from "react";
import { Editor, EditorHandle } from "./components/Editor/Editor";
import { Preview } from "./components/Preview/Preview";
import { FileExplorer } from "./components/Sidebar/FileExplorer";
import { useEditorStore } from "./stores/editorStore";
import { useMenuHandler } from "./hooks/useMenuHandler";
import { getLastVault } from "./lib/tauri-api";
import "./App.css";

function App() {
  const editorRef = useRef<EditorHandle>(null);
  const { sidebarVisible, previewVisible, setVaultPath } = useEditorStore();

  useMenuHandler(
    () => editorRef.current?.getContent() ?? "",
    (content) => editorRef.current?.setContent(content),
  );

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
    </div>
  );
}

export default App;
