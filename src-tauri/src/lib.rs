mod database;
mod ollama;
mod parser;
mod search;
mod typst_compiler;
mod watcher;

use database::{Database, Document, DocumentRepository, LinkRepository, TagRepository};
use parking_lot::Mutex;
use parser::parse_document;
use search::{SearchEngine, SearchResult};
use std::path::PathBuf;
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem, SubmenuBuilder};
use tauri::{Emitter, Manager, State};
use typst_compiler::{compile_to_images, compile_to_pdf, CompileResult, PdfExportResult};

pub struct AppState {
    pub db: Mutex<Option<Database>>,
    pub vault_path: Mutex<Option<PathBuf>>,
    pub search_engine: Mutex<Option<SearchEngine>>,
    pub _watcher: Mutex<Option<notify::RecommendedWatcher>>,
    pub ollama_client: ollama::OllamaClient,
}

fn config_file_path() -> PathBuf {
    let config_dir = dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("typst-pkm");
    config_dir.join("config.json")
}

#[tauri::command]
fn get_last_vault() -> Result<Option<String>, String> {
    let path = config_file_path();
    if !path.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let config: serde_json::Value = serde_json::from_str(&content).map_err(|e| e.to_string())?;
    Ok(config
        .get("last_vault")
        .and_then(|v| v.as_str())
        .map(String::from))
}

#[tauri::command]
fn save_last_vault(vault_path: &str) -> Result<(), String> {
    let path = config_file_path();
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }

    let mut config: serde_json::Value = if path.exists() {
        let content = std::fs::read_to_string(&path).unwrap_or_default();
        serde_json::from_str(&content).unwrap_or(serde_json::json!({}))
    } else {
        serde_json::json!({})
    };

    config["last_vault"] = serde_json::Value::String(vault_path.to_string());

    let content = serde_json::to_string_pretty(&config).map_err(|e| e.to_string())?;
    std::fs::write(&path, content).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn compile_typst(source: &str, base_path: Option<String>) -> CompileResult {
    let base = base_path.map(PathBuf::from);
    compile_to_images(source, base)
}

#[tauri::command]
fn export_pdf(source: &str, base_path: Option<String>, output_path: &str) -> PdfExportResult {
    let base = base_path.map(PathBuf::from);
    let output = PathBuf::from(output_path);
    compile_to_pdf(source, base, &output)
}

/// Validate that a path is inside the vault directory to prevent path traversal.
fn validate_path_in_vault(path: &str, state: &State<AppState>) -> Result<PathBuf, String> {
    let vault_guard = state.vault_path.lock();
    let vault_path = vault_guard.as_ref().ok_or("Vault not initialized")?;
    let canonical_vault = vault_path
        .canonicalize()
        .map_err(|e| format!("Failed to resolve vault path: {}", e))?;
    let target = PathBuf::from(path);
    let canonical_target = if target.exists() {
        target
            .canonicalize()
            .map_err(|e| format!("Failed to resolve path: {}", e))?
    } else {
        // For new files, canonicalize the parent directory and append the filename
        let parent = target.parent().ok_or("Invalid path")?;
        let filename = target.file_name().ok_or("Invalid filename")?;
        parent
            .canonicalize()
            .map_err(|e| format!("Failed to resolve path: {}", e))?
            .join(filename)
    };

    if !canonical_target.starts_with(&canonical_vault) {
        return Err("Access denied: path is outside the vault".to_string());
    }
    Ok(canonical_target)
}

#[tauri::command]
fn read_file(state: State<AppState>, path: &str) -> Result<String, String> {
    validate_path_in_vault(path, &state)?;
    std::fs::read_to_string(path).map_err(|e| e.to_string())
}

#[tauri::command]
fn write_file(state: State<AppState>, path: &str, content: &str) -> Result<(), String> {
    validate_path_in_vault(path, &state)?;
    std::fs::write(path, content).map_err(|e| e.to_string())
}

#[tauri::command]
fn list_directory(path: &str) -> Result<Vec<FileEntry>, String> {
    let mut entries = Vec::new();
    let dir = std::fs::read_dir(path).map_err(|e| e.to_string())?;

    for entry in dir.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        let is_dir = path.is_dir();
        let is_typst = path.extension().map(|e| e == "typ").unwrap_or(false);

        entries.push(FileEntry {
            name,
            path: path.to_string_lossy().to_string(),
            is_directory: is_dir,
            is_typst_file: is_typst,
        });
    }

    entries.sort_by(|a, b| match (a.is_directory, b.is_directory) {
        (true, false) => std::cmp::Ordering::Less,
        (false, true) => std::cmp::Ordering::Greater,
        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
    });

    Ok(entries)
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct FileEntry {
    pub name: String,
    pub path: String,
    pub is_directory: bool,
    pub is_typst_file: bool,
}

#[tauri::command]
fn init_vault(
    state: State<AppState>,
    app_handle: tauri::AppHandle,
    vault_path: &str,
) -> Result<(), String> {
    let vault = PathBuf::from(vault_path);

    // Create database in vault's .typst-pkm directory
    let db_dir = vault.join(".typst-pkm");
    std::fs::create_dir_all(&db_dir).map_err(|e| e.to_string())?;

    let db_path = db_dir.join("index.db");
    let db = Database::open(&db_path).map_err(|e| e.to_string())?;

    // Initialize search engine
    let search_path = db_dir.join("search");
    let search_engine = SearchEngine::new(&search_path)?;

    // Start file watcher
    let watcher_handle = watcher::start_watcher(vault.clone(), app_handle);

    // Store in state
    *state.db.lock() = Some(db);
    *state.vault_path.lock() = Some(vault);
    *state.search_engine.lock() = Some(search_engine);
    *state._watcher.lock() = watcher_handle;

    Ok(())
}

#[tauri::command]
fn index_vault(state: State<AppState>) -> Result<IndexResult, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let vault_guard = state.vault_path.lock();
    let vault_path = vault_guard.as_ref().ok_or("Vault path not set")?;

    let search_guard = state.search_engine.lock();
    let search_engine = search_guard
        .as_ref()
        .ok_or("Search engine not initialized")?;

    let doc_repo = DocumentRepository::new(db);
    let link_repo = LinkRepository::new(db);
    let tag_repo = TagRepository::new(db);

    let mut indexed = 0;
    let mut errors = Vec::new();
    let mut search_docs = Vec::new();

    // Walk the vault directory and index all .typ files
    for entry in walkdir(vault_path) {
        if let Ok(path) = entry {
            if path.extension().map(|e| e == "typ").unwrap_or(false) {
                match std::fs::read_to_string(&path) {
                    Ok(content) => {
                        let parsed = parse_document(&path, &content, vault_path);

                        // Check if document already exists
                        let doc_id = if let Ok(Some(existing)) =
                            doc_repo.get_by_path(&parsed.document.path)
                        {
                            if existing.content_hash == parsed.document.content_hash {
                                continue; // No changes
                            }
                            // Clear old links and tags for re-indexing
                            let _ = link_repo.delete_for_document(&existing.id);
                            let _ = tag_repo.remove_tags_from_document(&existing.id);
                            // Reuse existing ID
                            existing.id
                        } else {
                            parsed.document.id.clone()
                        };

                        // Store values needed for search before moving parsed.document
                        let search_path = parsed.document.path.clone();
                        let search_title = parsed.document.title.clone();

                        // Create document with correct ID
                        let doc_to_insert = Document {
                            id: doc_id.clone(),
                            ..parsed.document
                        };

                        // Insert or update document
                        if let Err(e) = doc_repo.insert(&doc_to_insert) {
                            errors.push(format!("{}: {}", path.display(), e));
                            continue;
                        }

                        // Insert links with correct document ID
                        for mut link in parsed.links {
                            link.source_doc_id = doc_id.clone();
                            if let Err(e) = link_repo.insert(&link) {
                                errors.push(format!("Link error in {}: {}", path.display(), e));
                            }
                        }

                        // Insert tags with correct document ID
                        for tag in parsed.tags {
                            if let Err(e) = tag_repo.add_tag_to_document(
                                &doc_id,
                                &tag.name,
                                Some(tag.line_number),
                            ) {
                                errors.push(format!("Tag error in {}: {}", path.display(), e));
                            }
                        }

                        // Collect for full-text search indexing
                        search_docs.push((search_path, search_title, content.clone()));

                        indexed += 1;
                    }
                    Err(e) => {
                        errors.push(format!("{}: {}", path.display(), e));
                    }
                }
            }
        }
    }

    // Resolve links after indexing all documents
    resolve_all_links(db).map_err(|e| e.to_string())?;

    // Index documents in search engine — do this before reporting success
    // so that search index stays in sync with the database
    if !search_docs.is_empty() {
        search_engine
            .index_documents(search_docs)
            .map_err(|e| format!("Search indexing failed: {}", e))?;
    }

    Ok(IndexResult { indexed, errors })
}

fn walkdir(path: &PathBuf) -> Vec<Result<PathBuf, std::io::Error>> {
    let mut results = Vec::new();
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            let entry_path = entry.path();
            if entry_path.is_dir() {
                // Skip hidden directories
                if !entry_path
                    .file_name()
                    .and_then(|n| n.to_str())
                    .map(|n| n.starts_with('.'))
                    .unwrap_or(false)
                {
                    results.extend(walkdir(&entry_path));
                }
            } else {
                results.push(Ok(entry_path));
            }
        }
    }
    results
}

fn resolve_all_links(db: &Database) -> Result<(), rusqlite::Error> {
    let doc_repo = DocumentRepository::new(db);
    let link_repo = LinkRepository::new(db);

    let unresolved = link_repo.get_all_unresolved_links()?;

    for link in unresolved {
        // Try to find target document by title or alias
        if let Some(target) = doc_repo.find_by_title_or_alias(&link.target_text)? {
            link_repo.resolve_link(link.id, &target.id)?;
        }
    }

    Ok(())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct IndexResult {
    pub indexed: i32,
    pub errors: Vec<String>,
}

#[tauri::command]
fn get_all_documents(state: State<AppState>) -> Result<Vec<Document>, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let repo = DocumentRepository::new(db);
    repo.get_all().map_err(|e| e.to_string())
}

#[tauri::command]
fn get_backlinks(state: State<AppState>, doc_path: &str) -> Result<Vec<BacklinkResult>, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let doc_repo = DocumentRepository::new(db);
    let link_repo = LinkRepository::new(db);

    let doc = doc_repo
        .get_by_path(doc_path)
        .map_err(|e| e.to_string())?
        .ok_or("Document not found")?;

    let backlinks = link_repo
        .get_backlinks(&doc.id)
        .map_err(|e| e.to_string())?;

    Ok(backlinks
        .into_iter()
        .map(|b| BacklinkResult {
            source_path: b.source_path,
            source_title: b.source_title,
            line_number: b.line_number,
            context: b.context,
        })
        .collect())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct BacklinkResult {
    pub source_path: String,
    pub source_title: String,
    pub line_number: i32,
    pub context: Option<String>,
}

#[tauri::command]
fn get_all_tags(state: State<AppState>) -> Result<Vec<TagResult>, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let repo = TagRepository::new(db);
    let tags = repo.get_tags_with_counts().map_err(|e| e.to_string())?;

    Ok(tags
        .into_iter()
        .map(|t| TagResult {
            name: t.name,
            count: t.count,
        })
        .collect())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct TagResult {
    pub name: String,
    pub count: i32,
}

#[tauri::command]
fn get_documents_by_tag(state: State<AppState>, tag: &str) -> Result<Vec<DocumentRef>, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let repo = TagRepository::new(db);
    let docs = repo.get_documents_by_tag(tag).map_err(|e| e.to_string())?;

    Ok(docs
        .into_iter()
        .map(|d| DocumentRef {
            path: d.document_path,
            title: d.document_title,
        })
        .collect())
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct DocumentRef {
    pub path: String,
    pub title: String,
}

#[tauri::command]
fn get_graph_data(state: State<AppState>) -> Result<GraphData, String> {
    let db_guard = state.db.lock();
    let db = db_guard.as_ref().ok_or("Vault not initialized")?;

    let doc_repo = DocumentRepository::new(db);
    let link_repo = LinkRepository::new(db);

    let documents = doc_repo.get_all().map_err(|e| e.to_string())?;
    let edges = link_repo.get_graph_data().map_err(|e| e.to_string())?;

    let nodes: Vec<GraphNode> = documents
        .into_iter()
        .map(|d| GraphNode {
            id: d.id,
            path: d.path,
            title: d.title,
        })
        .collect();

    let links: Vec<GraphEdge> = edges
        .into_iter()
        .map(|(source, target)| GraphEdge { source, target })
        .collect();

    Ok(GraphData { nodes, links })
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct GraphData {
    pub nodes: Vec<GraphNode>,
    pub links: Vec<GraphEdge>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct GraphNode {
    pub id: String,
    pub path: String,
    pub title: String,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct GraphEdge {
    pub source: String,
    pub target: String,
}

#[tauri::command]
fn search_documents(
    state: State<AppState>,
    query: &str,
    limit: Option<usize>,
) -> Result<Vec<SearchResult>, String> {
    let search_guard = state.search_engine.lock();
    let search_engine = search_guard
        .as_ref()
        .ok_or("Search engine not initialized")?;

    let limit = limit.unwrap_or(20);
    search_engine.search(query, limit)
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct TemplateInfo {
    pub name: String,
    pub path: String,
}

#[tauri::command]
fn list_templates(state: State<AppState>) -> Result<Vec<TemplateInfo>, String> {
    let vault_guard = state.vault_path.lock();
    let vault_path = vault_guard.as_ref().ok_or("Vault not initialized")?;

    let mut templates = Vec::new();

    // Check for templates/ directory
    let templates_dir = vault_path.join("templates");
    if templates_dir.is_dir() {
        if let Ok(entries) = std::fs::read_dir(&templates_dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.extension().map(|e| e == "typ").unwrap_or(false) {
                    let name = path
                        .file_stem()
                        .and_then(|s| s.to_str())
                        .unwrap_or("Unknown")
                        .to_string();
                    templates.push(TemplateInfo {
                        name,
                        path: path.to_string_lossy().to_string(),
                    });
                }
            }
        }
    }

    // Also look for *.template.typ files in the root
    if let Ok(entries) = std::fs::read_dir(vault_path) {
        for entry in entries.flatten() {
            let path = entry.path();
            let file_name = path.file_name().and_then(|s| s.to_str()).unwrap_or("");
            if file_name.ends_with(".template.typ") {
                let name = file_name
                    .strip_suffix(".template.typ")
                    .unwrap_or("Unknown")
                    .to_string();
                templates.push(TemplateInfo {
                    name,
                    path: path.to_string_lossy().to_string(),
                });
            }
        }
    }

    // Sort by name
    templates.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));

    Ok(templates)
}

#[tauri::command]
fn read_template(state: State<AppState>, path: &str) -> Result<String, String> {
    validate_path_in_vault(path, &state)?;
    std::fs::read_to_string(path).map_err(|e| format!("Failed to read template: {}", e))
}

#[tauri::command]
fn get_document_template(state: State<AppState>, doc_path: &str) -> Result<Option<String>, String> {
    let vault_guard = state.vault_path.lock();
    let vault_path = vault_guard.as_ref().ok_or("Vault not initialized")?;

    let prefs_path = vault_path.join(".typst-pkm").join("template-prefs.json");

    if !prefs_path.exists() {
        return Ok(None);
    }

    let content = std::fs::read_to_string(&prefs_path)
        .map_err(|e| format!("Failed to read template prefs: {}", e))?;

    let prefs: std::collections::HashMap<String, String> = serde_json::from_str(&content)
        .map_err(|e| format!("Failed to parse template prefs: {}", e))?;

    Ok(prefs.get(doc_path).cloned())
}

#[tauri::command]
fn set_document_template(
    state: State<AppState>,
    doc_path: &str,
    template_path: Option<&str>,
) -> Result<(), String> {
    let vault_guard = state.vault_path.lock();
    let vault_path = vault_guard.as_ref().ok_or("Vault not initialized")?;

    let prefs_dir = vault_path.join(".typst-pkm");
    std::fs::create_dir_all(&prefs_dir).map_err(|e| e.to_string())?;

    let prefs_path = prefs_dir.join("template-prefs.json");

    let mut prefs: std::collections::HashMap<String, String> = if prefs_path.exists() {
        let content = std::fs::read_to_string(&prefs_path)
            .map_err(|e| format!("Failed to read template prefs: {}", e))?;
        serde_json::from_str(&content).unwrap_or_default()
    } else {
        std::collections::HashMap::new()
    };

    match template_path {
        Some(path) => {
            prefs.insert(doc_path.to_string(), path.to_string());
        }
        None => {
            prefs.remove(doc_path);
        }
    }

    let content = serde_json::to_string_pretty(&prefs)
        .map_err(|e| format!("Failed to serialize template prefs: {}", e))?;

    std::fs::write(&prefs_path, content)
        .map_err(|e| format!("Failed to write template prefs: {}", e))?;

    Ok(())
}

#[tauri::command]
async fn check_ollama(state: State<'_, AppState>) -> Result<bool, String> {
    Ok(state.ollama_client.check_availability().await)
}

#[tauri::command]
async fn list_ollama_models(state: State<'_, AppState>) -> Result<Vec<ollama::ModelInfo>, String> {
    state.ollama_client.list_models().await
}

#[tauri::command]
async fn send_ollama_message(
    state: State<'_, AppState>,
    app_handle: tauri::AppHandle,
    model: String,
    messages: Vec<ollama::OllamaMessage>,
) -> Result<(), String> {
    let client = state.ollama_client.clone();
    tauri::async_runtime::spawn(async move {
        if let Err(e) = client
            .chat_stream(app_handle.clone(), model, messages)
            .await
        {
            let _ = app_handle.emit("ollama-error", &e);
        }
    });
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            db: Mutex::new(None),
            vault_path: Mutex::new(None),
            search_engine: Mutex::new(None),
            _watcher: Mutex::new(None),
            ollama_client: ollama::OllamaClient::new(),
        })
        .setup(|app| {
            // Build File menu
            let new_file = MenuItemBuilder::with_id("new_file", "New File")
                .accelerator("CmdOrCtrl+N")
                .build(app)?;
            let open_file = MenuItemBuilder::with_id("open_file", "Open File...")
                .accelerator("CmdOrCtrl+O")
                .build(app)?;
            let open_folder = MenuItemBuilder::with_id("open_folder", "Open Folder...")
                .accelerator("CmdOrCtrl+Shift+O")
                .build(app)?;
            let save = MenuItemBuilder::with_id("save", "Save")
                .accelerator("CmdOrCtrl+S")
                .build(app)?;
            let save_as = MenuItemBuilder::with_id("save_as", "Save As...")
                .accelerator("CmdOrCtrl+Shift+S")
                .build(app)?;
            let export_pdf = MenuItemBuilder::with_id("export_pdf", "Export as PDF...")
                .accelerator("CmdOrCtrl+E")
                .build(app)?;

            let file_menu = SubmenuBuilder::new(app, "File")
                .item(&new_file)
                .separator()
                .item(&open_file)
                .item(&open_folder)
                .separator()
                .item(&save)
                .item(&save_as)
                .separator()
                .item(&export_pdf)
                .separator()
                .item(&PredefinedMenuItem::quit(app, Some("Quit"))?)
                .build()?;

            // Build Edit menu
            let undo = MenuItemBuilder::with_id("undo", "Undo")
                .accelerator("CmdOrCtrl+Z")
                .build(app)?;
            let redo = MenuItemBuilder::with_id("redo", "Redo")
                .accelerator("CmdOrCtrl+Shift+Z")
                .build(app)?;
            let cut = MenuItemBuilder::with_id("cut", "Cut")
                .accelerator("CmdOrCtrl+X")
                .build(app)?;
            let copy = MenuItemBuilder::with_id("copy", "Copy")
                .accelerator("CmdOrCtrl+C")
                .build(app)?;
            let paste = MenuItemBuilder::with_id("paste", "Paste")
                .accelerator("CmdOrCtrl+V")
                .build(app)?;
            let select_all = MenuItemBuilder::with_id("select_all", "Select All")
                .accelerator("CmdOrCtrl+A")
                .build(app)?;
            let find = MenuItemBuilder::with_id("find", "Find...")
                .accelerator("CmdOrCtrl+F")
                .build(app)?;

            let edit_menu = SubmenuBuilder::new(app, "Edit")
                .item(&undo)
                .item(&redo)
                .separator()
                .item(&cut)
                .item(&copy)
                .item(&paste)
                .separator()
                .item(&select_all)
                .separator()
                .item(&find)
                .build()?;

            // Build View menu
            let toggle_sidebar = MenuItemBuilder::with_id("toggle_sidebar", "Toggle Sidebar")
                .accelerator("CmdOrCtrl+B")
                .build(app)?;
            let toggle_preview = MenuItemBuilder::with_id("toggle_preview", "Toggle Preview")
                .accelerator("CmdOrCtrl+P")
                .build(app)?;
            let zoom_in = MenuItemBuilder::with_id("zoom_in", "Zoom In")
                .accelerator("CmdOrCtrl+Plus")
                .build(app)?;
            let zoom_out = MenuItemBuilder::with_id("zoom_out", "Zoom Out")
                .accelerator("CmdOrCtrl+Minus")
                .build(app)?;
            let zoom_reset = MenuItemBuilder::with_id("zoom_reset", "Reset Zoom")
                .accelerator("CmdOrCtrl+0")
                .build(app)?;

            let view_menu = SubmenuBuilder::new(app, "View")
                .item(&toggle_sidebar)
                .item(&toggle_preview)
                .separator()
                .item(&zoom_in)
                .item(&zoom_out)
                .item(&zoom_reset)
                .build()?;

            // Build Help menu
            let about = MenuItemBuilder::with_id("about", "About Typst PKM").build(app)?;

            let help_menu = SubmenuBuilder::new(app, "Help").item(&about).build()?;

            // Build main menu
            let menu = MenuBuilder::new(app)
                .item(&file_menu)
                .item(&edit_menu)
                .item(&view_menu)
                .item(&help_menu)
                .build()?;

            app.set_menu(menu)?;

            Ok(())
        })
        .on_menu_event(|app, event| {
            let window = app.get_webview_window("main").unwrap();
            let id = event.id().as_ref();

            // Emit event to frontend for handling
            let _ = window.emit("menu-event", id);
        })
        .invoke_handler(tauri::generate_handler![
            compile_typst,
            export_pdf,
            get_last_vault,
            save_last_vault,
            read_file,
            write_file,
            list_directory,
            init_vault,
            index_vault,
            get_all_documents,
            get_backlinks,
            get_all_tags,
            get_documents_by_tag,
            get_graph_data,
            search_documents,
            list_templates,
            read_template,
            get_document_template,
            set_document_template,
            check_ollama,
            list_ollama_models,
            send_ollama_message
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
