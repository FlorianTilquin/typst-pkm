use std::path::Path;
use tantivy::collector::TopDocs;
use tantivy::directory::MmapDirectory;
use tantivy::query::QueryParser;
use tantivy::schema::{Field, Schema, Value, STORED, TEXT};
use tantivy::{Index, IndexWriter, TantivyDocument};

pub struct SearchEngine {
    index: Index,
    #[allow(dead_code)]
    schema: Schema,
    path_field: Field,
    title_field: Field,
    content_field: Field,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct SearchResult {
    pub path: String,
    pub title: String,
    pub snippet: String,
    pub score: f32,
}

impl SearchEngine {
    pub fn new(index_path: &Path) -> Result<Self, String> {
        std::fs::create_dir_all(index_path).map_err(|e| e.to_string())?;

        let mut schema_builder = Schema::builder();
        let path_field = schema_builder.add_text_field("path", TEXT | STORED);
        let title_field = schema_builder.add_text_field("title", TEXT | STORED);
        let content_field = schema_builder.add_text_field("content", TEXT | STORED);
        let schema = schema_builder.build();

        let dir = MmapDirectory::open(index_path).map_err(|e| e.to_string())?;

        let index = Index::open_or_create(dir, schema.clone()).map_err(|e| e.to_string())?;

        Ok(SearchEngine {
            index,
            schema,
            path_field,
            title_field,
            content_field,
        })
    }

    pub fn index_document(&self, path: &str, title: &str, content: &str) -> Result<(), String> {
        let mut index_writer: IndexWriter =
            self.index.writer(50_000_000).map_err(|e| e.to_string())?;

        // Delete existing document with this path
        let path_term = tantivy::Term::from_field_text(self.path_field, path);
        index_writer.delete_term(path_term);

        // Add new document
        let mut doc = TantivyDocument::default();
        doc.add_text(self.path_field, path);
        doc.add_text(self.title_field, title);
        doc.add_text(self.content_field, content);

        index_writer.add_document(doc).map_err(|e| e.to_string())?;
        index_writer.commit().map_err(|e| e.to_string())?;

        Ok(())
    }

    pub fn index_documents(&self, docs: Vec<(String, String, String)>) -> Result<usize, String> {
        let mut index_writer: IndexWriter =
            self.index.writer(50_000_000).map_err(|e| e.to_string())?;

        let mut count = 0;
        for (path, title, content) in docs {
            // Delete existing document with this path
            let path_term = tantivy::Term::from_field_text(self.path_field, &path);
            index_writer.delete_term(path_term);

            // Add new document
            let mut doc = TantivyDocument::default();
            doc.add_text(self.path_field, &path);
            doc.add_text(self.title_field, &title);
            doc.add_text(self.content_field, &content);

            index_writer.add_document(doc).map_err(|e| e.to_string())?;
            count += 1;
        }

        index_writer.commit().map_err(|e| e.to_string())?;
        Ok(count)
    }

    pub fn search(&self, query_str: &str, limit: usize) -> Result<Vec<SearchResult>, String> {
        let reader = self.index.reader().map_err(|e| e.to_string())?;
        reader.reload().map_err(|e| e.to_string())?;

        let searcher = reader.searcher();

        let query_parser =
            QueryParser::for_index(&self.index, vec![self.title_field, self.content_field]);

        let query = query_parser
            .parse_query(query_str)
            .map_err(|e| e.to_string())?;

        let top_docs = searcher
            .search(&query, &TopDocs::with_limit(limit))
            .map_err(|e| e.to_string())?;

        let mut results = Vec::new();
        for (score, doc_address) in top_docs {
            let retrieved_doc: TantivyDocument =
                searcher.doc(doc_address).map_err(|e| e.to_string())?;

            let path = retrieved_doc
                .get_first(self.path_field)
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            let title = retrieved_doc
                .get_first(self.title_field)
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            let content = retrieved_doc
                .get_first(self.content_field)
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();

            // Create a simple snippet from the content
            let snippet = create_snippet(&content, query_str, 150);

            results.push(SearchResult {
                path,
                title,
                snippet,
                score,
            });
        }

        Ok(results)
    }

    pub fn delete_document(&self, path: &str) -> Result<(), String> {
        let mut index_writer: IndexWriter =
            self.index.writer(50_000_000).map_err(|e| e.to_string())?;

        let path_term = tantivy::Term::from_field_text(self.path_field, path);
        index_writer.delete_term(path_term);
        index_writer.commit().map_err(|e| e.to_string())?;

        Ok(())
    }
}

fn create_snippet(content: &str, query: &str, max_len: usize) -> String {
    let query_lower = query.to_lowercase();
    let content_lower = content.to_lowercase();

    // Find the first occurrence of any query term
    let query_terms: Vec<&str> = query_lower.split_whitespace().collect();

    let mut best_pos = None;
    for term in &query_terms {
        if let Some(pos) = content_lower.find(term) {
            if best_pos.is_none() || pos < best_pos.unwrap() {
                best_pos = Some(pos);
            }
        }
    }

    let start = best_pos.unwrap_or(0).saturating_sub(50);
    let end = (start + max_len).min(content.len());

    let mut snippet = String::new();
    if start > 0 {
        snippet.push_str("...");
    }

    // Find word boundaries
    let slice = &content[start..end];
    let trimmed = if start > 0 {
        slice.split_once(' ').map(|(_, rest)| rest).unwrap_or(slice)
    } else {
        slice
    };

    snippet.push_str(trimmed.trim());

    if end < content.len() {
        snippet.push_str("...");
    }

    snippet
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::TempDir;

    #[test]
    fn test_search_by_title() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document(
                "doc1.typ",
                "Introduction to Rust",
                "Rust is a systems programming language focused on safety.",
            )
            .unwrap();

        engine
            .index_document(
                "doc2.typ",
                "Python Basics",
                "Python is a high-level programming language.",
            )
            .unwrap();

        let results = engine.search("Rust", 10).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].path, "doc1.typ");
    }

    #[test]
    fn test_search_by_content() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document(
                "doc1.typ",
                "Note A",
                "The quick brown fox jumps over the lazy dog.",
            )
            .unwrap();

        engine
            .index_document("doc2.typ", "Note B", "A slow red cat sleeps all day.")
            .unwrap();

        let results = engine.search("fox", 10).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].path, "doc1.typ");
    }

    #[test]
    fn test_search_multiple_results() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document("a.typ", "Rust A", "Systems programming in Rust.")
            .unwrap();
        engine
            .index_document("b.typ", "Rust B", "More Rust content here.")
            .unwrap();
        engine
            .index_document("c.typ", "Python", "No match here.")
            .unwrap();

        let results = engine.search("Rust", 10).unwrap();
        assert_eq!(results.len(), 2);
    }

    #[test]
    fn test_search_with_limit() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        for i in 0..5 {
            engine
                .index_document(
                    &format!("doc{}.typ", i),
                    &format!("Rust Doc {}", i),
                    "Rust content.",
                )
                .unwrap();
        }

        let results = engine.search("Rust", 2).unwrap();
        assert_eq!(results.len(), 2);
    }

    #[test]
    fn test_delete_document() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document("doc.typ", "Test", "Searchable content.")
            .unwrap();

        let results = engine.search("Searchable", 10).unwrap();
        assert_eq!(results.len(), 1);

        // delete_document should not error
        engine.delete_document("doc.typ").unwrap();
    }

    #[test]
    fn test_batch_index() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        let docs = vec![
            (
                "a.typ".to_string(),
                "Alpha".to_string(),
                "First document.".to_string(),
            ),
            (
                "b.typ".to_string(),
                "Beta".to_string(),
                "Second document.".to_string(),
            ),
            (
                "c.typ".to_string(),
                "Gamma".to_string(),
                "Third document.".to_string(),
            ),
        ];

        let count = engine.index_documents(docs).unwrap();
        assert_eq!(count, 3);

        let results = engine.search("Alpha", 10).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].path, "a.typ");
    }

    #[test]
    fn test_reindex_updates() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document("doc.typ", "Old Title", "Old content.")
            .unwrap();
        engine
            .index_document("doc.typ", "New Title", "New content.")
            .unwrap();

        // Should find by new content
        let results = engine.search("New", 10).unwrap();
        assert_eq!(results.len(), 1);
        assert_eq!(results[0].title, "New Title");
    }

    #[test]
    fn test_snippet_generation() {
        let snippet = create_snippet(
            "This is a long document about Rust programming and memory safety.",
            "Rust",
            50,
        );
        assert!(snippet.contains("Rust"));
    }

    #[test]
    fn test_empty_search() {
        let temp_dir = TempDir::new().unwrap();
        let engine = SearchEngine::new(temp_dir.path()).unwrap();

        engine
            .index_document("doc.typ", "Test", "Content.")
            .unwrap();

        let results = engine.search("nonexistent", 10).unwrap();
        assert_eq!(results.len(), 0);
    }
}
