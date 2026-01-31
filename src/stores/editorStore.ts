import { create } from "zustand";
import { CompileResult, TemplateInfo } from "../lib/tauri-api";

interface EditorState {
  content: string;
  currentFilePath: string | null;
  vaultPath: string | null;
  compileResult: CompileResult | null;
  isCompiling: boolean;
  isDirty: boolean;
  sidebarVisible: boolean;
  previewVisible: boolean;
  indexVersion: number;

  // Template state
  templates: TemplateInfo[];
  selectedTemplate: TemplateInfo | null;
  templateContent: string | null;

  setContent: (content: string) => void;
  setCurrentFilePath: (path: string | null) => void;
  setVaultPath: (path: string | null) => void;
  setCompileResult: (result: CompileResult | null) => void;
  setIsCompiling: (isCompiling: boolean) => void;
  setIsDirty: (isDirty: boolean) => void;
  toggleSidebar: () => void;
  togglePreview: () => void;
  setSidebarVisible: (visible: boolean) => void;
  setPreviewVisible: (visible: boolean) => void;
  incrementIndexVersion: () => void;

  // Template actions
  setTemplates: (templates: TemplateInfo[]) => void;
  setSelectedTemplate: (template: TemplateInfo | null) => void;
  setTemplateContent: (content: string | null) => void;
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

== Math Support

Typst supports beautiful math equations:

$ integral_0^infinity e^(-x^2) dif x = sqrt(pi) / 2 $

And inline math like $E = m c^2$.

#lorem(50)
`,
  currentFilePath: null,
  vaultPath: null,
  compileResult: null,
  isCompiling: false,
  isDirty: false,
  sidebarVisible: true,
  previewVisible: true,
  indexVersion: 0,

  // Template state
  templates: [],
  selectedTemplate: null,
  templateContent: null,

  setContent: (content) => set({ content, isDirty: true }),
  setCurrentFilePath: (path) => set({ currentFilePath: path }),
  setVaultPath: (path) => set({ vaultPath: path }),
  setCompileResult: (result) => set({ compileResult: result }),
  setIsCompiling: (isCompiling) => set({ isCompiling }),
  setIsDirty: (isDirty) => set({ isDirty }),
  toggleSidebar: () =>
    set((state) => ({ sidebarVisible: !state.sidebarVisible })),
  togglePreview: () =>
    set((state) => ({ previewVisible: !state.previewVisible })),
  setSidebarVisible: (visible) => set({ sidebarVisible: visible }),
  setPreviewVisible: (visible) => set({ previewVisible: visible }),
  incrementIndexVersion: () =>
    set((state) => ({ indexVersion: state.indexVersion + 1 })),

  // Template actions
  setTemplates: (templates) => set({ templates }),
  setSelectedTemplate: (template) => set({ selectedTemplate: template }),
  setTemplateContent: (content) => set({ templateContent: content }),
}));
