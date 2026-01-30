import { useRef } from "react";
import { Editor, EditorHandle } from "./components/Editor/Editor";
import { Preview } from "./components/Preview/Preview";
import { FileExplorer } from "./components/Sidebar/FileExplorer";
import { useEditorStore } from "./stores/editorStore";
import { useMenuHandler } from "./hooks/useMenuHandler";
import "./App.css";

function App() {
  const editorRef = useRef<EditorHandle>(null);
  const { sidebarVisible, previewVisible } = useEditorStore();

  useMenuHandler(
    () => editorRef.current?.getContent() ?? "",
    (content) => editorRef.current?.setContent(content),
  );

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
