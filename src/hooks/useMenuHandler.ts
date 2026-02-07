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

export function useMenuHandler(
  getEditorContent: () => string,
  setEditorContent: (content: string) => void,
) {
  const {
    currentFilePath,
    setCurrentFilePath,
    vaultPath,
    setVaultPath,
    setContent,
    setIsDirty,
    toggleSidebar,
    togglePreview,
    incrementIndexVersion,
  } = useEditorStore();

  const handleNewFile = useCallback(() => {
    setEditorContent("");
    setContent("");
    setCurrentFilePath(null);
    setIsDirty(false);
  }, [setEditorContent, setContent, setCurrentFilePath, setIsDirty]);

  const handleOpenFile = useCallback(async () => {
    const path = await openFileDialog();
    if (path) {
      try {
        const content = await readFile(path);
        setEditorContent(content);
        setContent(content);
        setCurrentFilePath(path);
        setIsDirty(false);
      } catch (error) {
        console.error("Failed to open file:", error);
      }
    }
  }, [setEditorContent, setContent, setCurrentFilePath, setIsDirty]);

  const handleOpenFolder = useCallback(async () => {
    const path = await openFolderDialog(vaultPath ?? undefined);
    if (path) {
      setVaultPath(path);
      saveLastVault(path).catch((err) =>
        console.error("Failed to save vault path:", err),
      );
    }
  }, [vaultPath, setVaultPath]);

  const handleSave = useCallback(async () => {
    const content = getEditorContent();
    if (currentFilePath) {
      try {
        await writeFile(currentFilePath, content);
        setContent(content);
        setIsDirty(false);
        incrementIndexVersion();
      } catch (error) {
        console.error("Failed to save file:", error);
      }
    } else {
      // No current file, do Save As
      const path = await saveFileDialog();
      if (path) {
        try {
          await writeFile(path, content);
          setContent(content);
          setCurrentFilePath(path);
          setIsDirty(false);
          incrementIndexVersion();
        } catch (error) {
          console.error("Failed to save file:", error);
        }
      }
    }
  }, [
    currentFilePath,
    getEditorContent,
    setContent,
    setCurrentFilePath,
    setIsDirty,
    incrementIndexVersion,
  ]);

  const handleSaveAs = useCallback(async () => {
    const content = getEditorContent();
    const path = await saveFileDialog(currentFilePath ?? undefined);
    if (path) {
      try {
        await writeFile(path, content);
        setContent(content);
        setCurrentFilePath(path);
        setIsDirty(false);
        incrementIndexVersion();
      } catch (error) {
        console.error("Failed to save file:", error);
      }
    }
  }, [
    currentFilePath,
    getEditorContent,
    setContent,
    setCurrentFilePath,
    setIsDirty,
    incrementIndexVersion,
  ]);

  const handleExportPdf = useCallback(async () => {
    const content = getEditorContent();
    const defaultPath = currentFilePath?.replace(/\.typ$/, ".pdf");
    const outputPath = await savePdfDialog(defaultPath);

    if (outputPath) {
      try {
        const result = await exportPdf(content, vaultPath, outputPath);
        if (!result.success) {
          console.error("PDF export failed:", result.error);
          alert(`PDF export failed: ${result.error}`);
        }
      } catch (error) {
        console.error("Failed to export PDF:", error);
        alert(`Failed to export PDF: ${error}`);
      }
    }
  }, [currentFilePath, getEditorContent, vaultPath]);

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
