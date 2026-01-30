import { create } from "zustand";
import { CompileResult } from "../lib/tauri-api";

interface EditorState {
  content: string;
  currentFilePath: string | null;
  vaultPath: string | null;
  compileResult: CompileResult | null;
  isCompiling: boolean;
  isDirty: boolean;

  setContent: (content: string) => void;
  setCurrentFilePath: (path: string | null) => void;
  setVaultPath: (path: string | null) => void;
  setCompileResult: (result: CompileResult | null) => void;
  setIsCompiling: (isCompiling: boolean) => void;
  setIsDirty: (isDirty: boolean) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  content: `= Welcome to Typst PKM

This is your personal knowledge management system powered by #link("https://typst.app")[Typst].

== Features

- Write documents in Typst markup
- Live preview as you type
- Organize your notes in folders

== Getting Started

Start editing this document or create a new one!

#lorem(50)
`,
  currentFilePath: null,
  vaultPath: null,
  compileResult: null,
  isCompiling: false,
  isDirty: false,

  setContent: (content) => set({ content, isDirty: true }),
  setCurrentFilePath: (path) => set({ currentFilePath: path }),
  setVaultPath: (path) => set({ vaultPath: path }),
  setCompileResult: (result) => set({ compileResult: result }),
  setIsCompiling: (isCompiling) => set({ isCompiling }),
  setIsDirty: (isDirty) => set({ isDirty }),
}));
