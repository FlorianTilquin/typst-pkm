mod links;
mod tags;
mod title;

pub use links::parse_wiki_links;
pub use tags::{parse_tags, TagMatch};
pub use title::extract_title;

use crate::database::{Document, Link};
use chrono::Utc;
use std::path::Path;
use uuid::Uuid;

pub struct ParsedDocument {
    pub document: Document,
    pub links: Vec<Link>,
    pub tags: Vec<TagMatch>,
}

pub fn parse_document(path: &Path, content: &str, vault_root: &Path) -> ParsedDocument {
    let relative_path = path
        .strip_prefix(vault_root)
        .unwrap_or(path)
        .to_string_lossy()
        .to_string();

    let title = extract_title(content, path);
    let content_hash = compute_hash(content);
    let now = Utc::now().to_rfc3339();

    let doc_id = Uuid::new_v4().to_string();

    let document = Document {
        id: doc_id.clone(),
        path: relative_path,
        title,
        content_hash,
        created_at: now.clone(),
        modified_at: now,
        aliases: vec![],
        tags: vec![],
    };

    let wiki_links = parse_wiki_links(content);
    let links: Vec<Link> = wiki_links
        .into_iter()
        .map(|wl| Link {
            id: 0,
            source_doc_id: doc_id.clone(),
            target_doc_id: None,
            target_text: wl.target,
            display_text: wl.display_text,
            line_number: wl.line_number,
            column_number: wl.column_number,
            context: wl.context,
        })
        .collect();

    let tags = parse_tags(content);

    ParsedDocument {
        document,
        links,
        tags,
    }
}

fn compute_hash(content: &str) -> String {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};

    let mut hasher = DefaultHasher::new();
    content.hash(&mut hasher);
    format!("{:x}", hasher.finish())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn test_parse_document() {
        let content = r#"= My Document

This is a test with [[Another Document]] and #tag1.

Also see [[Third Doc|custom text]] for more info.

#tag2 is here too.
"#;
        let path = PathBuf::from("/vault/notes/test.typ");
        let vault_root = PathBuf::from("/vault");

        let parsed = parse_document(&path, content, &vault_root);

        assert_eq!(parsed.document.title, "My Document");
        assert_eq!(parsed.document.path, "notes/test.typ");
        assert_eq!(parsed.links.len(), 2);
        assert_eq!(parsed.tags.len(), 2);
    }
}
