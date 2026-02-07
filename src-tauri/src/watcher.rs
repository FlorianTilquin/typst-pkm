use notify::{
    event::{CreateKind, ModifyKind, RemoveKind},
    EventKind, RecommendedWatcher, RecursiveMode, Watcher,
};
use std::path::PathBuf;
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, serde::Serialize)]
pub struct FileChangeEvent {
    pub path: String,
    pub kind: String, // "created", "modified", "removed"
}

pub fn start_watcher(vault_path: PathBuf, app_handle: AppHandle) -> Option<RecommendedWatcher> {
    let (tx, rx) = mpsc::channel();

    let mut watcher = notify::recommended_watcher(move |res: Result<notify::Event, _>| {
        if let Ok(event) = res {
            let _ = tx.send(event);
        }
    })
    .ok()?;

    watcher.watch(&vault_path, RecursiveMode::Recursive).ok()?;

    // Debounce thread: collect events and emit after 500ms of quiet
    thread::spawn(move || {
        let debounce = Duration::from_millis(500);
        let mut pending: Vec<FileChangeEvent> = Vec::new();
        let mut last_event = Instant::now();

        loop {
            match rx.recv_timeout(Duration::from_millis(100)) {
                Ok(event) => {
                    let kind_str = match event.kind {
                        EventKind::Create(CreateKind::File) => Some("created"),
                        EventKind::Modify(ModifyKind::Data(_)) => Some("modified"),
                        EventKind::Modify(ModifyKind::Name(_)) => Some("modified"),
                        EventKind::Remove(RemoveKind::File) => Some("removed"),
                        _ => None,
                    };

                    if let Some(kind) = kind_str {
                        for path in &event.paths {
                            // Only watch .typ files, ignore hidden dirs
                            if path.extension().map(|e| e == "typ").unwrap_or(false)
                                && !path
                                    .components()
                                    .any(|c| c.as_os_str().to_string_lossy().starts_with('.'))
                            {
                                let path_str = path.to_string_lossy().to_string();
                                // Deduplicate: don't add if same path+kind already pending
                                if !pending.iter().any(|p| p.path == path_str && p.kind == kind) {
                                    pending.push(FileChangeEvent {
                                        path: path_str,
                                        kind: kind.to_string(),
                                    });
                                }
                            }
                        }
                        last_event = Instant::now();
                    }
                }
                Err(mpsc::RecvTimeoutError::Timeout) => {
                    if !pending.is_empty() && last_event.elapsed() >= debounce {
                        for event in pending.drain(..) {
                            let _ = app_handle.emit("file-changed", &event);
                        }
                    }
                }
                Err(mpsc::RecvTimeoutError::Disconnected) => break,
            }
        }
    });

    Some(watcher)
}
