import { create } from "zustand";
import { EditorState as CMEditorState } from "@codemirror/state";
import { CompileResult, TemplateInfo } from "../lib/tauri-api";

// --- Chat model ---

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

// --- Tab model ---

export interface Tab {
  id: string;
  filePath: string | null;
  title: string;
  isDirty: boolean;
  compileResult: CompileResult | null;
  isCompiling: boolean;
  initialContent: string;
}

// CodeMirror EditorState per tab — kept outside Zustand (not serializable)
export const tabEditorStates = new Map<string, CMEditorState>();

let nextUntitledId = 1;

function generateTabId(filePath: string | null): string {
  if (filePath) return filePath;
  return `untitled-${nextUntitledId++}`;
}

function titleFromPath(filePath: string | null): string {
  if (!filePath) return "Untitled";
  return filePath.split("/").pop() || "Untitled";
}

// --- Store interface ---

interface EditorStore {
  // Tab state
  tabs: Tab[];
  activeTabId: string | null;

  // Tab actions
  openTab: (filePath: string | null, content: string) => void;
  closeTab: (tabId: string) => void;
  activateTab: (tabId: string) => void;
  updateTab: (tabId: string, partial: Partial<Tab>) => void;
  setActiveTabDirty: (dirty: boolean) => void;
  setActiveTabCompileResult: (result: CompileResult | null) => void;
  setActiveTabIsCompiling: (isCompiling: boolean) => void;
  updateTabFilePath: (tabId: string, filePath: string) => void;

  // Global state (not per-tab)
  vaultPath: string | null;
  sidebarVisible: boolean;
  previewVisible: boolean;
  indexVersion: number;
  templates: TemplateInfo[];
  goToLine: { line: number; column: number } | null;
  rightPanel: "preview" | "graph" | "assistant";

  // Assistant state
  assistantMessages: ChatMessage[];
  assistantModel: string | null;

  // Global actions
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
  setTemplates: (templates: TemplateInfo[]) => void;
  setGoToLine: (pos: { line: number; column: number } | null) => void;
  setRightPanel: (panel: "preview" | "graph" | "assistant") => void;
  toggleRightPanel: () => void;

  // Assistant actions
  addAssistantMessage: (message: ChatMessage) => void;
  appendToLastAssistantMessage: (content: string) => void;
  clearAssistantMessages: () => void;
  setAssistantModel: (model: string | null) => void;
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  // Tab state
  tabs: [],
  activeTabId: null,

  // Tab actions
  openTab: (filePath, content) => {
    const state = get();
    // If file already open, just activate it
    if (filePath) {
      const existing = state.tabs.find((t) => t.filePath === filePath);
      if (existing) {
        set({ activeTabId: existing.id });
        return;
      }
    }
    const id = generateTabId(filePath);
    const tab: Tab = {
      id,
      filePath,
      title: titleFromPath(filePath),
      isDirty: false,
      compileResult: null,
      isCompiling: false,
      initialContent: content,
    };
    set({
      tabs: [...state.tabs, tab],
      activeTabId: id,
    });
  },

  closeTab: (tabId) => {
    const state = get();
    const idx = state.tabs.findIndex((t) => t.id === tabId);
    if (idx === -1) return;

    // Clean up EditorState
    tabEditorStates.delete(tabId);

    const newTabs = state.tabs.filter((t) => t.id !== tabId);
    let newActiveId = state.activeTabId;

    if (state.activeTabId === tabId) {
      if (newTabs.length === 0) {
        newActiveId = null;
      } else if (idx < newTabs.length) {
        newActiveId = newTabs[idx].id;
      } else {
        newActiveId = newTabs[newTabs.length - 1].id;
      }
    }

    set({ tabs: newTabs, activeTabId: newActiveId });
  },

  activateTab: (tabId) => {
    set({ activeTabId: tabId });
  },

  updateTab: (tabId, partial) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === tabId ? { ...t, ...partial } : t)),
    }));
  },

  setActiveTabDirty: (dirty) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, isDirty: dirty } : t,
      ),
    }));
  },

  setActiveTabCompileResult: (result) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, compileResult: result } : t,
      ),
    }));
  },

  setActiveTabIsCompiling: (isCompiling) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, isCompiling } : t,
      ),
    }));
  },

  updateTabFilePath: (tabId, filePath) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === tabId ? { ...t, filePath, title: titleFromPath(filePath) } : t,
      ),
    }));
  },

  // Global state
  vaultPath: null,
  sidebarVisible: true,
  previewVisible: true,
  indexVersion: 0,
  templates: [],
  goToLine: null,
  rightPanel: "preview",

  // Assistant state
  assistantMessages: [],
  assistantModel: null,

  // Legacy actions — delegate to active tab
  setContent: (content) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId
          ? { ...t, initialContent: content, isDirty: true }
          : t,
      ),
    }));
  },
  setCurrentFilePath: (path) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId
          ? { ...t, filePath: path, title: titleFromPath(path) }
          : t,
      ),
    }));
  },
  setCompileResult: (result) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, compileResult: result } : t,
      ),
    }));
  },
  setIsCompiling: (isCompiling) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, isCompiling } : t,
      ),
    }));
  },
  setIsDirty: (isDirty) => {
    const { activeTabId } = get();
    if (!activeTabId) return;
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === activeTabId ? { ...t, isDirty } : t,
      ),
    }));
  },

  setVaultPath: (path) => set({ vaultPath: path }),
  toggleSidebar: () =>
    set((state) => ({ sidebarVisible: !state.sidebarVisible })),
  togglePreview: () =>
    set((state) => ({ previewVisible: !state.previewVisible })),
  setSidebarVisible: (visible) => set({ sidebarVisible: visible }),
  setPreviewVisible: (visible) => set({ previewVisible: visible }),
  incrementIndexVersion: () =>
    set((state) => ({ indexVersion: state.indexVersion + 1 })),
  setTemplates: (templates) => set({ templates }),
  setGoToLine: (pos) => set({ goToLine: pos }),
  setRightPanel: (panel) => set({ rightPanel: panel }),
  toggleRightPanel: () =>
    set((state) => {
      const panels: ("preview" | "graph" | "assistant")[] = [
        "preview",
        "graph",
        "assistant",
      ];
      const idx = panels.indexOf(state.rightPanel);
      return { rightPanel: panels[(idx + 1) % panels.length] };
    }),

  // Assistant actions
  addAssistantMessage: (message) =>
    set((state) => ({
      assistantMessages: [...state.assistantMessages, message],
    })),
  appendToLastAssistantMessage: (content) =>
    set((state) => {
      const msgs = [...state.assistantMessages];
      if (msgs.length === 0) return state;
      const last = { ...msgs[msgs.length - 1] };
      last.content += content;
      msgs[msgs.length - 1] = last;
      return { assistantMessages: msgs };
    }),
  clearAssistantMessages: () => set({ assistantMessages: [] }),
  setAssistantModel: (model) => set({ assistantModel: model }),
}));

// --- Stable selectors (defined once, no new closures per render) ---

function findActiveTab(s: EditorStore): Tab | undefined {
  return s.tabs.find((t) => t.id === s.activeTabId);
}

export const selectActiveTab = (s: EditorStore) => findActiveTab(s) ?? null;
export const selectActiveTabId = (s: EditorStore) => s.activeTabId;
export const selectActiveFilePath = (s: EditorStore) =>
  findActiveTab(s)?.filePath ?? null;
export const selectActiveCompileResult = (s: EditorStore) =>
  findActiveTab(s)?.compileResult ?? null;
export const selectActiveIsCompiling = (s: EditorStore) =>
  findActiveTab(s)?.isCompiling ?? false;
export const selectTabs = (s: EditorStore) => s.tabs;
export const selectVaultPath = (s: EditorStore) => s.vaultPath;
export const selectIndexVersion = (s: EditorStore) => s.indexVersion;
export const selectSidebarVisible = (s: EditorStore) => s.sidebarVisible;
export const selectPreviewVisible = (s: EditorStore) => s.previewVisible;
export const selectGoToLine = (s: EditorStore) => s.goToLine;
export const selectRightPanel = (s: EditorStore) => s.rightPanel;
export const selectAssistantMessages = (s: EditorStore) => s.assistantMessages;
export const selectAssistantModel = (s: EditorStore) => s.assistantModel;
