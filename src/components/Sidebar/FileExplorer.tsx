import { useState, useCallback, useEffect } from "react";
import {
  FileEntry,
  listDirectory,
  readFile,
  initVault,
  indexVault,
} from "../../lib/tauri-api";
import { useEditorStore } from "../../stores/editorStore";
import { SearchPanel } from "./SearchPanel";
import { BacklinksPanel } from "./BacklinksPanel";
import { TagsPanel } from "./TagsPanel";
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
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [indexStatus, setIndexStatus] = useState<string | null>(null);
  const {
    vaultPath,
    setContent,
    setCurrentFilePath,
    setIsDirty,
    incrementIndexVersion,
    indexVersion,
  } = useEditorStore();

  const loadDirectory = useCallback(async (path: string) => {
    if (!path) return;
    try {
      setError(null);
      const files = await listDirectory(path);
      setEntries(files);
    } catch (err) {
      setError(String(err));
      setEntries([]);
    }
  }, []);

  // Initialize vault and index when vaultPath changes
  useEffect(() => {
    async function initAndIndex() {
      if (!vaultPath) return;

      try {
        await initVault(vaultPath);
        setIndexStatus("Indexing...");

        const result = await indexVault();
        if (result.errors.length > 0) {
          console.warn("Indexing errors:", result.errors);
        }
        setIndexStatus(`Indexed ${result.indexed} documents`);

        // Signal that indexing is complete so panels can refresh
        incrementIndexVersion();

        // Clear status after a moment
        setTimeout(() => setIndexStatus(null), 2000);
      } catch (err) {
        console.error("Failed to initialize vault:", err);
        setIndexStatus(null);
      }

      loadDirectory(vaultPath);
    }

    initAndIndex();
  }, [vaultPath, loadDirectory, incrementIndexVersion]);

  // Refresh directory listing when files change (via watcher)
  useEffect(() => {
    if (vaultPath && indexVersion > 0) {
      loadDirectory(vaultPath);
    }
  }, [indexVersion, vaultPath, loadDirectory]);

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

  const folderName = vaultPath ? vaultPath.split("/").pop() : "No folder open";

  return (
    <div className="file-explorer">
      <div className="file-explorer-header">
        <span className="file-explorer-title">{folderName}</span>
        {indexStatus && <span className="index-status">{indexStatus}</span>}
      </div>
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
            Use File → Open Folder to browse files
          </div>
        )}
      </div>

      <SearchPanel onOpenFile={handleFileSelect} />
      <BacklinksPanel onOpenFile={handleFileSelect} />
      <TagsPanel onOpenFile={handleFileSelect} />
    </div>
  );
}
