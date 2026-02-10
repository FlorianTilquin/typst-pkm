import { useEffect, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import { useEditorStore } from "../stores/editorStore";
import {
  readFile,
  writeFile,
  openFileDialog,
  openFolderDialog,
  saveFileDialog,
  savePdfDialog,
  exportPdf,
  saveLastVault,
} from "../lib/tauri-api";

export function useMenuHandler(getEditorContent: () => string) {
  const { toggleSidebar, togglePreview } = useEditorStore();

  const handleNewFile = useCallback(() => {
    useEditorStore.getState().openTab(null, "");
  }, []);

  const handleOpenFile = useCallback(async () => {
    const path = await openFileDialog();
    if (path) {
      try {
        const content = await readFile(path);
        useEditorStore.getState().openTab(path, content);
      } catch (error) {
        console.error("Failed to open file:", error);
      }
    }
  }, []);

  const handleOpenFolder = useCallback(async () => {
    const vaultPath = useEditorStore.getState().vaultPath;
    const path = await openFolderDialog(vaultPath ?? undefined);
    if (path) {
      useEditorStore.getState().setVaultPath(path);
      saveLastVault(path).catch((err) =>
        console.error("Failed to save vault path:", err),
      );
    }
  }, []);

  const handleSave = useCallback(async () => {
    const content = getEditorContent();
    const store = useEditorStore.getState();
    const { activeTabId, tabs } = store;
    if (!activeTabId) return;

    const tab = tabs.find((t) => t.id === activeTabId);
    if (!tab) return;

    if (tab.filePath) {
      try {
        await writeFile(tab.filePath, content);
        store.setIsDirty(false);
        store.incrementIndexVersion();
      } catch (error) {
        console.error("Failed to save file:", error);
      }
    } else {
      // No file path yet — do Save As
      const path = await saveFileDialog();
      if (path) {
        try {
          await writeFile(path, content);
          store.updateTabFilePath(activeTabId, path);
          store.setIsDirty(false);
          store.incrementIndexVersion();
        } catch (error) {
          console.error("Failed to save file:", error);
        }
      }
    }
  }, [getEditorContent]);

  const handleSaveAs = useCallback(async () => {
    const content = getEditorContent();
    const store = useEditorStore.getState();
    const { activeTabId, tabs } = store;
    if (!activeTabId) return;

    const tab = tabs.find((t) => t.id === activeTabId);
    const path = await saveFileDialog(tab?.filePath ?? undefined);
    if (path) {
      try {
        await writeFile(path, content);
        store.updateTabFilePath(activeTabId, path);
        store.setIsDirty(false);
        store.incrementIndexVersion();
      } catch (error) {
        console.error("Failed to save file:", error);
      }
    }
  }, [getEditorContent]);

  const handleExportPdf = useCallback(async () => {
    const content = getEditorContent();
    const store = useEditorStore.getState();
    const tab = store.tabs.find((t) => t.id === store.activeTabId);
    const defaultPath = tab?.filePath?.replace(/\.typ$/, ".pdf");
    const outputPath = await savePdfDialog(defaultPath);

    if (outputPath) {
      try {
        const result = await exportPdf(content, store.vaultPath, outputPath);
        if (!result.success) {
          console.error("PDF export failed:", result.error);
          alert(`PDF export failed: ${result.error}`);
        }
      } catch (error) {
        console.error("Failed to export PDF:", error);
        alert(`Failed to export PDF: ${error}`);
      }
    }
  }, [getEditorContent]);

  useEffect(() => {
    const unlisten = listen<string>("menu-event", (event) => {
      const menuId = event.payload;

      switch (menuId) {
        case "new_file":
          handleNewFile();
          break;
        case "open_file":
          handleOpenFile();
          break;
        case "open_folder":
          handleOpenFolder();
          break;
        case "save":
          handleSave();
          break;
        case "save_as":
          handleSaveAs();
          break;
        case "export_pdf":
          handleExportPdf();
          break;
        case "toggle_sidebar":
          toggleSidebar();
          break;
        case "toggle_preview":
          togglePreview();
          break;
        default:
          console.log("Unhandled menu event:", menuId);
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, [
    handleNewFile,
    handleOpenFile,
    handleOpenFolder,
    handleSave,
    handleSaveAs,
    handleExportPdf,
    toggleSidebar,
    togglePreview,
  ]);

  return {
    handleNewFile,
    handleOpenFile,
    handleOpenFolder,
    handleSave,
    handleSaveAs,
    handleExportPdf,
  };
}
