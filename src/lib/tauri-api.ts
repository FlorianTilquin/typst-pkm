import { invoke } from "@tauri-apps/api/core";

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
  basePath?: string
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
