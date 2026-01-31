mod world;

use base64::{engine::general_purpose::STANDARD, Engine};
use std::path::PathBuf;
use typst::diag::SourceDiagnostic;
use typst::layout::PagedDocument;
use typst_render::render;

pub use world::PkmWorld;

#[derive(Debug, Clone, serde::Serialize)]
pub struct PdfExportResult {
    pub success: bool,
    pub error: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct CompileError {
    pub message: String,
    pub line: Option<usize>,
    pub column: Option<usize>,
}

impl From<&SourceDiagnostic> for CompileError {
    fn from(diag: &SourceDiagnostic) -> Self {
        CompileError {
            message: diag.message.to_string(),
            line: None,
            column: None,
        }
    }
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct CompileResult {
    pub success: bool,
    pub pages: Vec<String>, // base64 encoded PNG images
    pub errors: Vec<CompileError>,
    pub warnings: Vec<CompileError>,
}

pub fn compile_to_images(source_code: &str, base_path: Option<PathBuf>) -> CompileResult {
    let world = PkmWorld::new(source_code.to_string(), base_path);

    let result = typst::compile::<PagedDocument>(&world);

    // Collect warnings
    let warnings: Vec<CompileError> = result.warnings
        .iter()
        .map(|w| CompileError::from(w))
        .collect();

    match result.output {
        Ok(document) => {
            let mut pages = Vec::new();

            for page in document.pages.iter() {
                let pixmap = render(page, 2.0);
                let png_data = pixmap.encode_png().unwrap_or_default();
                let base64_png = STANDARD.encode(&png_data);
                pages.push(format!("data:image/png;base64,{}", base64_png));
            }

            CompileResult {
                success: true,
                pages,
                errors: vec![],
                warnings,
            }
        }
        Err(errors) => {
            let errs: Vec<CompileError> = errors
                .iter()
                .map(|e| CompileError::from(e))
                .collect();

            CompileResult {
                success: false,
                pages: vec![],
                errors: errs,
                warnings,
            }
        }
    }
}

pub fn compile_to_pdf(source_code: &str, base_path: Option<PathBuf>, output_path: &PathBuf) -> PdfExportResult {
    let world = PkmWorld::new(source_code.to_string(), base_path);

    let result = typst::compile::<PagedDocument>(&world);

    match result.output {
        Ok(document) => {
            match typst_pdf::pdf(&document, &typst_pdf::PdfOptions::default()) {
                Ok(pdf_bytes) => {
                    match std::fs::write(output_path, pdf_bytes) {
                        Ok(_) => PdfExportResult {
                            success: true,
                            error: None,
                        },
                        Err(e) => PdfExportResult {
                            success: false,
                            error: Some(format!("Failed to write PDF: {}", e)),
                        },
                    }
                }
                Err(pdf_errors) => {
                    let error_messages: Vec<String> = pdf_errors
                        .iter()
                        .map(|e| e.message.to_string())
                        .collect();

                    PdfExportResult {
                        success: false,
                        error: Some(format!("PDF generation errors: {}", error_messages.join(", "))),
                    }
                }
            }
        }
        Err(errors) => {
            let error_messages: Vec<String> = errors
                .iter()
                .map(|e| e.message.to_string())
                .collect();

            PdfExportResult {
                success: false,
                error: Some(format!("Compilation errors: {}", error_messages.join(", "))),
            }
        }
    }
}
