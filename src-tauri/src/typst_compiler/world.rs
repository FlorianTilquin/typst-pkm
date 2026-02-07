use chrono::{Datelike, Local};
use parking_lot::Mutex;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, OnceLock};
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime};
use typst::syntax::package::PackageSpec;
use typst::syntax::{FileId, Source, VirtualPath};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, World};
use typst_kit::download::{Downloader, ProgressSink};
use typst_kit::package::PackageStorage;

// Embed the New Computer Modern fonts for math support
const NEWCM_REGULAR: &[u8] = include_bytes!("../../fonts/NewCM10-Regular.otf");
const NEWCM_BOLD: &[u8] = include_bytes!("../../fonts/NewCM10-Bold.otf");
const NEWCM_ITALIC: &[u8] = include_bytes!("../../fonts/NewCM10-Italic.otf");
const NEWCM_MATH: &[u8] = include_bytes!("../../fonts/NewCMMath-Regular.otf");

const TYPST_PACKAGES_SUBDIR: &str = "typst/packages";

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
    source_cache: Arc<Mutex<HashMap<FileId, Source>>>,
    package_storage: PackageStorage,
    package_path_cache: Arc<Mutex<HashMap<PackageSpec, PathBuf>>>,
}

impl PkmWorld {
    pub fn new(source_code: String, base_path: Option<PathBuf>) -> Self {
        let main_id = FileId::new(None, VirtualPath::new("main.typ"));
        let main_source = Source::new(main_id, source_code);

        // Set up package storage using standard XDG directories
        // This shares the cache with the Typst CLI
        let cache_dir = dirs::cache_dir().map(|d| d.join(TYPST_PACKAGES_SUBDIR));
        let data_dir = dirs::data_dir().map(|d| d.join(TYPST_PACKAGES_SUBDIR));
        let downloader = Downloader::new("typst-pkm/0.1.0");
        let package_storage = PackageStorage::new(cache_dir, data_dir, downloader);

        PkmWorld {
            library: LazyHash::new(Library::default()),
            main_source,
            base_path,
            source_cache: Arc::new(Mutex::new(HashMap::new())),
            package_storage,
            package_path_cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// Resolve a FileId to a real filesystem path.
    /// For package files (@preview, @local), downloads/locates the package first.
    /// For project files, resolves relative to the vault base_path.
    fn resolve_path(&self, id: FileId) -> FileResult<PathBuf> {
        let root = if let Some(spec) = id.package() {
            // Check package path cache first
            {
                let cache = self.package_path_cache.lock();
                if let Some(path) = cache.get(spec) {
                    return id.vpath().resolve(path).ok_or(FileError::AccessDenied);
                }
            }

            // Prepare the package (downloads @preview packages if needed)
            let package_dir = self
                .package_storage
                .prepare_package(spec, &mut ProgressSink)
                .map_err(|err| FileError::Package(err))?;

            // Cache the resolved package directory
            {
                let mut cache = self.package_path_cache.lock();
                cache.insert(spec.clone(), package_dir.clone());
            }

            package_dir
        } else {
            // Project file: use the vault base path
            match &self.base_path {
                Some(base) => base.clone(),
                None => {
                    return Err(FileError::NotFound(
                        id.vpath().as_rootless_path().to_path_buf(),
                    ))
                }
            }
        };

        id.vpath().resolve(&root).ok_or(FileError::AccessDenied)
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

        // Check source cache
        {
            let cache = self.source_cache.lock();
            if let Some(source) = cache.get(&id) {
                return Ok(source.clone());
            }
        }

        // Resolve path (handles both project files and packages)
        let path = self.resolve_path(id)?;

        let content = std::fs::read_to_string(&path).map_err(|e| FileError::from_io(e, &path))?;

        let source = Source::new(id, content);
        let mut cache = self.source_cache.lock();
        cache.insert(id, source.clone());
        Ok(source)
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        // Resolve path (handles both project files and packages)
        let path = self.resolve_path(id)?;

        let data = std::fs::read(&path).map_err(|e| FileError::from_io(e, &path))?;

        Ok(Bytes::new(data))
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
