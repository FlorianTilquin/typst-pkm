import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

export interface FileEntry {
  name: string;
  path: string;
  is_directory: boolean;
  is_typst_file: boolean;
}

export interface CompileError {
  message: string;
  line: number | null;
  column: number | null;
  hints: string[];
}

export interface CompileResult {
  success: boolean;
  pages: string[];
  errors: CompileError[];
  warnings: CompileError[];
}

export async function compileTypst(
  source: string,
  basePath?: string,
): Promise<CompileResult> {
  return invoke<CompileResult>("compile_typst", {
    source,
    basePath: basePath ?? null,
  });
}

export async function readFile(path: string): Promise<string> {
  return invoke<string>("read_file", { path });
}

export async function writeFile(path: string, content: string): Promise<void> {
  return invoke<void>("write_file", { path, content });
}

export async function listDirectory(path: string): Promise<FileEntry[]> {
  return invoke<FileEntry[]>("list_directory", { path });
}

export async function openFileDialog(): Promise<string | null> {
  const result = await open({
    multiple: false,
    filters: [
      { name: "Typst Files", extensions: ["typ"] },
      { name: "All Files", extensions: ["*"] },
    ],
  });
  return result as string | null;
}

export async function openFolderDialog(
  defaultPath?: string,
): Promise<string | null> {
  const result = await open({
    directory: true,
    multiple: false,
    defaultPath,
  });
  return result as string | null;
}

export async function saveFileDialog(
  defaultPath?: string,
): Promise<string | null> {
  const result = await save({
    defaultPath,
    filters: [
      { name: "Typst Files", extensions: ["typ"] },
      { name: "All Files", extensions: ["*"] },
    ],
  });
  return result;
}

export async function savePdfDialog(
  defaultPath?: string,
): Promise<string | null> {
  const result = await save({
    defaultPath: defaultPath?.replace(/\.typ$/, ".pdf"),
    filters: [{ name: "PDF Files", extensions: ["pdf"] }],
  });
  return result;
}

// Knowledge Management API

export interface Document {
  id: string;
  path: string;
  title: string;
  content_hash: string;
  created_at: string;
  modified_at: string;
  aliases: string[];
  tags: string[];
}

export interface BacklinkResult {
  source_path: string;
  source_title: string;
  line_number: number;
  context: string | null;
}

export interface TagResult {
  name: string;
  count: number;
}

export interface DocumentRef {
  path: string;
  title: string;
}

export interface GraphNode {
  id: string;
  path: string;
  title: string;
}

export interface GraphEdge {
  source: string;
  target: string;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphEdge[];
}

export interface IndexResult {
  indexed: number;
  errors: string[];
}

export async function initVault(vaultPath: string): Promise<void> {
  return invoke<void>("init_vault", { vaultPath });
}

export async function indexVault(): Promise<IndexResult> {
  return invoke<IndexResult>("index_vault");
}

export async function getAllDocuments(): Promise<Document[]> {
  return invoke<Document[]>("get_all_documents");
}

export async function getBacklinks(docPath: string): Promise<BacklinkResult[]> {
  return invoke<BacklinkResult[]>("get_backlinks", { docPath });
}

export async function getAllTags(): Promise<TagResult[]> {
  return invoke<TagResult[]>("get_all_tags");
}

export async function getDocumentsByTag(tag: string): Promise<DocumentRef[]> {
  return invoke<DocumentRef[]>("get_documents_by_tag", { tag });
}

export async function getGraphData(): Promise<GraphData> {
  return invoke<GraphData>("get_graph_data");
}

// Search API

export interface SearchResult {
  path: string;
  title: string;
  snippet: string;
  score: number;
}

export async function searchDocuments(
  query: string,
  limit?: number,
): Promise<SearchResult[]> {
  return invoke<SearchResult[]>("search_documents", {
    query,
    limit: limit ?? null,
  });
}

// PDF Export API

export interface PdfExportResult {
  success: boolean;
  error: string | null;
}

export async function exportPdf(
  source: string,
  basePath: string | null,
  outputPath: string,
): Promise<PdfExportResult> {
  return invoke<PdfExportResult>("export_pdf", {
    source,
    basePath,
    outputPath,
  });
}

// Template API

export interface TemplateInfo {
  name: string;
  path: string;
}

export async function listTemplates(): Promise<TemplateInfo[]> {
  return invoke<TemplateInfo[]>("list_templates");
}

export async function readTemplate(path: string): Promise<string> {
  return invoke<string>("read_template", { path });
}

export async function getDocumentTemplate(
  docPath: string,
): Promise<string | null> {
  return invoke<string | null>("get_document_template", { docPath });
}

export async function setDocumentTemplate(
  docPath: string,
  templatePath: string | null,
): Promise<void> {
  return invoke<void>("set_document_template", { docPath, templatePath });
}

// App Config API

export async function getLastVault(): Promise<string | null> {
  return invoke<string | null>("get_last_vault");
}

export async function saveLastVault(vaultPath: string): Promise<void> {
  return invoke<void>("save_last_vault", { vaultPath });
}

// Ollama API

export interface OllamaMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface OllamaModelInfo {
  name: string;
  size: number;
  modified_at: string;
}

export interface OllamaChatChunk {
  message: OllamaMessage;
  done: boolean;
}

export async function checkOllama(): Promise<boolean> {
  return invoke<boolean>("check_ollama");
}

export async function listOllamaModels(): Promise<OllamaModelInfo[]> {
  return invoke<OllamaModelInfo[]>("list_ollama_models");
}

export async function sendOllamaMessage(
  model: string,
  messages: OllamaMessage[],
): Promise<void> {
  return invoke<void>("send_ollama_message", { model, messages });
}
