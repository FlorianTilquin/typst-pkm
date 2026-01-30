import { Editor } from "./components/Editor/Editor";
import { Preview } from "./components/Preview/Preview";
import { FileExplorer } from "./components/Sidebar/FileExplorer";
import "./App.css";

function App() {
  return (
    <div className="app">
      <aside className="sidebar">
        <FileExplorer />
      </aside>
      <main className="main-content">
        <div className="editor-pane">
          <Editor />
        </div>
        <div className="preview-pane">
          <Preview />
        </div>
      </main>
    </div>
  );
}

export default App;
