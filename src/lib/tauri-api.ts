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

export async function openFolderDialog(): Promise<string | null> {
  const result = await open({
    directory: true,
    multiple: false,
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
