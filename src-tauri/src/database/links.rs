use rusqlite::{params, Result};
use serde::{Deserialize, Serialize};

use super::schema::Database;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Link {
    pub id: i64,
    pub source_doc_id: String,
    pub target_doc_id: Option<String>,
    pub target_text: String,
    pub display_text: Option<String>,
    pub line_number: i32,
    pub column_number: i32,
    pub context: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct BacklinkInfo {
    pub source_doc_id: String,
    pub source_path: String,
    pub source_title: String,
    pub line_number: i32,
    pub context: Option<String>,
}

pub struct LinkRepository<'a> {
    db: &'a Database,
}

impl<'a> LinkRepository<'a> {
    pub fn new(db: &'a Database) -> Self {
        Self { db }
    }

    pub fn insert(&self, link: &Link) -> Result<i64> {
        self.db.connection().execute(
            "INSERT INTO links (source_doc_id, target_doc_id, target_text, display_text, line_number, column_number, context)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                link.source_doc_id,
                link.target_doc_id,
                link.target_text,
                link.display_text,
                link.line_number,
                link.column_number,
                link.context
            ],
        )?;
        Ok(self.db.connection().last_insert_rowid())
    }

    #[allow(dead_code)]
    pub fn get_outgoing_links(&self, doc_id: &str) -> Result<Vec<Link>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, source_doc_id, target_doc_id, target_text, display_text, line_number, column_number, context
             FROM links WHERE source_doc_id = ?1 ORDER BY line_number",
        )?;

        let rows = stmt.query_map(params![doc_id], |row| {
            Ok(Link {
                id: row.get(0)?,
                source_doc_id: row.get(1)?,
                target_doc_id: row.get(2)?,
                target_text: row.get(3)?,
                display_text: row.get(4)?,
                line_number: row.get(5)?,
                column_number: row.get(6)?,
                context: row.get(7)?,
            })
        })?;

        rows.collect()
    }

    pub fn get_backlinks(&self, doc_id: &str) -> Result<Vec<BacklinkInfo>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT l.source_doc_id, d.path, d.title, l.line_number, l.context
             FROM links l
             JOIN documents d ON l.source_doc_id = d.id
             WHERE l.target_doc_id = ?1
             ORDER BY d.title, l.line_number",
        )?;

        let rows = stmt.query_map(params![doc_id], |row| {
            Ok(BacklinkInfo {
                source_doc_id: row.get(0)?,
                source_path: row.get(1)?,
                source_title: row.get(2)?,
                line_number: row.get(3)?,
                context: row.get(4)?,
            })
        })?;

        rows.collect()
    }

    #[allow(dead_code)]
    pub fn get_unresolved_links(&self, doc_id: &str) -> Result<Vec<Link>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, source_doc_id, target_doc_id, target_text, display_text, line_number, column_number, context
             FROM links WHERE source_doc_id = ?1 AND target_doc_id IS NULL ORDER BY line_number",
        )?;

        let rows = stmt.query_map(params![doc_id], |row| {
            Ok(Link {
                id: row.get(0)?,
                source_doc_id: row.get(1)?,
                target_doc_id: row.get(2)?,
                target_text: row.get(3)?,
                display_text: row.get(4)?,
                line_number: row.get(5)?,
                column_number: row.get(6)?,
                context: row.get(7)?,
            })
        })?;

        rows.collect()
    }

    pub fn get_all_unresolved_links(&self) -> Result<Vec<Link>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT id, source_doc_id, target_doc_id, target_text, display_text, line_number, column_number, context
             FROM links WHERE target_doc_id IS NULL ORDER BY target_text",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(Link {
                id: row.get(0)?,
                source_doc_id: row.get(1)?,
                target_doc_id: row.get(2)?,
                target_text: row.get(3)?,
                display_text: row.get(4)?,
                line_number: row.get(5)?,
                column_number: row.get(6)?,
                context: row.get(7)?,
            })
        })?;

        rows.collect()
    }

    pub fn delete_for_document(&self, doc_id: &str) -> Result<()> {
        self.db.connection().execute(
            "DELETE FROM links WHERE source_doc_id = ?1",
            params![doc_id],
        )?;
        Ok(())
    }

    pub fn resolve_link(&self, link_id: i64, target_doc_id: &str) -> Result<()> {
        self.db.connection().execute(
            "UPDATE links SET target_doc_id = ?1 WHERE id = ?2",
            params![target_doc_id, link_id],
        )?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn resolve_links_by_text(&self, target_text: &str, target_doc_id: &str) -> Result<usize> {
        let count = self.db.connection().execute(
            "UPDATE links SET target_doc_id = ?1 WHERE target_text = ?2 AND target_doc_id IS NULL",
            params![target_doc_id, target_text],
        )?;
        Ok(count)
    }

    pub fn get_graph_data(&self) -> Result<Vec<(String, String)>> {
        let mut stmt = self.db.connection().prepare(
            "SELECT DISTINCT source_doc_id, target_doc_id FROM links WHERE target_doc_id IS NOT NULL",
        )?;

        let rows = stmt.query_map([], |row| {
            Ok((row.get::<_, String>(0)?, row.get::<_, String>(1)?))
        })?;

        rows.collect()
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
    fn test_link_operations() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Document 1");
        let doc2 = create_doc("doc2.typ", "Document 2");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        let link = Link {
            id: 0,
            source_doc_id: doc1.id.clone(),
            target_doc_id: Some(doc2.id.clone()),
            target_text: "Document 2".to_string(),
            display_text: None,
            line_number: 5,
            column_number: 10,
            context: Some("See [[Document 2]] for details".to_string()),
        };

        link_repo.insert(&link).unwrap();

        let outgoing = link_repo.get_outgoing_links(&doc1.id).unwrap();
        assert_eq!(outgoing.len(), 1);
        assert_eq!(outgoing[0].target_text, "Document 2");

        let backlinks = link_repo.get_backlinks(&doc2.id).unwrap();
        assert_eq!(backlinks.len(), 1);
        assert_eq!(backlinks[0].source_title, "Document 1");
    }

    #[test]
    fn test_unresolved_links() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Document 1");
        doc_repo.insert(&doc1).unwrap();

        let link = Link {
            id: 0,
            source_doc_id: doc1.id.clone(),
            target_doc_id: None,
            target_text: "Non-existent Doc".to_string(),
            display_text: None,
            line_number: 3,
            column_number: 5,
            context: None,
        };

        link_repo.insert(&link).unwrap();

        let unresolved = link_repo.get_all_unresolved_links().unwrap();
        assert_eq!(unresolved.len(), 1);
        assert_eq!(unresolved[0].target_text, "Non-existent Doc");
    }

    #[test]
    fn test_resolve_link_by_id() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Document 1");
        let doc2 = create_doc("doc2.typ", "Document 2");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        let link = Link {
            id: 0,
            source_doc_id: doc1.id.clone(),
            target_doc_id: None,
            target_text: "Document 2".to_string(),
            display_text: None,
            line_number: 1,
            column_number: 0,
            context: None,
        };

        let link_id = link_repo.insert(&link).unwrap();

        // Unresolved initially
        assert_eq!(link_repo.get_all_unresolved_links().unwrap().len(), 1);

        // Resolve it
        link_repo.resolve_link(link_id, &doc2.id).unwrap();

        // No more unresolved
        assert_eq!(link_repo.get_all_unresolved_links().unwrap().len(), 0);

        // Shows up in backlinks
        let backlinks = link_repo.get_backlinks(&doc2.id).unwrap();
        assert_eq!(backlinks.len(), 1);
    }

    #[test]
    fn test_resolve_links_by_text() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Doc 1");
        let doc2 = create_doc("doc2.typ", "Doc 2");
        let target = create_doc("target.typ", "Target");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();
        doc_repo.insert(&target).unwrap();

        // Two different docs link to the same target text
        for (doc_id, line) in [(&doc1.id, 1), (&doc2.id, 3)] {
            link_repo
                .insert(&Link {
                    id: 0,
                    source_doc_id: doc_id.clone(),
                    target_doc_id: None,
                    target_text: "Target".to_string(),
                    display_text: None,
                    line_number: line,
                    column_number: 0,
                    context: None,
                })
                .unwrap();
        }

        let resolved = link_repo
            .resolve_links_by_text("Target", &target.id)
            .unwrap();
        assert_eq!(resolved, 2);
        assert_eq!(link_repo.get_all_unresolved_links().unwrap().len(), 0);
    }

    #[test]
    fn test_delete_for_document() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Document 1");
        let doc2 = create_doc("doc2.typ", "Document 2");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        link_repo
            .insert(&Link {
                id: 0,
                source_doc_id: doc1.id.clone(),
                target_doc_id: Some(doc2.id.clone()),
                target_text: "Document 2".to_string(),
                display_text: None,
                line_number: 1,
                column_number: 0,
                context: None,
            })
            .unwrap();

        link_repo
            .insert(&Link {
                id: 0,
                source_doc_id: doc1.id.clone(),
                target_doc_id: None,
                target_text: "Other".to_string(),
                display_text: None,
                line_number: 2,
                column_number: 0,
                context: None,
            })
            .unwrap();

        assert_eq!(link_repo.get_outgoing_links(&doc1.id).unwrap().len(), 2);

        link_repo.delete_for_document(&doc1.id).unwrap();
        assert_eq!(link_repo.get_outgoing_links(&doc1.id).unwrap().len(), 0);
    }

    #[test]
    fn test_graph_data() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Doc 1");
        let doc2 = create_doc("doc2.typ", "Doc 2");
        let doc3 = create_doc("doc3.typ", "Doc 3");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();
        doc_repo.insert(&doc3).unwrap();

        // doc1 -> doc2, doc1 -> doc3, doc2 -> doc3
        for (src, tgt) in [(&doc1, &doc2), (&doc1, &doc3), (&doc2, &doc3)] {
            link_repo
                .insert(&Link {
                    id: 0,
                    source_doc_id: src.id.clone(),
                    target_doc_id: Some(tgt.id.clone()),
                    target_text: tgt.title.clone(),
                    display_text: None,
                    line_number: 1,
                    column_number: 0,
                    context: None,
                })
                .unwrap();
        }

        let graph = link_repo.get_graph_data().unwrap();
        assert_eq!(graph.len(), 3);
    }

    #[test]
    fn test_unresolved_links_for_specific_doc() {
        let db = setup_test_db();
        let doc_repo = DocumentRepository::new(&db);
        let link_repo = LinkRepository::new(&db);

        let doc1 = create_doc("doc1.typ", "Doc 1");
        let doc2 = create_doc("doc2.typ", "Doc 2");
        doc_repo.insert(&doc1).unwrap();
        doc_repo.insert(&doc2).unwrap();

        // doc1 has one unresolved link
        link_repo
            .insert(&Link {
                id: 0,
                source_doc_id: doc1.id.clone(),
                target_doc_id: None,
                target_text: "Missing".to_string(),
                display_text: None,
                line_number: 1,
                column_number: 0,
                context: None,
            })
            .unwrap();

        // doc2 has one resolved link
        link_repo
            .insert(&Link {
                id: 0,
                source_doc_id: doc2.id.clone(),
                target_doc_id: Some(doc1.id.clone()),
                target_text: "Doc 1".to_string(),
                display_text: None,
                line_number: 1,
                column_number: 0,
                context: None,
            })
            .unwrap();

        let doc1_unresolved = link_repo.get_unresolved_links(&doc1.id).unwrap();
        assert_eq!(doc1_unresolved.len(), 1);

        let doc2_unresolved = link_repo.get_unresolved_links(&doc2.id).unwrap();
        assert_eq!(doc2_unresolved.len(), 0);
    }
}
