import { useEffect, useRef, useCallback } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { markdown } from "@codemirror/lang-markdown";
import { syntaxHighlighting, defaultHighlightStyle, bracketMatching } from "@codemirror/language";
import { useEditorStore } from "../../stores/editorStore";
import { compileTypst } from "../../lib/tauri-api";
import "./Editor.css";

export function Editor() {
  const editorRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const { content, setContent, setCompileResult, setIsCompiling, vaultPath } = useEditorStore();

  const compile = useCallback(async (source: string) => {
    setIsCompiling(true);
    try {
      const result = await compileTypst(source, vaultPath ?? undefined);
      setCompileResult(result);
    } catch (error) {
      console.error("Compilation error:", error);
      setCompileResult({
        success: false,
        pages: [],
        errors: [{ message: String(error), line: null, column: null }],
        warnings: [],
      });
    } finally {
      setIsCompiling(false);
    }
  }, [setCompileResult, setIsCompiling, vaultPath]);

  useEffect(() => {
    if (!editorRef.current) return;

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const newContent = update.state.doc.toString();
        setContent(newContent);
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
      doc: content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        history(),
        bracketMatching(),
        highlightSelectionMatches(),
        markdown(),
        syntaxHighlighting(defaultHighlightStyle),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
        updateListener,
        theme,
        EditorView.lineWrapping,
      ],
    });

    const view = new EditorView({
      state: startState,
      parent: editorRef.current,
    });

    viewRef.current = view;

    // Initial compile
    compile(content);

    return () => {
      view.destroy();
    };
  }, []);

  // Debounced compilation on content change
  useEffect(() => {
    const timer = setTimeout(() => {
      compile(content);
    }, 500);

    return () => clearTimeout(timer);
  }, [content, compile]);

  return (
    <div className="editor-container">
      <div className="editor-header">
        <span className="editor-title">Editor</span>
      </div>
      <div ref={editorRef} className="editor-content" />
    </div>
  );
}
