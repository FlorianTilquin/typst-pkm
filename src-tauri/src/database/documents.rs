use rusqlite::{params, Result};
use serde::{Deserialize, Serialize};

use super::schema::Database;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Document {
    pub id: String,
    pub path: String,
    pub title: String,
    pub content_hash: String,
    pub created_at: String,
    pub modified_at: String,
    #[serde(default)]
    pub aliases: Vec<String>,
    #[serde(default)]
    pub tags: Vec<String>,
}

pub struct DocumentRepository<'a> {
    db: &'a Database,
}

impl<'a> DocumentRepository<'a> {
    pub fn new(db: &'a Database) -> Self {
        Self { db }
    }

    pub fn insert(&self, doc: &Document) -> Result<()> {
        self.db.connection().execute(
            "INSERT INTO documents (id, path, title, content_hash, created_at, modified_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(path) DO UPDATE SET
                title = excluded.title,
                content_hash = excluded.content_hash,
                modified_at = excluded.modified_at",
            params![
                doc.id,
                doc.path,
                doc.title,
                doc.content_hash,
                doc.created_at,
                doc.modified_at
            ],
        )?;
        Ok(())
    }

    pub fn get_by_id(&self, id: &str) -> Result<Option<Document>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, path, title, content_hash, created_at, modified_at FROM documents WHERE id = ?1",
        )?;

        let mut rows = stmt.query(params![id])?;

        if let Some(row) = rows.next()? {
            let doc = Document {
                id: row.get(0)?,
                path: row.get(1)?,
                title: row.get(2)?,
                content_hash: row.get(3)?,
                created_at: row.get(4)?,
                modified_at: row.get(5)?,
                aliases: self.get_aliases(&row.get::<_, String>(0)?)?,
                tags: self.get_tags(&row.get::<_, String>(0)?)?,
            };
            Ok(Some(doc))
        } else {
            Ok(None)
        }
    }

    pub fn get_by_path(&self, path: &str) -> Result<Option<Document>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, path, title, content_hash, created_at, modified_at FROM documents WHERE path = ?1",
        )?;

        let mut rows = stmt.query(params![path])?;

        if let Some(row) = rows.next()? {
            let id: String = row.get(0)?;
            let doc = Document {
                id: id.clone(),
                path: row.get(1)?,
                title: row.get(2)?,
                content_hash: row.get(3)?,
                created_at: row.get(4)?,
                modified_at: row.get(5)?,
                aliases: self.get_aliases(&id)?,
                tags: self.get_tags(&id)?,
            };
            Ok(Some(doc))
        } else {
            Ok(None)
        }
    }

    pub fn find_by_title_or_alias(&self, name: &str) -> Result<Option<Document>> {
        // First try exact title match
        let mut stmt = self
            .db
            .connection()
            .prepare("SELECT id FROM documents WHERE LOWER(title) = LOWER(?1)")?;

        if let Some(row) = stmt.query(params![name])?.next()? {
            let id: String = row.get(0)?;
            return self.get_by_id(&id);
        }

        // Then try alias match
        let mut stmt = self
            .db
            .connection()
            .prepare("SELECT document_id FROM aliases WHERE LOWER(alias) = LOWER(?1)")?;

        if let Some(row) = stmt.query(params![name])?.next()? {
            let id: String = row.get(0)?;
            return self.get_by_id(&id);
        }

        // Try path-based match (without extension)
        let mut stmt = self.db.connection().prepare(
            "SELECT id FROM documents WHERE LOWER(path) = LOWER(?1) OR LOWER(path) = LOWER(?2)",
        )?;

        let path_with_ext = format!("{}.typ", name);
        if let Some(row) = stmt.query(params![name, path_with_ext])?.next()? {
            let id: String = row.get(0)?;
            return self.get_by_id(&id);
        }

        Ok(None)
    }

    pub fn get_all(&self) -> Result<Vec<Document>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, path, title, content_hash, created_at, modified_at FROM documents ORDER BY title",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok((
                row.get::<_, String>(0)?,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, String>(4)?,
                row.get::<_, String>(5)?,
            ))
        })?;

        let mut docs = Vec::new();
        for row in rows {
            let (id, path, title, content_hash, created_at, modified_at) = row?;
            let aliases = self.get_aliases(&id)?;
            let tags = self.get_tags(&id)?;
            docs.push(Document {
                id,
                path,
                title,
                content_hash,
                created_at,
                modified_at,
                aliases,
                tags,
            });
        }
        Ok(docs)
    }

    #[allow(dead_code)]
    pub fn delete(&self, id: &str) -> Result<()> {
        self.db
            .connection()
            .execute("DELETE FROM documents WHERE id = ?1", params![id])?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn delete_by_path(&self, path: &str) -> Result<()> {
        self.db
            .connection()
            .execute("DELETE FROM documents WHERE path = ?1", params![path])?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn add_alias(&self, doc_id: &str, alias: &str) -> Result<()> {
        self.db.connection().execute(
            "INSERT OR IGNORE INTO aliases (document_id, alias) VALUES (?1, ?2)",
            params![doc_id, alias],
        )?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn remove_alias(&self, doc_id: &str, alias: &str) -> Result<()> {
        self.db.connection().execute(
            "DELETE FROM aliases WHERE document_id = ?1 AND alias = ?2",
            params![doc_id, alias],
        )?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn clear_aliases(&self, doc_id: &str) -> Result<()> {
        self.db.connection().execute(
            "DELETE FROM aliases WHERE document_id = ?1",
            params![doc_id],
        )?;
        Ok(())
    }

    fn get_aliases(&self, doc_id: &str) -> Result<Vec<String>> {
        let mut stmt = self
            .db
            .connection()
            .prepare("SELECT alias FROM aliases WHERE document_id = ?1")?;

        let rows = stmt.query_map(params![doc_id], |row| row.get(0))?;
        rows.collect()
    }

    fn get_tags(&self, doc_id: &str) -> Result<Vec<String>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT t.name FROM tags t
             JOIN document_tags dt ON t.id = dt.tag_id
             WHERE dt.document_id = ?1
             ORDER BY t.name",
        )?;

        let rows = stmt.query_map(params![doc_id], |row| row.get(0))?;
        rows.collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use uuid::Uuid;

    fn create_test_doc() -> Document {
        Document {
            id: Uuid::new_v4().to_string(),
            path: "test/doc.typ".to_string(),
            title: "Test Document".to_string(),
            content_hash: "abc123".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-01-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        }
    }

    #[test]
    fn test_insert_and_get() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        let retrieved = repo.get_by_id(&doc.id).unwrap().unwrap();
        assert_eq!(retrieved.title, doc.title);
        assert_eq!(retrieved.path, doc.path);
    }

    #[test]
    fn test_find_by_title() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        let found = repo
            .find_by_title_or_alias("Test Document")
            .unwrap()
            .unwrap();
        assert_eq!(found.id, doc.id);
    }

    #[test]
    fn test_aliases() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();
        repo.add_alias(&doc.id, "TestDoc").unwrap();
        repo.add_alias(&doc.id, "TD").unwrap();

        let found = repo.find_by_title_or_alias("TestDoc").unwrap().unwrap();
        assert_eq!(found.id, doc.id);

        let retrieved = repo.get_by_id(&doc.id).unwrap().unwrap();
        assert_eq!(retrieved.aliases.len(), 2);
    }

    #[test]
    fn test_get_by_path() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        let found = repo.get_by_path("test/doc.typ").unwrap().unwrap();
        assert_eq!(found.id, doc.id);

        let not_found = repo.get_by_path("nonexistent.typ").unwrap();
        assert!(not_found.is_none());
    }

    #[test]
    fn test_upsert_on_conflict() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        // Insert again with same path but different title
        let updated = Document {
            id: Uuid::new_v4().to_string(),
            path: "test/doc.typ".to_string(),
            title: "Updated Title".to_string(),
            content_hash: "new_hash".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-02-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        };

        repo.insert(&updated).unwrap();

        let all = repo.get_all().unwrap();
        assert_eq!(all.len(), 1);
        assert_eq!(all[0].title, "Updated Title");
        assert_eq!(all[0].content_hash, "new_hash");
    }

    #[test]
    fn test_get_all_sorted() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);

        let doc_c = Document {
            id: Uuid::new_v4().to_string(),
            path: "c.typ".to_string(),
            title: "Charlie".to_string(),
            content_hash: "h1".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-01-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        };
        let doc_a = Document {
            id: Uuid::new_v4().to_string(),
            path: "a.typ".to_string(),
            title: "Alpha".to_string(),
            content_hash: "h2".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-01-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        };
        let doc_b = Document {
            id: Uuid::new_v4().to_string(),
            path: "b.typ".to_string(),
            title: "Bravo".to_string(),
            content_hash: "h3".to_string(),
            created_at: "2025-01-01T00:00:00Z".to_string(),
            modified_at: "2025-01-01T00:00:00Z".to_string(),
            aliases: vec![],
            tags: vec![],
        };

        repo.insert(&doc_c).unwrap();
        repo.insert(&doc_a).unwrap();
        repo.insert(&doc_b).unwrap();

        let all = repo.get_all().unwrap();
        assert_eq!(all.len(), 3);
        assert_eq!(all[0].title, "Alpha");
        assert_eq!(all[1].title, "Bravo");
        assert_eq!(all[2].title, "Charlie");
    }

    #[test]
    fn test_delete() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();
        assert!(repo.get_by_id(&doc.id).unwrap().is_some());

        repo.delete(&doc.id).unwrap();
        assert!(repo.get_by_id(&doc.id).unwrap().is_none());
    }

    #[test]
    fn test_delete_by_path() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();
        repo.delete_by_path("test/doc.typ").unwrap();
        assert!(repo.get_by_path("test/doc.typ").unwrap().is_none());
    }

    #[test]
    fn test_find_by_title_case_insensitive() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        let found = repo.find_by_title_or_alias("test document").unwrap();
        assert!(found.is_some());

        let found = repo.find_by_title_or_alias("TEST DOCUMENT").unwrap();
        assert!(found.is_some());
    }

    #[test]
    fn test_find_by_path_match() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();

        // Should find by path without extension
        let found = repo.find_by_title_or_alias("test/doc").unwrap();
        assert!(found.is_some());
    }

    #[test]
    fn test_remove_alias() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();
        repo.add_alias(&doc.id, "Alias1").unwrap();
        repo.add_alias(&doc.id, "Alias2").unwrap();

        repo.remove_alias(&doc.id, "Alias1").unwrap();

        let retrieved = repo.get_by_id(&doc.id).unwrap().unwrap();
        assert_eq!(retrieved.aliases.len(), 1);
        assert_eq!(retrieved.aliases[0], "Alias2");
    }

    #[test]
    fn test_clear_aliases() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);
        let doc = create_test_doc();

        repo.insert(&doc).unwrap();
        repo.add_alias(&doc.id, "A1").unwrap();
        repo.add_alias(&doc.id, "A2").unwrap();

        repo.clear_aliases(&doc.id).unwrap();

        let retrieved = repo.get_by_id(&doc.id).unwrap().unwrap();
        assert_eq!(retrieved.aliases.len(), 0);
    }

    #[test]
    fn test_nonexistent_document() {
        let db = Database::open_in_memory().unwrap();
        let repo = DocumentRepository::new(&db);

        assert!(repo.get_by_id("nonexistent").unwrap().is_none());
        assert!(repo.find_by_title_or_alias("Nothing").unwrap().is_none());
    }
}
