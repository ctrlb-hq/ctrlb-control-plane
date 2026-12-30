package database

import (
	"database/sql"
	"fmt"
	"strings"
)

// migrateFluentBitRoles widens the component_role CHECK of databases created
// before Fluent Bit support. SQLite can only change a CHECK by rebuilding the table.
func migrateFluentBitRoles(db *sql.DB) error {
	var schema string
	if err := db.QueryRow("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'pipeline_components'").Scan(&schema); err != nil {
		return err
	}
	if strings.Contains(schema, "'input'") {
		return nil
	}

	// Edges reference this table with ON DELETE CASCADE, so dropping it must not fire foreign keys.
	if _, err := db.Exec("PRAGMA foreign_keys = OFF"); err != nil {
		return err
	}
	defer db.Exec("PRAGMA foreign_keys = ON")

	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	newSchema := strings.Replace(schema, "'exporter'", "'exporter','input','filter','output'", 1)
	newSchema = strings.Replace(newSchema, "pipeline_components", "pipeline_components_new", 1)
	for _, query := range []string{
		newSchema,
		"INSERT INTO pipeline_components_new SELECT * FROM pipeline_components",
		"DROP TABLE pipeline_components",
		"ALTER TABLE pipeline_components_new RENAME TO pipeline_components",
	} {
		if _, err := tx.Exec(query); err != nil {
			return fmt.Errorf("add Fluent Bit component roles: %w", err)
		}
	}
	return tx.Commit()
}
