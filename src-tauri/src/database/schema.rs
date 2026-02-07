use rusqlite::{Connection, Result};
use std::path::Path;

/// Bump this when parser/indexing logic changes to force a full re-index.
const INDEX_SCHEMA_VERSION: i32 = 2;

pub struct Database {
    conn: Connection,
}

impl Database {
    pub fn open(path: &Path) -> Result<Self> {
        let conn = Connection::open(path)?;

        // Check schema version; wipe DB if outdated
        let current_version: i32 = conn
            .pragma_query_value(None, "user_version", |row| row.get(0))
            .unwrap_or(0);

        if current_version != INDEX_SCHEMA_VERSION {
            // Drop all tables and recreate
            conn.execute_batch(
                "DROP TABLE IF EXISTS document_tags;
                 DROP TABLE IF EXISTS tags;
                 DROP TABLE IF EXISTS links;
                 DROP TABLE IF EXISTS aliases;
                 DROP TABLE IF EXISTS documents;",
            )?;
            conn.pragma_update(None, "user_version", INDEX_SCHEMA_VERSION)?;
        }

        let db = Database { conn };
        db.init_schema()?;
        Ok(db)
    }

    pub fn open_in_memory() -> Result<Self> {
        let conn = Connection::open_in_memory()?;
        let db = Database { conn };
        db.init_schema()?;
        Ok(db)
    }

    pub fn connection(&self) -> &Connection {
        &self.conn
    }

    fn init_schema(&self) -> Result<()> {
        self.conn.execute_batch(
            r#"
            -- Documents table: metadata for each .typ file
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                path TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                content_hash TEXT NOT NULL,
                created_at TEXT NOT NULL,
                modified_at TEXT NOT NULL
            );

            -- Aliases table: alternative names for documents
            CREATE TABLE IF NOT EXISTS aliases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                document_id TEXT NOT NULL,
                alias TEXT NOT NULL,
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
                UNIQUE(document_id, alias)
            );

            -- Links table: wiki-style links between documents
            CREATE TABLE IF NOT EXISTS links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                source_doc_id TEXT NOT NULL,
                target_doc_id TEXT,
                target_text TEXT NOT NULL,
                display_text TEXT,
                line_number INTEGER NOT NULL,
                column_number INTEGER NOT NULL,
                context TEXT,
                FOREIGN KEY (source_doc_id) REFERENCES documents(id) ON DELETE CASCADE,
                FOREIGN KEY (target_doc_id) REFERENCES documents(id) ON DELETE SET NULL
            );

            -- Tags table: unique tags across the vault
            CREATE TABLE IF NOT EXISTS tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE
            );

            -- Document-tag relationship (many-to-many)
            CREATE TABLE IF NOT EXISTS document_tags (
                document_id TEXT NOT NULL,
                tag_id INTEGER NOT NULL,
                line_number INTEGER,
                PRIMARY KEY (document_id, tag_id, line_number),
                FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
                FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE
            );

            -- Indexes for efficient queries
            CREATE INDEX IF NOT EXISTS idx_documents_path ON documents(path);
            CREATE INDEX IF NOT EXISTS idx_documents_title ON documents(title);
            CREATE INDEX IF NOT EXISTS idx_aliases_alias ON aliases(alias);
            CREATE INDEX IF NOT EXISTS idx_links_source ON links(source_doc_id);
            CREATE INDEX IF NOT EXISTS idx_links_target ON links(target_doc_id);
            CREATE INDEX IF NOT EXISTS idx_links_target_text ON links(target_text);
            CREATE INDEX IF NOT EXISTS idx_tags_name ON tags(name);
            CREATE INDEX IF NOT EXISTS idx_document_tags_doc ON document_tags(document_id);
            CREATE INDEX IF NOT EXISTS idx_document_tags_tag ON document_tags(tag_id);
            "#,
        )?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_create_database() {
        let db = Database::open_in_memory().unwrap();
        assert!(db.connection().is_autocommit());
    }
}
