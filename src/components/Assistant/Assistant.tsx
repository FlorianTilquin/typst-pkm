import { useEffect, useState, useRef, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  useEditorStore,
  selectAssistantMessages,
  selectAssistantModel,
  selectActiveTab,
  selectActiveFilePath,
} from "../../stores/editorStore";
import {
  checkOllama,
  listOllamaModels,
  sendOllamaMessage,
  OllamaModelInfo,
  OllamaChatChunk,
} from "../../lib/tauri-api";
import type { TextSelection } from "../Editor/Editor";
import "./Assistant.css";

interface SearchReplaceEdit {
  search: string;
  replace: string;
}

/** Parse search/replace blocks from LLM output. */
function parseEdits(text: string): SearchReplaceEdit[] {
  const edits: SearchReplaceEdit[] = [];
  const regex = /<<<< SEARCH\n([\s\S]*?)\n====\n([\s\S]*?)\n>>>> REPLACE/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    edits.push({ search: match[1], replace: match[2] });
  }
  return edits;
}

/** Extract fenced code blocks from markdown text. */
function extractCodeBlocks(text: string): { lang: string; code: string }[] {
  const blocks: { lang: string; code: string }[] = [];
  const regex = /```(\w*)\n([\s\S]*?)```/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    blocks.push({ lang: match[1] || "", code: match[2] });
  }
  return blocks;
}

/** Render message content with search/replace blocks and code blocks. */
function MessageContent({
  content,
  onApplyEdits,
  onApplyFullReplace,
}: {
  content: string;
  onApplyEdits?: (edits: SearchReplaceEdit[]) => void;
  onApplyFullReplace?: (code: string) => void;
}) {
  // Split on both search/replace blocks and fenced code blocks
  const srPattern = /(<<<< SEARCH\n[\s\S]*?\n>>>> REPLACE)/g;
  const codePattern = /(```\w*\n[\s\S]*?```)/g;
  const combinedPattern =
    /(<<<< SEARCH\n[\s\S]*?\n>>>> REPLACE|```\w*\n[\s\S]*?```)/g;
  const parts = content.split(combinedPattern);

  return (
    <>
      {parts.map((part, i) => {
        // Check for search/replace block
        if (srPattern.test(part)) {
          srPattern.lastIndex = 0;
          const edits = parseEdits(part);
          if (edits.length > 0) {
            return (
              <div key={i} className="assistant-code-block">
                <div className="assistant-code-header">
                  <span className="assistant-code-lang">edit</span>
                  {onApplyEdits && (
                    <button
                      className="assistant-apply-button"
                      onClick={() => onApplyEdits(edits)}
                    >
                      Apply
                    </button>
                  )}
                </div>
                {edits.map((edit, j) => (
                  <div key={j} className="assistant-edit-block">
                    <div className="assistant-edit-search">
                      <pre className="assistant-code-content">
                        {edit.search}
                      </pre>
                    </div>
                    <div className="assistant-edit-arrow">↓</div>
                    <div className="assistant-edit-replace">
                      <pre className="assistant-code-content">
                        {edit.replace}
                      </pre>
                    </div>
                  </div>
                ))}
              </div>
            );
          }
        }

        // Check for fenced code block (full replacement fallback)
        if (codePattern.test(part)) {
          codePattern.lastIndex = 0;
          const blocks = extractCodeBlocks(part);
          if (blocks.length > 0) {
            const block = blocks[0];
            return (
              <div key={i} className="assistant-code-block">
                <div className="assistant-code-header">
                  <span className="assistant-code-lang">
                    {block.lang || "code"}
                  </span>
                  {onApplyFullReplace && (
                    <button
                      className="assistant-apply-button"
                      onClick={() => onApplyFullReplace(block.code)}
                    >
                      Apply
                    </button>
                  )}
                </div>
                <pre className="assistant-code-content">{block.code}</pre>
              </div>
            );
          }
        }

        if (!part.trim()) return null;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

interface AssistantProps {
  onApplyEdits?: (edits: SearchReplaceEdit[]) => void;
  onApplyFullReplace?: (code: string) => void;
  getEditorContent?: () => string;
  getEditorSelection?: () => TextSelection | null;
}

export function Assistant({
  onApplyEdits,
  onApplyFullReplace,
  getEditorContent,
  getEditorSelection,
}: AssistantProps) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [selectionInfo, setSelectionInfo] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const messages = useEditorStore(selectAssistantMessages);
  const selectedModel = useEditorStore(selectAssistantModel);
  const activeTab = useEditorStore(selectActiveTab);
  const activeFilePath = useEditorStore(selectActiveFilePath);

  const addMessage = useEditorStore((s) => s.addAssistantMessage);
  const appendToLast = useEditorStore((s) => s.appendToLastAssistantMessage);
  const clearMessages = useEditorStore((s) => s.clearAssistantMessages);
  const setModel = useEditorStore((s) => s.setAssistantModel);

  // Check Ollama availability on mount
  useEffect(() => {
    async function init() {
      try {
        const isAvailable = await checkOllama();
        setAvailable(isAvailable);
        if (isAvailable) {
          const modelList = await listOllamaModels();
          setModels(modelList);
          if (
            !useEditorStore.getState().assistantModel &&
            modelList.length > 0
          ) {
            setModel(modelList[0].name);
          }
        }
      } catch {
        setAvailable(false);
      }
    }
    init();
  }, [setModel]);

  // Listen for streaming chunks and errors
  useEffect(() => {
    const unlistenToken = listen<OllamaChatChunk>("ollama-token", (event) => {
      const chunk = event.payload;
      if (chunk.message.content) {
        appendToLast(chunk.message.content);
      }
      if (chunk.done) {
        setIsStreaming(false);
      }
    });

    const unlistenError = listen<string>("ollama-error", (event) => {
      setIsStreaming(false);
      addMessage({
        id: `err-${Date.now()}`,
        role: "assistant",
        content: `Error: ${event.payload}`,
      });
    });

    return () => {
      unlistenToken.then((fn) => fn());
      unlistenError.then((fn) => fn());
    };
  }, [appendToLast, addMessage]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Poll editor selection when the textarea is focused
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.activeElement === textareaRef.current) {
        const sel = getEditorSelection?.();
        if (sel) {
          const content = getEditorContent?.() ?? "";
          const linesBefore = content.slice(0, sel.from).split("\n").length;
          const linesEnd = content.slice(0, sel.to).split("\n").length;
          setSelectionInfo(`Selection: lines ${linesBefore}-${linesEnd}`);
        } else {
          setSelectionInfo(null);
        }
      }
    }, 500);
    return () => clearInterval(interval);
  }, [getEditorSelection, getEditorContent]);

  // Update selection info when textarea gets focus
  const handleTextareaFocus = useCallback(() => {
    const sel = getEditorSelection?.();
    if (sel) {
      const content = getEditorContent?.() ?? "";
      const linesBefore = content.slice(0, sel.from).split("\n").length;
      const linesEnd = content.slice(0, sel.to).split("\n").length;
      setSelectionInfo(`Selection: lines ${linesBefore}-${linesEnd}`);
    } else {
      setSelectionInfo(null);
    }
  }, [getEditorSelection, getEditorContent]);

  const getCurrentContext = useCallback(
    (selection: TextSelection | null): string => {
      if (!activeTab) return "";
      const content = getEditorContent?.() ?? "";
      let ctx = `Current document: ${activeTab.title}\nPath: ${activeFilePath ?? "untitled"}\n\nContent:\n${content}`;
      if (selection) {
        ctx += `\n\nThe user has selected the following text (focus your edits here):\n${selection.text}`;
      }
      return ctx;
    },
    [activeTab, activeFilePath, getEditorContent],
  );

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming || !selectedModel) return;

    // Capture selection at send time
    const selection = getEditorSelection?.() ?? null;

    const userMsg = {
      id: `usr-${Date.now()}`,
      role: "user" as const,
      content: input.trim(),
    };
    addMessage(userMsg);

    // Add an empty assistant message that will be streamed into
    addMessage({
      id: `ast-${Date.now()}`,
      role: "assistant",
      content: "",
    });

    setInput("");
    setSelectionInfo(null);
    setIsStreaming(true);

    try {
      const context = getCurrentContext(selection);
      const typstPreamble =
        "You are a helpful assistant for Typst document editing. You are working exclusively with Typst (.typ) files — NOT LaTeX. Always use Typst syntax: e.g. `= Heading`, `*bold*`, `_italic_`, `$x^2$` for math, `#let`, `#set`, `#show` for scripting. Never use LaTeX commands like \\section, \\textbf, \\begin{equation}, etc.\n\n";
      const editInstructions =
        "When the user asks you to modify the document, output search/replace edit blocks in this exact format:\n\n<<<< SEARCH\nexact text from the document to find\n====\nreplacement text\n>>>> REPLACE\n\nRules:\n- The SEARCH section must match the document EXACTLY (including whitespace)\n- You can use multiple SEARCH/REPLACE blocks for multiple edits\n- For insertions, use a small surrounding context in SEARCH and include the new content in REPLACE\n- For deletions, include the text to remove in SEARCH and omit it from REPLACE\n- Keep edits minimal — only include the lines that change plus a few lines of context\n- Do NOT output the entire document. Only output the specific changes.";
      const systemPrompt = selection
        ? typstPreamble +
          "The user has selected specific text in their document. Focus your edits on the selected region.\n\n" +
          editInstructions +
          "\n- Your SEARCH blocks should target text within or near the user's selection"
        : typstPreamble +
          "The user's current document is provided below.\n\n" +
          editInstructions;

      const apiMessages = [
        { role: "system" as const, content: systemPrompt },
        ...(context ? [{ role: "system" as const, content: context }] : []),
        ...messages.map((m) => ({ role: m.role, content: m.content })),
        { role: userMsg.role, content: userMsg.content },
      ];
      await sendOllamaMessage(selectedModel, apiMessages);
    } catch {
      setIsStreaming(false);
      addMessage({
        id: `err-${Date.now()}`,
        role: "assistant",
        content: "Failed to send message. Is Ollama running?",
      });
    }
  }, [
    input,
    isStreaming,
    selectedModel,
    messages,
    addMessage,
    getCurrentContext,
    getEditorSelection,
  ]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  // Loading state
  if (available === null) {
    return (
      <div className="assistant-container">
        <div className="assistant-header">
          <span className="assistant-title">AI Assistant</span>
        </div>
        <div className="assistant-empty">
          <p>Checking Ollama...</p>
        </div>
      </div>
    );
  }

  // Unavailable state
  if (!available) {
    return (
      <div className="assistant-container">
        <div className="assistant-header">
          <span className="assistant-title">AI Assistant</span>
        </div>
        <div className="assistant-unavailable">
          <p>Ollama is not available</p>
          <p className="assistant-unavailable-hint">
            Make sure Ollama is installed and running on localhost:11434
          </p>
          <button
            className="assistant-retry-button"
            onClick={async () => {
              setAvailable(null);
              const ok = await checkOllama();
              setAvailable(ok);
              if (ok) {
                const modelList = await listOllamaModels();
                setModels(modelList);
                if (
                  !useEditorStore.getState().assistantModel &&
                  modelList.length > 0
                ) {
                  setModel(modelList[0].name);
                }
              }
            }}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="assistant-container">
      <div className="assistant-header">
        <span className="assistant-title">AI Assistant</span>
        <div className="assistant-model-selector">
          <button
            className="assistant-model-button"
            onClick={() => setShowModelMenu(!showModelMenu)}
          >
            {selectedModel ?? "Select model"}
          </button>
          {showModelMenu && (
            <div className="assistant-model-dropdown">
              {models.map((model) => (
                <div
                  key={model.name}
                  className={`assistant-model-option ${model.name === selectedModel ? "selected" : ""}`}
                  onClick={() => {
                    setModel(model.name);
                    setShowModelMenu(false);
                  }}
                >
                  {model.name}
                </div>
              ))}
            </div>
          )}
        </div>
        <button
          className="assistant-clear-button"
          onClick={clearMessages}
          title="Clear conversation"
        >
          Clear
        </button>
      </div>

      <div className="assistant-messages">
        {messages.length === 0 ? (
          <div className="assistant-empty">
            <p>Start a conversation about your document</p>
            <p className="assistant-empty-hint">
              The assistant has access to your current file content
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`assistant-message assistant-message-${msg.role}`}
            >
              <div className="assistant-message-role">
                {msg.role === "user" ? "You" : "Assistant"}
              </div>
              <div className="assistant-message-content">
                {msg.role === "assistant" ? (
                  <MessageContent
                    content={msg.content}
                    onApplyEdits={onApplyEdits}
                    onApplyFullReplace={onApplyFullReplace}
                  />
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
        {isStreaming && (
          <div className="assistant-streaming-indicator">Generating...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="assistant-input-area">
        {selectionInfo && (
          <div className="assistant-selection-badge">{selectionInfo}</div>
        )}
        <textarea
          ref={textareaRef}
          className="assistant-input"
          placeholder="Ask about your document..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onFocus={handleTextareaFocus}
          onKeyDown={handleKeyDown}
          disabled={isStreaming}
          rows={3}
        />
        <button
          className="assistant-send-button"
          onClick={handleSend}
          disabled={!input.trim() || isStreaming}
        >
          Send
        </button>
      </div>
    </div>
  );
}
