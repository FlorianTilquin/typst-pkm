use chrono::{Datelike, Local};
use parking_lot::Mutex;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, OnceLock};
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime};
use typst::syntax::{FileId, Source, VirtualPath};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, World};

// Embed the New Computer Modern fonts for math support
const NEWCM_REGULAR: &[u8] = include_bytes!("../../fonts/NewCM10-Regular.otf");
const NEWCM_BOLD: &[u8] = include_bytes!("../../fonts/NewCM10-Bold.otf");
const NEWCM_ITALIC: &[u8] = include_bytes!("../../fonts/NewCM10-Italic.otf");
const NEWCM_MATH: &[u8] = include_bytes!("../../fonts/NewCMMath-Regular.otf");

// Global font cache - loaded once at startup
static FONT_CACHE: OnceLock<FontCache> = OnceLock::new();

struct FontCache {
    book: LazyHash<FontBook>,
    fonts: Vec<Font>,
}

impl FontCache {
    fn load() -> Self {
        let mut fonts = Vec::new();

        // Load embedded fonts first (for math support)
        for data in [NEWCM_REGULAR, NEWCM_BOLD, NEWCM_ITALIC, NEWCM_MATH] {
            let buffer = Bytes::new(data.to_vec());
            for font in Font::iter(buffer) {
                fonts.push(font);
            }
        }

        // Then load system fonts
        Self::load_system_fonts(&mut fonts);

        let book = FontBook::from_fonts(fonts.iter());
        FontCache {
            book: LazyHash::new(book),
            fonts,
        }
    }

    fn load_system_fonts(fonts: &mut Vec<Font>) {
        let font_paths = [
            "/usr/share/fonts",
            "/usr/local/share/fonts",
            "~/.local/share/fonts",
            "~/.fonts",
            "/System/Library/Fonts",
            "/Library/Fonts",
            "~/Library/Fonts",
            "C:\\Windows\\Fonts",
        ];

        for path in font_paths {
            let expanded = shellexpand::tilde(path);
            let path = PathBuf::from(expanded.as_ref());
            if path.exists() {
                Self::scan_font_dir(&path, fonts);
            }
        }
    }

    fn scan_font_dir(dir: &PathBuf, fonts: &mut Vec<Font>) {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    Self::scan_font_dir(&path, fonts);
                } else if let Some(ext) = path.extension() {
                    let ext = ext.to_string_lossy().to_lowercase();
                    if ext == "ttf" || ext == "otf" || ext == "ttc" {
                        if let Ok(data) = std::fs::read(&path) {
                            let buffer = Bytes::new(data);
                            for font in Font::iter(buffer) {
                                fonts.push(font);
                            }
                        }
                    }
                }
            }
        }
    }
}

fn get_font_cache() -> &'static FontCache {
    FONT_CACHE.get_or_init(FontCache::load)
}

pub struct PkmWorld {
    library: LazyHash<Library>,
    main_source: Source,
    base_path: Option<PathBuf>,
    file_cache: Arc<Mutex<HashMap<FileId, Source>>>,
}

impl PkmWorld {
    pub fn new(source_code: String, base_path: Option<PathBuf>) -> Self {
        let main_id = FileId::new(None, VirtualPath::new("main.typ"));
        let main_source = Source::new(main_id, source_code);

        PkmWorld {
            library: LazyHash::new(Library::default()),
            main_source,
            base_path,
            file_cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }
}

impl World for PkmWorld {
    fn library(&self) -> &LazyHash<Library> {
        &self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        &get_font_cache().book
    }

    fn main(&self) -> FileId {
        self.main_source.id()
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.main_source.id() {
            return Ok(self.main_source.clone());
        }

        // Check cache
        {
            let cache = self.file_cache.lock();
            if let Some(source) = cache.get(&id) {
                return Ok(source.clone());
            }
        }

        // Try to load from file system
        if let Some(base) = &self.base_path {
            let vpath = id.vpath();
            let path = base.join(vpath.as_rootless_path());

            if path.exists() {
                match std::fs::read_to_string(&path) {
                    Ok(content) => {
                        let source = Source::new(id, content);
                        let mut cache = self.file_cache.lock();
                        cache.insert(id, source.clone());
                        return Ok(source);
                    }
                    Err(e) => {
                        return Err(FileError::from_io(e, &path));
                    }
                }
            }
        }

        Err(FileError::NotFound(id.vpath().as_rootless_path().to_path_buf()))
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        if let Some(base) = &self.base_path {
            let vpath = id.vpath();
            let path = base.join(vpath.as_rootless_path());

            if path.exists() {
                match std::fs::read(&path) {
                    Ok(data) => return Ok(Bytes::new(data)),
                    Err(e) => return Err(FileError::from_io(e, &path)),
                }
            }
        }

        Err(FileError::NotFound(id.vpath().as_rootless_path().to_path_buf()))
    }

    fn font(&self, index: usize) -> Option<Font> {
        get_font_cache().fonts.get(index).cloned()
    }

    fn today(&self, offset: Option<i64>) -> Option<Datetime> {
        let now = Local::now();
        let offset_hours = offset.unwrap_or(0);
        let adjusted = now + chrono::Duration::hours(offset_hours);

        Datetime::from_ymd(
            adjusted.year(),
            adjusted.month().try_into().ok()?,
            adjusted.day().try_into().ok()?,
        )
    }
}
