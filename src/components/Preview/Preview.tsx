import { useEditorStore } from "../../stores/editorStore";
import "./Preview.css";

export function Preview() {
  const { compileResult, isCompiling } = useEditorStore();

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
              <div key={index} className="preview-error">
                {error.message}
              </div>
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
              <div key={index} className="preview-warning">
                {warning.message}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
