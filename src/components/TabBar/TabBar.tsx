import { useCallback } from "react";
import {
  useEditorStore,
  tabEditorStates,
  selectTabs,
  selectActiveTabId,
} from "../../stores/editorStore";
import "./TabBar.css";

export function TabBar() {
  const tabs = useEditorStore(selectTabs);
  const activeTabId = useEditorStore(selectActiveTabId);
  const activateTab = useEditorStore((s) => s.activateTab);
  const closeTab = useEditorStore((s) => s.closeTab);

  const handleClose = useCallback(
    (e: React.MouseEvent, tabId: string) => {
      e.stopPropagation();
      const tab = useEditorStore.getState().tabs.find((t) => t.id === tabId);
      if (tab?.isDirty) {
        if (
          !window.confirm(`"${tab.title}" has unsaved changes. Close anyway?`)
        ) {
          return;
        }
      }
      tabEditorStates.delete(tabId);
      closeTab(tabId);
    },
    [closeTab],
  );

  const handleMouseDown = useCallback(
    (e: React.MouseEvent, tabId: string) => {
      // Middle-click to close
      if (e.button === 1) {
        e.preventDefault();
        handleClose(e, tabId);
      }
    },
    [handleClose],
  );

  if (tabs.length === 0) return null;

  return (
    <div className="tab-bar">
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className={`tab ${tab.id === activeTabId ? "tab-active" : ""}`}
          onClick={() => activateTab(tab.id)}
          onMouseDown={(e) => handleMouseDown(e, tab.id)}
        >
          <span className="tab-title">
            {tab.isDirty && <span className="tab-dirty">●</span>}
            {tab.title}
          </span>
          <button
            className="tab-close"
            onClick={(e) => handleClose(e, tab.id)}
            title="Close"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
