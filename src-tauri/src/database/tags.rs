use rusqlite::{params, Result};
use serde::{Deserialize, Serialize};

use super::schema::Database;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Tag {
    pub id: i64,
    pub name: String,
    pub count: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TagOccurrence {
    pub document_id: String,
    pub document_path: String,
    pub document_title: String,
    pub line_number: Option<i32>,
}

pub struct TagRepository<'a> {
    db: &'a Database,
}

impl<'a> TagRepository<'a> {
    pub fn new(db: &'a Database) -> Self {
        Self { db }
    }

    pub fn get_or_create(&self, name: &str) -> Result<i64> {
        // Try to get existing tag
        let mut stmt = self
            .db
            .connection()
            .prepare("SELECT id FROM tags WHERE name = ?1")?;

        if let Some(row) = stmt.query(params![name])?.next()? {
            return Ok(row.get(0)?);
        }

        // Create new tag
        self.db
            .connection()
            .execute("INSERT INTO tags (name) VALUES (?1)", params![name])?;
        Ok(self.db.connection().last_insert_rowid())
    }

    pub fn add_tag_to_document(
        &self,
        doc_id: &str,
        tag_name: &str,
        line_number: Option<i32>,
    ) -> Result<()> {
        let tag_id = self.get_or_create(tag_name)?;
        self.db.connection().execute(
            "INSERT OR IGNORE INTO document_tags (document_id, tag_id, line_number) VALUES (?1, ?2, ?3)",
            params![doc_id, tag_id, line_number],
        )?;
        Ok(())
    }

    pub fn remove_tags_from_document(&self, doc_id: &str) -> Result<()> {
        self.db.connection().execute(
            "DELETE FROM document_tags WHERE document_id = ?1",
            params![doc_id],
        )?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn get_all_tags(&self) -> Result<Vec<Tag>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT t.id, t.name, COUNT(dt.document_id) as count
             FROM tags t
             LEFT JOIN document_tags dt ON t.id = dt.tag_id
             GROUP BY t.id, t.name
             ORDER BY t.name",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(Tag {
                id: row.get(0)?,
                name: row.get(1)?,
                count: row.get(2)?,
            })
        })?;

        rows.collect()
    }

    pub fn get_tags_with_counts(&self) -> Result<Vec<Tag>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT t.id, t.name, COUNT(DISTINCT dt.document_id) as count
             FROM tags t
             JOIN document_tags dt ON t.id = dt.tag_id
             GROUP BY t.id, t.name
             HAVING count > 0
             ORDER BY count DESC, t.name",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(Tag {
                id: row.get(0)?,
                name: row.get(1)?,
                count: row.get(2)?,
            })
        })?;

        rows.collect()
    }

    pub fn get_documents_by_tag(&self, tag_name: &str) -> Result<Vec<TagOccurrence>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT d.id, d.path, d.title, dt.line_number
             FROM documents d
             JOIN document_tags dt ON d.id = dt.document_id
             JOIN tags t ON dt.tag_id = t.id
             WHERE t.name = ?1
             ORDER BY d.title",
        )?;

        let rows = stmt.query_map(params![tag_name], |row| {
            Ok(TagOccurrence {
                document_id: row.get(0)?,
                document_path: row.get(1)?,
                document_title: row.get(2)?,
                line_number: row.get(3)?,
            })
        })?;

        rows.collect()
    }

    #[allow(dead_code)]
    pub fn get_tags_for_document(&self, doc_id: &str) -> Result<Vec<String>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT t.name FROM tags t
             JOIN document_tags dt ON t.id = dt.tag_id
             WHERE dt.document_id = ?1
             ORDER BY t.name",
        )?;

        let rows = stmt.query_map(params![doc_id], |row| row.get(0))?;
        rows.collect()
    }

    #[allow(dead_code)]
    pub fn cleanup_unused_tags(&self) -> Result<usize> {
        let count = self.db.connection().execute(
            "DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM document_tags)",
            [],
        )?;
        Ok(count)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::database::{Document, DocumentRepository};
    use uuid::Uuid;

    fn setup_test_db() -> Database {
        Database::open_in_memory().unwrap()
    }

    fn create_doc(path: &str, title: &str) -> Document {
        Document {
            id: Uuid::new_v4().to_string(),
            path: path.to_string(),
            title: title.to_string(),
            content_hash: "hash".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-01-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        }
    }

    #[test]
    fn test_tag_operations() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc = create_doc("doc.typ", "Test Doc");
        doc_repo.insert(&doc).unwrap();

        tag_repo
            .add_tag_to_document(&doc.id, "rust", Some(5))
            .unwrap();
        tag_repo
            .add_tag_to_document(&doc.id, "programming", Some(10))
            .unwrap();

        let tags = tag_repo.get_tags_for_document(&doc.id).unwrap();
        assert_eq!(tags.len(), 2);
        assert!(tags.contains(&"rust".to_string()));
        assert!(tags.contains(&"programming".to_string()));
    }

    #[test]
    fn test_tag_counts() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Doc 1");
        let doc2 = create_doc("doc2.typ", "Doc 2");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        tag_repo
            .add_tag_to_document(&doc1.id, "shared", None)
            .unwrap();
        tag_repo
            .add_tag_to_document(&doc2.id, "shared", None)
            .unwrap();
        tag_repo
            .add_tag_to_document(&doc1.id, "unique", None)
            .unwrap();

        let tags = tag_repo.get_tags_with_counts().unwrap();
        let shared_tag = tags.iter().find(|t| t.name == "shared").unwrap();
        assert_eq!(shared_tag.count, 2);
    }

    #[test]
    fn test_documents_by_tag() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Alpha Doc");
        let doc2 = create_doc("doc2.typ", "Beta Doc");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        tag_repo
            .add_tag_to_document(&doc1.id, "test", Some(1))
            .unwrap();
        tag_repo
            .add_tag_to_document(&doc2.id, "test", Some(5))
            .unwrap();

        let occurrences = tag_repo.get_documents_by_tag("test").unwrap();
        assert_eq!(occurrences.len(), 2);
        assert_eq!(occurrences[0].document_title, "Alpha Doc");
        assert_eq!(occurrences[1].document_title, "Beta Doc");
    }

    #[test]
    fn test_get_or_create_idempotent() {
        let db = setup_test_db();
        let tag_repo = TagRepository::new(&db);

        let id1 = tag_repo.get_or_create("rust").unwrap();
        let id2 = tag_repo.get_or_create("rust").unwrap();
        assert_eq!(id1, id2);
    }

    #[test]
    fn test_remove_tags_from_document() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc = create_doc("doc.typ", "Doc");
        doc_repo.insert(&doc).unwrap();

        tag_repo.add_tag_to_document(&doc.id, "a", Some(1)).unwrap();
        tag_repo.add_tag_to_document(&doc.id, "b", Some(2)).unwrap();

        assert_eq!(tag_repo.get_tags_for_document(&doc.id).unwrap().len(), 2);

        tag_repo.remove_tags_from_document(&doc.id).unwrap();
        assert_eq!(tag_repo.get_tags_for_document(&doc.id).unwrap().len(), 0);
    }

    #[test]
    fn test_cleanup_unused_tags() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc = create_doc("doc.typ", "Doc");
        doc_repo.insert(&doc).unwrap();

        tag_repo
            .add_tag_to_document(&doc.id, "used", Some(1))
            .unwrap();
        tag_repo
            .add_tag_to_document(&doc.id, "orphan", Some(2))
            .unwrap();

        // Remove tags from document — tags still exist in tags table
        tag_repo.remove_tags_from_document(&doc.id).unwrap();

        // Re-add only "used"
        tag_repo
            .add_tag_to_document(&doc.id, "used", Some(1))
            .unwrap();

        let cleaned = tag_repo.cleanup_unused_tags().unwrap();
        assert_eq!(cleaned, 1); // "orphan" was cleaned up

        let all = tag_repo.get_all_tags().unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].name, "used");
    }

    #[test]
    fn test_tags_with_counts_sorted() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let tag_repo = TagRepository::new(&db);

        let doc1 = create_doc("d1.typ", "D1");
        let doc2 = create_doc("d2.typ", "D2");
        let doc3 = create_doc("d3.typ", "D3");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();
        doc_repo.insert(&doc3).unwrap();

        // "popular" used by 3 docs, "medium" by 2, "rare" by 1
        for doc in [&doc1, &doc2, &doc3] {
            tag_repo
                .add_tag_to_document(&doc.id, "popular", None)
                .unwrap();
        }
        for doc in [&doc1, &doc2] {
            tag_repo
                .add_tag_to_document(&doc.id, "medium", None)
                .unwrap();
        }
        tag_repo
            .add_tag_to_document(&doc1.id, "rare", None)
            .unwrap();

        let tags = tag_repo.get_tags_with_counts().unwrap();
        assert_eq!(tags.len(), 3);
        assert_eq!(tags[0].name, "popular");
        assert_eq!(tags[0].count, 3);
        assert_eq!(tags[1].name, "medium");
        assert_eq!(tags[1].count, 2);
        assert_eq!(tags[2].name, "rare");
        assert_eq!(tags[2].count, 1);
    }
}
