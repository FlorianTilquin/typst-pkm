import { useState, useCallback } from "react";
import { FileEntry, listDirectory, readFile } from "../../lib/tauri-api";
import { useEditorStore } from "../../stores/editorStore";
import "./FileExplorer.css";

interface FileTreeItemProps {
  entry: FileEntry;
  onFileSelect: (path: string) => void;
}

function FileTreeItem({ entry, onFileSelect }: FileTreeItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [children, setChildren] = useState<FileEntry[]>([]);

  const handleClick = useCallback(async () => {
    if (entry.is_directory) {
      if (!isExpanded) {
        try {
          const entries = await listDirectory(entry.path);
          setChildren(entries);
        } catch (error) {
          console.error("Failed to list directory:", error);
        }
      }
      setIsExpanded(!isExpanded);
    } else if (entry.is_typst_file) {
      onFileSelect(entry.path);
    }
  }, [entry, isExpanded, onFileSelect]);

  return (
    <div className="file-tree-item">
      <div
        className={`file-tree-row ${entry.is_typst_file ? "typst-file" : ""}`}
        onClick={handleClick}
      >
        <span className="file-icon">
          {entry.is_directory ? (isExpanded ? "📂" : "📁") : "📄"}
        </span>
        <span className="file-name">{entry.name}</span>
      </div>
      {isExpanded && children.length > 0 && (
        <div className="file-tree-children">
          {children.map((child) => (
            <FileTreeItem
              key={child.path}
              entry={child}
              onFileSelect={onFileSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function FileExplorer() {
  const [rootPath, setRootPath] = useState<string>("");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { setContent, setCurrentFilePath, setVaultPath, setIsDirty } =
    useEditorStore();

  const loadDirectory = useCallback(
    async (path: string) => {
      if (!path) return;
      try {
        setError(null);
        const files = await listDirectory(path);
        setEntries(files);
        setVaultPath(path);
      } catch (err) {
        setError(String(err));
        setEntries([]);
      }
    },
    [setVaultPath],
  );

  const handleFileSelect = useCallback(
    async (path: string) => {
      try {
        const content = await readFile(path);
        setContent(content);
        setCurrentFilePath(path);
        setIsDirty(false);
      } catch (error) {
        console.error("Failed to read file:", error);
      }
    },
    [setContent, setCurrentFilePath, setIsDirty],
  );

  const handlePathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadDirectory(rootPath);
  };

  return (
    <div className="file-explorer">
      <div className="file-explorer-header">
        <span className="file-explorer-title">Files</span>
      </div>
      <form className="path-input-form" onSubmit={handlePathSubmit}>
        <input
          type="text"
          className="path-input"
          placeholder="Enter vault path..."
          value={rootPath}
          onChange={(e) => setRootPath(e.target.value)}
        />
        <button type="submit" className="path-submit">
          Open
        </button>
      </form>
      <div className="file-tree">
        {error ? (
          <div className="file-explorer-error">{error}</div>
        ) : entries.length > 0 ? (
          entries.map((entry) => (
            <FileTreeItem
              key={entry.path}
              entry={entry}
              onFileSelect={handleFileSelect}
            />
          ))
        ) : (
          <div className="file-explorer-empty">
            Enter a folder path above to browse files
          </div>
        )}
      </div>
    </div>
  );
}
