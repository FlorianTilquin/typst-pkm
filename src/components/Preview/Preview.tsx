import {
  useEditorStore,
  selectActiveCompileResult,
  selectActiveIsCompiling,
} from "../../stores/editorStore";
import { CompileError } from "../../lib/tauri-api";
import "./Preview.css";

function ErrorItem({
  error,
  onClick,
}: {
  error: CompileError;
  onClick?: () => void;
}) {
  const hasLocation = error.line !== null;
  return (
    <div
      className={`preview-error ${hasLocation ? "preview-error-clickable" : ""}`}
      onClick={onClick}
    >
      <div className="preview-error-header">
        {hasLocation && (
          <span className="preview-error-location">
            line {error.line}
            {error.column !== null ? `:${error.column}` : ""}
          </span>
        )}
        <span className="preview-error-message">{error.message}</span>
      </div>
      {error.hints && error.hints.length > 0 && (
        <div className="preview-error-hints">
          {error.hints.map((hint, i) => (
            <div key={i} className="preview-error-hint">
              hint: {hint}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Preview() {
  const compileResult = useEditorStore(selectActiveCompileResult);
  const isCompiling = useEditorStore(selectActiveIsCompiling);
  const setGoToLine = useEditorStore((s) => s.setGoToLine);

  const handleErrorClick = (error: CompileError) => {
    if (error.line !== null) {
      setGoToLine({ line: error.line, column: error.column ?? 1 });
    }
  };

  return (
    <div className="preview-container">
      <div className="preview-header">
        <span className="preview-title">Preview</span>
        {isCompiling && <span className="preview-status">Compiling...</span>}
      </div>
      <div className="preview-content">
        {compileResult?.success ? (
          <div className="preview-pages">
            {compileResult.pages.map((page, index) => (
              <img
                key={index}
                src={page}
                alt={`Page ${index + 1}`}
                className="preview-page"
              />
            ))}
          </div>
        ) : compileResult?.errors && compileResult.errors.length > 0 ? (
          <div className="preview-errors">
            <h3>Compilation Errors</h3>
            {compileResult.errors.map((error, index) => (
              <ErrorItem
                key={index}
                error={error}
                onClick={() => handleErrorClick(error)}
              />
            ))}
          </div>
        ) : (
          <div className="preview-empty">
            <p>Start typing to see preview...</p>
          </div>
        )}
        {compileResult?.warnings && compileResult.warnings.length > 0 && (
          <div className="preview-warnings">
            <h4>Warnings</h4>
            {compileResult.warnings.map((warning, index) => (
              <ErrorItem
                key={index}
                error={warning}
                onClick={() => handleErrorClick(warning)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
