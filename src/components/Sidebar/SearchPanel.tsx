import { useState, useCallback } from "react";
import { searchDocuments, SearchResult } from "../../lib/tauri-api";
import { useEditorStore, selectVaultPath } from "../../stores/editorStore";
import "./SearchPanel.css";

interface SearchPanelProps {
  onOpenFile: (path: string) => void;
}

export function SearchPanel({ onOpenFile }: SearchPanelProps) {
  const vaultPath = useEditorStore(selectVaultPath);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = useCallback(async () => {
    if (!query.trim() || !vaultPath) {
      setResults([]);
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      const searchResults = await searchDocuments(query, 20);
      setResults(searchResults);
    } catch (e) {
      console.error("Search failed:", e);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, vaultPath]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        handleSearch();
      }
    },
    [handleSearch],
  );

  const handleResultClick = (path: string) => {
    if (vaultPath) {
      const fullPath = `${vaultPath}/${path}`;
      onOpenFile(fullPath);
    }
  };

  return (
    <div className="search-panel">
      <div className="search-header">
        <span className="search-icon">🔍</span>
        <span>Search</span>
      </div>

      <div className="search-input-container">
        <input
          type="text"
          className="search-input"
          placeholder="Search documents..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          className="search-button"
          onClick={handleSearch}
          disabled={loading}
        >
          {loading ? "..." : "→"}
        </button>
      </div>

      <div className="search-results">
        {loading && <div className="search-loading">Searching...</div>}

        {!loading && searched && results.length === 0 && (
          <div className="search-empty">No results found</div>
        )}

        {!loading &&
          results.map((result, index) => (
            <div
              key={`${result.path}-${index}`}
              className="search-result"
              onClick={() => handleResultClick(result.path)}
            >
              <div className="search-result-title">{result.title}</div>
              <div className="search-result-path">{result.path}</div>
              <div className="search-result-snippet">{result.snippet}</div>
            </div>
          ))}
      </div>
    </div>
  );
}
