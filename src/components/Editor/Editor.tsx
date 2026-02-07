import {
  useEffect,
  useRef,
  useCallback,
  useImperativeHandle,
  forwardRef,
} from "react";
import { EditorState, EditorSelection } from "@codemirror/state";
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
import { useEditorStore } from "../../stores/editorStore";
import { TemplateSelector, removeTemplateImport } from "./TemplateSelector";
import { compileTypst, readFile } from "../../lib/tauri-api";
import "./Editor.css";

export interface EditorHandle {
  getContent: () => string;
  setContent: (content: string) => void;
  focus: () => void;
  openSearch: () => void;
}

export const Editor = forwardRef<EditorHandle>((_props, ref) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const compileTimeoutRef = useRef<number | null>(null);
  const contentRef = useRef<string>("");

  const {
    content: initialContent,
    setContent,
    setCompileResult,
    setIsCompiling,
    currentFilePath,
    goToLine,
    setGoToLine,
  } = useEditorStore();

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
    focus: () => {
      viewRef.current?.focus();
    },
    openSearch: () => {
      if (viewRef.current) {
        openSearchPanel(viewRef.current);
      }
    },
  }));

  const compile = useCallback(
    async (source: string) => {
      setIsCompiling(true);
      const start = performance.now();
      try {
        // Get vaultPath directly from store to avoid stale closure issues
        const currentVaultPath = useEditorStore.getState().vaultPath;
        const result = await compileTypst(
          source,
          currentVaultPath ?? undefined,
        );
        console.log(
          `Typst compilation: ${(performance.now() - start).toFixed(0)}ms`,
        );
        setCompileResult(result);
      } catch (error) {
        console.error("Compilation error:", error);
        setCompileResult({
          success: false,
          pages: [],
          errors: [
            { message: String(error), line: null, column: null, hints: [] },
          ],
          warnings: [],
        });
      } finally {
        setIsCompiling(false);
      }
    },
    [setCompileResult, setIsCompiling],
  );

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

  // Update editor content programmatically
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

  // Handle template insertion
  const handleInsertTemplate = useCallback(
    (importLines: string) => {
      const content = contentRef.current;
      // Remove any existing template import first
      const cleanContent = removeTemplateImport(content);
      // Add new template import at the beginning
      const newContent = importLines + cleanContent;
      updateEditorContent(newContent);
    },
    [updateEditorContent],
  );

  // Handle template removal
  const handleRemoveTemplate = useCallback(() => {
    const content = contentRef.current;
    const newContent = removeTemplateImport(content);
    updateEditorContent(newContent);
  }, [updateEditorContent]);

  // Handle wiki-link clicks: resolve target and open file
  const handleWikiLinkClick = useCallback(
    async (target: string) => {
      const vaultPath = useEditorStore.getState().vaultPath;
      if (!vaultPath) return;

      // Strip #section part for file resolution
      const filePart = target.split("#")[0].trim();
      if (!filePart) return;

      // Try to find the file: exact path, or search by name
      const candidates = [
        `${vaultPath}/${filePart}.typ`,
        `${vaultPath}/${filePart}`,
      ];

      for (const candidate of candidates) {
        try {
          const content = await readFile(candidate);
          setContent(content);
          useEditorStore.getState().setCurrentFilePath(candidate);
          useEditorStore.getState().setIsDirty(false);
          if (viewRef.current) {
            viewRef.current.dispatch({
              changes: {
                from: 0,
                to: viewRef.current.state.doc.length,
                insert: content,
              },
            });
            compile(content);
          }
          return;
        } catch {
          // File not found, try next candidate
        }
      }

      console.warn(`Wiki-link target not found: ${target}`);
    },
    [setContent, compile],
  );

  useEffect(() => {
    if (!editorRef.current) return;

    contentRef.current = initialContent;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newContent = update.state.doc.toString();
        contentRef.current = newContent;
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

    const startState = EditorState.create({
      doc: initialContent,
      extensions: [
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
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: editorRef.current,
    });

    viewRef.current = view;

    // Initial compile
    compile(initialContent);

    return () => {
      if (compileTimeoutRef.current) {
        clearTimeout(compileTimeoutRef.current);
      }
      // Save content back to store on unmount
      setContent(contentRef.current);
      view.destroy();
    };
  }, []);

  // Update editor when content changes externally (e.g., opening a new file)
  useEffect(() => {
    if (viewRef.current && initialContent !== contentRef.current) {
      contentRef.current = initialContent;
      viewRef.current.dispatch({
        changes: {
          from: 0,
          to: viewRef.current.state.doc.length,
          insert: initialContent,
        },
      });
      // Compile the new content
      compile(initialContent);
    }
  }, [initialContent, compile]);

  // Handle click-to-error: jump to line/column when goToLine changes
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

  const fileName = currentFilePath
    ? currentFilePath.split("/").pop() || "Untitled"
    : "Untitled";

  return (
    <div className="editor-container">
      <div className="editor-header">
        <span className="editor-title">{fileName}</span>
        <TemplateSelector
          onInsertTemplate={handleInsertTemplate}
          onRemoveTemplate={handleRemoveTemplate}
          documentContent={contentRef.current}
        />
      </div>
      <div ref={editorRef} className="editor-content" />
    </div>
  );
});

Editor.displayName = "Editor";
