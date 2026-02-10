import { useEffect, useCallback } from "react";
import {
  useEditorStore,
  selectVaultPath,
  selectIndexVersion,
} from "../../stores/editorStore";
import { listTemplates, TemplateInfo } from "../../lib/tauri-api";
import "./TemplateSelector.css";

// Generates the import/show line for a template
function generateTemplateImport(
  templatePath: string,
  vaultPath: string,
): string {
  // Convert absolute path to relative path from vault
  let relativePath = templatePath;
  if (templatePath.startsWith(vaultPath)) {
    relativePath = templatePath.slice(vaultPath.length);
    if (relativePath.startsWith("/")) {
      relativePath = relativePath.slice(1);
    }
  }
  return `#import "${relativePath}": apply\n#show: apply\n`;
}

// Regex to detect existing template import pattern
const TEMPLATE_IMPORT_REGEX =
  /^#import\s+"([^"]+)":\s*(\w+)\s*\n#show:\s*\2\s*\n/;

// Extract current template path from document content
function detectTemplateInDocument(content: string): string | null {
  const match = content.match(TEMPLATE_IMPORT_REGEX);
  if (match) {
    return match[1]; // Return the path from the import
  }
  return null;
}

// Remove existing template import from content
function removeTemplateImport(content: string): string {
  return content.replace(TEMPLATE_IMPORT_REGEX, "");
}

export interface TemplateSelectorProps {
  onInsertTemplate: (importLines: string) => void;
  onRemoveTemplate: () => void;
  documentContent: string;
}

export function TemplateSelector({
  onInsertTemplate,
  onRemoveTemplate,
  documentContent,
}: TemplateSelectorProps) {
  const vaultPath = useEditorStore(selectVaultPath);
  const indexVersion = useEditorStore(selectIndexVersion);
  const templates = useEditorStore((s) => s.templates);
  const setTemplates = useEditorStore((s) => s.setTemplates);

  // Load templates when vault is initialized
  useEffect(() => {
    async function loadTemplates() {
      if (!vaultPath) {
        setTemplates([]);
        return;
      }

      try {
        const templateList = await listTemplates();
        setTemplates(templateList);
      } catch (error) {
        console.error("Failed to load templates:", error);
        setTemplates([]);
      }
    }

    loadTemplates();
  }, [vaultPath, indexVersion, setTemplates]);

  // Detect current template from document content
  const currentTemplatePath = detectTemplateInDocument(documentContent);
  const currentTemplate = templates.find((t) => {
    if (!vaultPath) return false;
    let relativePath = t.path;
    if (t.path.startsWith(vaultPath)) {
      relativePath = t.path.slice(vaultPath.length);
      if (relativePath.startsWith("/")) {
        relativePath = relativePath.slice(1);
      }
    }
    return relativePath === currentTemplatePath;
  });

  // Handle template selection change
  const handleTemplateChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const templatePath = e.target.value;

      if (!templatePath) {
        // "None" selected - remove template import
        onRemoveTemplate();
        return;
      }

      const template = templates.find((t) => t.path === templatePath);
      if (!template || !vaultPath) return;

      const importLines = generateTemplateImport(template.path, vaultPath);
      onInsertTemplate(importLines);
    },
    [templates, vaultPath, onInsertTemplate, onRemoveTemplate],
  );

  return (
    <div className="template-selector">
      <label htmlFor="template-select">Template:</label>
      <select
        id="template-select"
        value={currentTemplate?.path ?? ""}
        onChange={handleTemplateChange}
        disabled={templates.length === 0 && !vaultPath}
      >
        {!vaultPath ? (
          <option value="">Open a vault first</option>
        ) : templates.length === 0 ? (
          <option value="">No templates found</option>
        ) : (
          <>
            <option value="">None</option>
            {templates.map((template: TemplateInfo) => (
              <option key={template.path} value={template.path}>
                {template.name}
              </option>
            ))}
          </>
        )}
      </select>
    </div>
  );
}

// Export utilities for use in Editor
export { removeTemplateImport, detectTemplateInDocument };
