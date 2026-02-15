import { useEffect, useState, useRef, useCallback } from "react";
import { listen } from "@tauri-apps/api/event";
import {
  useEditorStore,
  tabEditorStates,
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
import "./Assistant.css";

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

/** Render message content with code blocks that have Apply buttons. */
function MessageContent({
  content,
  onApply,
}: {
  content: string;
  onApply?: (code: string) => void;
}) {
  const parts = content.split(/(```\w*\n[\s\S]*?```)/g);
  return (
    <>
      {parts.map((part, i) => {
        const blocks = extractCodeBlocks(part);
        if (blocks.length > 0) {
          const block = blocks[0];
          return (
            <div key={i} className="assistant-code-block">
              <div className="assistant-code-header">
                <span className="assistant-code-lang">
                  {block.lang || "code"}
                </span>
                {onApply && (
                  <button
                    className="assistant-apply-button"
                    onClick={() => onApply(block.code)}
                  >
                    Apply
                  </button>
                )}
              </div>
              <pre className="assistant-code-content">{block.code}</pre>
            </div>
          );
        }
        if (!part.trim()) return null;
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

interface AssistantProps {
  onApplyCode?: (code: string) => void;
}

export function Assistant({ onApplyCode }: AssistantProps) {
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [available, setAvailable] = useState<boolean | null>(null);
  const [models, setModels] = useState<OllamaModelInfo[]>([]);
  const [showModelMenu, setShowModelMenu] = useState(false);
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

  const getCurrentContext = useCallback((): string => {
    if (!activeTab) return "";
    const editorState = tabEditorStates.get(activeTab.id);
    const content = editorState?.doc.toString() ?? "";
    return `Current document: ${activeTab.title}\nPath: ${activeFilePath ?? "untitled"}\n\nContent:\n${content}`;
  }, [activeTab, activeFilePath]);

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming || !selectedModel) return;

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
    setIsStreaming(true);

    try {
      const context = getCurrentContext();
      const apiMessages = [
        {
          role: "system" as const,
          content:
            'You are a helpful assistant for Typst document editing. The user\'s current document is provided below.\n\nWhen the user asks you to modify the document, output the complete updated document inside a ```typst fenced code block. The user can then click "Apply" to replace their editor content with your version. Only include the code block — no extra explanation is needed unless the user asks.',
        },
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
                  <MessageContent content={msg.content} onApply={onApplyCode} />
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
        <textarea
          ref={textareaRef}
          className="assistant-input"
          placeholder="Ask about your document..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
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
