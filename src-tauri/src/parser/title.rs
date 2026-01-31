use regex::Regex;
use std::path::Path;

pub fn extract_title(content: &str, file_path: &Path) -> String {
    // Try to extract title from first level-1 heading (= Title)
    if let Some(title) = extract_heading_title(content) {
        return title;
    }

    // Try to extract from #set document(title: "...")
    if let Some(title) = extract_document_title(content) {
        return title;
    }

    // Fall back to filename without extension
    file_path
        .file_stem()
        .and_then(|s| s.to_str())
        .map(|s| s.to_string())
        .unwrap_or_else(|| "Untitled".to_string())
}

fn extract_heading_title(content: &str) -> Option<String> {
    // Match Typst level-1 heading: = Title
    // Must be at start of line, can have leading whitespace
    let re = Regex::new(r"(?m)^\s*=\s+(.+)$").unwrap();

    if let Some(cap) = re.captures(content) {
        let title = cap.get(1)?.as_str().trim();
        // Remove any trailing label like <label>
        let title = title.split('<').next()?.trim();
        if !title.is_empty() {
            return Some(title.to_string());
        }
    }

    None
}

fn extract_document_title(content: &str) -> Option<String> {
    // Match #set document(title: "...") or #set document(title: "...", ...)
    let re = Regex::new(r#"#set\s+document\s*\([^)]*title\s*:\s*"([^"]+)"[^)]*\)"#).unwrap();

    if let Some(cap) = re.captures(content) {
        let title = cap.get(1)?.as_str().trim();
        if !title.is_empty() {
            return Some(title.to_string());
        }
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn test_heading_title() {
        let content = r#"
#set text(size: 12pt)

= My Document Title

Some content here.
"#;
        let path = PathBuf::from("notes/test.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "My Document Title");
    }

    #[test]
    fn test_heading_with_label() {
        let content = "= Introduction <intro>";
        let path = PathBuf::from("intro.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "Introduction");
    }

    #[test]
    fn test_document_title() {
        let content = r#"
#set document(title: "Formal Report", author: "John")

Some content.
"#;
        let path = PathBuf::from("report.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "Formal Report");
    }

    #[test]
    fn test_heading_takes_precedence() {
        let content = r#"
#set document(title: "Meta Title")

= Actual Title

Content.
"#;
        let path = PathBuf::from("doc.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "Actual Title");
    }

    #[test]
    fn test_filename_fallback() {
        let content = "Just some content without any title.";
        let path = PathBuf::from("my-notes.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "my-notes");
    }

    #[test]
    fn test_nested_path_fallback() {
        let content = "Content";
        let path = PathBuf::from("/vault/projects/work/meeting-notes.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "meeting-notes");
    }

    #[test]
    fn test_level2_heading_not_title() {
        let content = r#"
== Section Title

Not used as document title.
"#;
        let path = PathBuf::from("section.typ");
        let title = extract_title(content, &path);

        assert_eq!(title, "section");
    }
}
