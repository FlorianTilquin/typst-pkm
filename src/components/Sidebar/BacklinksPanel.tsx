import { useEffect, useState } from "react";
import { getBacklinks, BacklinkResult } from "../../lib/tauri-api";
import {
  useEditorStore,
  selectActiveFilePath,
  selectVaultPath,
  selectIndexVersion,
} from "../../stores/editorStore";
import "./BacklinksPanel.css";

interface BacklinksPanelProps {
  onOpenFile: (path: string) => void;
}

export function BacklinksPanel({ onOpenFile }: BacklinksPanelProps) {
  const currentFilePath = useEditorStore(selectActiveFilePath);
  const vaultPath = useEditorStore(selectVaultPath);
  const indexVersion = useEditorStore(selectIndexVersion);
  const [backlinks, setBacklinks] = useState<BacklinkResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchBacklinks() {
      if (!currentFilePath || !vaultPath) {
        setBacklinks([]);
        return;
      }

      // Get relative path from vault
      const relativePath = currentFilePath.startsWith(vaultPath)
        ? currentFilePath.slice(vaultPath.length + 1)
        : currentFilePath;

      setLoading(true);
      setError(null);

      try {
        const results = await getBacklinks(relativePath);
        setBacklinks(results);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load backlinks");
        setBacklinks([]);
      } finally {
        setLoading(false);
      }
    }

    fetchBacklinks();
  }, [currentFilePath, vaultPath, indexVersion]);

  const handleClick = (sourcePath: string) => {
    if (vaultPath) {
      const fullPath = `${vaultPath}/${sourcePath}`;
      onOpenFile(fullPath);
    }
  };

  return (
    <div className="backlinks-panel">
      <div className="backlinks-header">
        <span className="backlinks-icon">←</span>
        <span>Backlinks</span>
        {backlinks.length > 0 && (
          <span className="backlinks-count">{backlinks.length}</span>
        )}
      </div>

      <div className="backlinks-content">
        {loading && <div className="backlinks-loading">Loading...</div>}

        {error && <div className="backlinks-error">{error}</div>}

        {!loading && !error && backlinks.length === 0 && (
          <div className="backlinks-empty">No backlinks found</div>
        )}

        {!loading &&
          !error &&
          backlinks.map((backlink, index) => (
            <div
              key={`${backlink.source_path}-${backlink.line_number}-${index}`}
              className="backlink-item"
              onClick={() => handleClick(backlink.source_path)}
            >
              <div className="backlink-title">{backlink.source_title}</div>
              <div className="backlink-meta">
                <span className="backlink-path">{backlink.source_path}</span>
                <span className="backlink-line">
                  Line {backlink.line_number}
                </span>
              </div>
              {backlink.context && (
                <div className="backlink-context">{backlink.context}</div>
              )}
            </div>
          ))}
      </div>
    </div>
  );
}
