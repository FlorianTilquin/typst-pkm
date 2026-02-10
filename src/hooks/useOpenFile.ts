import { useCallback } from "react";
import { useEditorStore } from "../stores/editorStore";
import { readFile } from "../lib/tauri-api";

export function useOpenFile() {
  return useCallback(async (filePath: string) => {
    try {
      const content = await readFile(filePath);
      useEditorStore.getState().openTab(filePath, content);
    } catch (error) {
      console.error("Failed to open file:", error);
    }
  }, []);
}
