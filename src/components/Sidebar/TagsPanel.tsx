import { useEffect, useState } from "react";
import {
  getAllTags,
  getDocumentsByTag,
  TagResult,
  DocumentRef,
} from "../../lib/tauri-api";
import {
  useEditorStore,
  selectVaultPath,
  selectIndexVersion,
} from "../../stores/editorStore";
import "./TagsPanel.css";

interface TagsPanelProps {
  onOpenFile: (path: string) => void;
}

export function TagsPanel({ onOpenFile }: TagsPanelProps) {
  const vaultPath = useEditorStore(selectVaultPath);
  const indexVersion = useEditorStore(selectIndexVersion);
  const [tags, setTags] = useState<TagResult[]>([]);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [tagDocs, setTagDocs] = useState<DocumentRef[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function fetchTags() {
      if (!vaultPath) {
        setTags([]);
        return;
      }

      try {
        const results = await getAllTags();
        setTags(results);
      } catch (e) {
        console.error("Failed to load tags:", e);
        setTags([]);
      }
    }

    fetchTags();
  }, [vaultPath, indexVersion]);

  const handleTagClick = async (tagName: string) => {
    if (selectedTag === tagName) {
      setSelectedTag(null);
      setTagDocs([]);
      return;
    }

    setSelectedTag(tagName);
    setLoading(true);

    try {
      const docs = await getDocumentsByTag(tagName);
      setTagDocs(docs);
    } catch (e) {
      console.error("Failed to load documents for tag:", e);
      setTagDocs([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDocClick = (docPath: string) => {
    if (vaultPath) {
      const fullPath = `${vaultPath}/${docPath}`;
      onOpenFile(fullPath);
    }
  };

  return (
    <div className="tags-panel">
      <div className="tags-header">
        <span className="tags-icon">#</span>
        <span>Tags</span>
        {tags.length > 0 && <span className="tags-total">{tags.length}</span>}
      </div>

      <div className="tags-content">
        {tags.length === 0 && <div className="tags-empty">No tags found</div>}

        {tags.map((tag) => (
          <div key={tag.name} className="tag-group">
            <div
              className={`tag-item ${selectedTag === tag.name ? "selected" : ""}`}
              onClick={() => handleTagClick(tag.name)}
            >
              <span className="tag-name">#{tag.name}</span>
              <span className="tag-count">{tag.count}</span>
            </div>

            {selectedTag === tag.name && (
              <div className="tag-docs">
                {loading && <div className="tag-docs-loading">Loading...</div>}
                {!loading && tagDocs.length === 0 && (
                  <div className="tag-docs-empty">No documents</div>
                )}
                {!loading &&
                  tagDocs.map((doc) => (
                    <div
                      key={doc.path}
                      className="tag-doc-item"
                      onClick={() => handleDocClick(doc.path)}
                    >
                      {doc.title}
                    </div>
                  ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
