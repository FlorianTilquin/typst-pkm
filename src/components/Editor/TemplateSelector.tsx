import { useEffect, useCallback, useRef } from "react";
import { useEditorStore } from "../../stores/editorStore";
import {
  listTemplates,
  readTemplate,
  getDocumentTemplate,
  setDocumentTemplate,
  TemplateInfo,
} from "../../lib/tauri-api";
import "./TemplateSelector.css";

export function TemplateSelector() {
  const {
    vaultPath,
    currentFilePath,
    templates,
    selectedTemplate,
    indexVersion,
    setTemplates,
    setSelectedTemplate,
    setTemplateContent,
  } = useEditorStore();

  const isLoadingPreference = useRef(false);

  // Load templates when vault is initialized (indexVersion changes after initVault completes)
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

  // Track the last loaded file path to avoid re-running on template list changes
  const lastLoadedFileRef = useRef<string | null>(null);

  // Load saved template preference when document changes
  useEffect(() => {
    async function loadSavedTemplate() {
      // Only load if we have a file path and it's different from last loaded
      if (!currentFilePath || templates.length === 0) {
        return;
      }

      // Skip if we already loaded for this file
      if (lastLoadedFileRef.current === currentFilePath) {
        return;
      }

      lastLoadedFileRef.current = currentFilePath;
      isLoadingPreference.current = true;

      try {
        const savedTemplatePath = await getDocumentTemplate(currentFilePath);

        if (savedTemplatePath) {
          const template = templates.find((t) => t.path === savedTemplatePath);
          if (template) {
            const content = await readTemplate(savedTemplatePath);
            setSelectedTemplate(template);
            setTemplateContent(content);
          } else {
            // Template no longer exists, but don't reset current selection
            console.warn("Saved template no longer exists:", savedTemplatePath);
          }
        }
        // If no saved preference, keep current selection (don't reset)
      } catch (error) {
        console.error("Failed to load saved template:", error);
      } finally {
        isLoadingPreference.current = false;
      }
    }

    loadSavedTemplate();
  }, [currentFilePath, templates, setSelectedTemplate, setTemplateContent]);

  // Handle template selection change
  const handleTemplateChange = useCallback(
    async (e: React.ChangeEvent<HTMLSelectElement>) => {
      const templatePath = e.target.value;

      if (!templatePath) {
        // "None" selected
        setSelectedTemplate(null);
        setTemplateContent(null);

        // Save preference
        if (currentFilePath && !isLoadingPreference.current) {
          try {
            await setDocumentTemplate(currentFilePath, null);
          } catch (error) {
            console.error("Failed to save template preference:", error);
          }
        }
        return;
      }

      const template = templates.find((t) => t.path === templatePath);
      if (!template) return;

      try {
        const content = await readTemplate(templatePath);
        setSelectedTemplate(template);
        setTemplateContent(content);

        // Save preference
        if (currentFilePath && !isLoadingPreference.current) {
          await setDocumentTemplate(currentFilePath, templatePath);
        }
      } catch (error) {
        console.error("Failed to load template content:", error);
      }
    },
    [templates, currentFilePath, setSelectedTemplate, setTemplateContent],
  );

  // Always show the selector (with appropriate message if no templates)
  return (
    <div className="template-selector">
      <label htmlFor="template-select">Template:</label>
      <select
        id="template-select"
        value={selectedTemplate?.path ?? ""}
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
