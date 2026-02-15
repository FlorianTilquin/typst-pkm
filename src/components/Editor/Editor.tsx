import {
  useEffect,
  useRef,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import { EditorState, EditorSelection, Extension } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import {
  searchKeymap,
  highlightSelectionMatches,
  openSearchPanel,
} from "@codemirror/search";
import { syntaxHighlighting, bracketMatching } from "@codemirror/language";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import {
  typstLanguage,
  typstHighlightStyle,
  typstAutocompletion,
  wikiLinks,
  wikiLinkTheme,
} from "../../lib/codemirror";
import {
  useEditorStore,
  tabEditorStates,
  selectActiveTabId,
  selectActiveTab,
  selectGoToLine,
} from "../../stores/editorStore";
import { TemplateSelector, removeTemplateImport } from "./TemplateSelector";
import { compileTypst, readFile } from "../../lib/tauri-api";
import "./Editor.css";

export interface TextSelection {
  text: string;
  from: number;
  to: number;
}

export interface EditorHandle {
  getContent: () => string;
  setContent: (content: string) => void;
  getSelection: () => TextSelection | null;
  focus: () => void;
  openSearch: () => void;
}

export const Editor = forwardRef<EditorHandle>((_props, ref) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const compileTimeoutRef = useRef<number | null>(null);
  const contentRef = useRef<string>("");
  const prevTabIdRef = useRef<string | null>(null);
  const extensionsRef = useRef<Extension[] | null>(null);

  const activeTabId = useEditorStore(selectActiveTabId);
  const activeTab = useEditorStore(selectActiveTab);
  const setGoToLine = useEditorStore((s) => s.setGoToLine);
  const goToLine = useEditorStore(selectGoToLine);

  useImperativeHandle(ref, () => ({
    getContent: () => contentRef.current,
    setContent: (content: string) => {
      contentRef.current = content;
      if (viewRef.current) {
        viewRef.current.dispatch({
          changes: {
            from: 0,
            to: viewRef.current.state.doc.length,
            insert: content,
          },
        });
      }
    },
    getSelection: () => {
      const view = viewRef.current;
      if (!view) return null;
      const { from, to } = view.state.selection.main;
      if (from === to) return null;
      return { text: view.state.sliceDoc(from, to), from, to };
    },
    focus: () => {
      viewRef.current?.focus();
    },
    openSearch: () => {
      if (viewRef.current) {
        openSearchPanel(viewRef.current);
      }
    },
  }));

  const compile = useCallback(async (source: string) => {
    const store = useEditorStore.getState();
    store.setIsCompiling(true);
    const start = performance.now();
    try {
      const result = await compileTypst(source, store.vaultPath ?? undefined);
      console.log(
        `Typst compilation: ${(performance.now() - start).toFixed(0)}ms`,
      );
      store.setCompileResult(result);
    } catch (error) {
      console.error("Compilation error:", error);
      store.setCompileResult({
        success: false,
        pages: [],
        errors: [
          { message: String(error), line: null, column: null, hints: [] },
        ],
        warnings: [],
      });
    } finally {
      store.setIsCompiling(false);
    }
  }, []);

  const scheduleCompile = useCallback(
    (source: string) => {
      if (compileTimeoutRef.current) {
        clearTimeout(compileTimeoutRef.current);
      }
      compileTimeoutRef.current = window.setTimeout(() => {
        compile(source);
      }, 400);
    },
    [compile],
  );

  // Handle wiki-link clicks: open file in a new tab
  const handleWikiLinkClick = useCallback(async (target: string) => {
    const vaultPath = useEditorStore.getState().vaultPath;
    if (!vaultPath) return;

    const filePart = target.split("#")[0].trim();
    if (!filePart) return;

    const candidates = [
      `${vaultPath}/${filePart}.typ`,
      `${vaultPath}/${filePart}`,
    ];

    for (const candidate of candidates) {
      try {
        const content = await readFile(candidate);
        // Snapshot current tab state before switching
        snapshotCurrentTab();
        useEditorStore.getState().openTab(candidate, content);
        return;
      } catch {
        // File not found, try next candidate
      }
    }

    console.warn(`Wiki-link target not found: ${target}`);
  }, []);

  // Build shared extensions array (created once)
  function getExtensions(): Extension[] {
    if (extensionsRef.current) return extensionsRef.current;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newContent = update.state.doc.toString();
        contentRef.current = newContent;
        useEditorStore.getState().setActiveTabDirty(true);
        scheduleCompile(newContent);
      }
    });

    const theme = EditorView.theme({
      "&": {
        height: "100%",
        fontSize: "14px",
      },
      ".cm-scroller": {
        overflow: "auto",
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      },
      ".cm-content": {
        padding: "10px 0",
      },
      ".cm-gutters": {
        backgroundColor: "#1e1e2e",
        color: "#6c7086",
        border: "none",
      },
      ".cm-activeLineGutter": {
        backgroundColor: "#313244",
      },
      ".cm-activeLine": {
        backgroundColor: "#313244",
      },
    });

    extensionsRef.current = [
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      history(),
      bracketMatching(),
      closeBrackets(),
      highlightSelectionMatches(),
      typstLanguage,
      syntaxHighlighting(typstHighlightStyle),
      typstAutocompletion,
      keymap.of([
        ...defaultKeymap,
        ...historyKeymap,
        ...searchKeymap,
        ...closeBracketsKeymap,
      ]),
      updateListener,
      theme,
      EditorView.lineWrapping,
      wikiLinks(handleWikiLinkClick),
      wikiLinkTheme,
    ];
    return extensionsRef.current;
  }

  // Create an EditorState for a tab
  function createEditorState(content: string): EditorState {
    return EditorState.create({
      doc: content,
      extensions: getExtensions(),
    });
  }

  // Snapshot current tab's EditorState into the map
  function snapshotCurrentTab() {
    const view = viewRef.current;
    const tabId = prevTabIdRef.current;
    if (view && tabId) {
      tabEditorStates.set(tabId, view.state);
    }
  }

  // Initialize EditorView on mount (with empty doc, will be populated by tab effect)
  useEffect(() => {
    if (!editorRef.current) return;

    const emptyState = EditorState.create({
      doc: "",
      extensions: getExtensions(),
    });

    const view = new EditorView({
      state: emptyState,
      parent: editorRef.current,
    });

    viewRef.current = view;

    return () => {
      // Snapshot before destroy
      snapshotCurrentTab();
      if (compileTimeoutRef.current) {
        clearTimeout(compileTimeoutRef.current);
      }
      view.destroy();
    };
  }, []);

  // Tab switch effect — swap EditorState when activeTabId changes
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;

    // Cancel any pending compile from the previous tab
    if (compileTimeoutRef.current) {
      clearTimeout(compileTimeoutRef.current);
      compileTimeoutRef.current = null;
    }

    // Snapshot the previous tab's state
    if (prevTabIdRef.current && prevTabIdRef.current !== activeTabId) {
      tabEditorStates.set(prevTabIdRef.current, view.state);
    }

    if (!activeTabId || !activeTab) {
      prevTabIdRef.current = null;
      contentRef.current = "";
      return;
    }

    // Restore or create EditorState for the new tab
    let state = tabEditorStates.get(activeTabId);
    if (!state) {
      state = createEditorState(activeTab.initialContent);
      tabEditorStates.set(activeTabId, state);
    }

    view.setState(state);
    contentRef.current = view.state.doc.toString();
    prevTabIdRef.current = activeTabId;

    // Only compile if no cached result exists
    if (!activeTab.compileResult) {
      compile(contentRef.current);
    }
  }, [activeTabId]);

  // Handle click-to-error: jump to line/column
  useEffect(() => {
    if (!goToLine || !viewRef.current) return;
    const view = viewRef.current;
    const lineNumber = Math.min(goToLine.line, view.state.doc.lines);
    const line = view.state.doc.line(lineNumber);
    const colOffset = Math.min(goToLine.column - 1, line.length);
    const pos = line.from + colOffset;

    view.dispatch({
      selection: EditorSelection.cursor(pos),
      scrollIntoView: true,
    });
    view.focus();
    setGoToLine(null);
  }, [goToLine, setGoToLine]);

  // Update editor content programmatically (for templates)
  const updateEditorContent = useCallback(
    (newContent: string) => {
      contentRef.current = newContent;
      if (viewRef.current) {
        viewRef.current.dispatch({
          changes: {
            from: 0,
            to: viewRef.current.state.doc.length,
            insert: newContent,
          },
        });
      }
      scheduleCompile(newContent);
    },
    [scheduleCompile],
  );

  const handleInsertTemplate = useCallback(
    (importLines: string) => {
      const content = contentRef.current;
      const cleanContent = removeTemplateImport(content);
      const newContent = importLines + cleanContent;
      updateEditorContent(newContent);
    },
    [updateEditorContent],
  );

  const handleRemoveTemplate = useCallback(() => {
    const content = contentRef.current;
    const newContent = removeTemplateImport(content);
    updateEditorContent(newContent);
  }, [updateEditorContent]);

  const fileName = activeTab?.title ?? "Untitled";
  const hasActiveTab = !!activeTab;

  return (
    <div className="editor-container">
      {!hasActiveTab && (
        <div className="editor-empty">
          <p>No file open</p>
          <p className="editor-empty-hint">
            Open a file from the sidebar or press Ctrl+O
          </p>
        </div>
      )}
      {hasActiveTab && (
        <div className="editor-header">
          <span className="editor-title">{fileName}</span>
          <TemplateSelector
            onInsertTemplate={handleInsertTemplate}
            onRemoveTemplate={handleRemoveTemplate}
            documentContent={contentRef.current}
          />
        </div>
      )}
      <div
        ref={editorRef}
        className="editor-content"
        style={{ display: hasActiveTab ? undefined : "none" }}
      />
    </div>
  );
});

Editor.displayName = "Editor";
