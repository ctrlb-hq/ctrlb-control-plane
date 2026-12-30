package database

import (
	"path/filepath"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestFluentBitRolesMigrationKeepsExistingGraph(t *testing.T) {
	path := filepath.Join(t.TempDir(), "backend.db")
	db, err := DBInit(path)
	require.NoError(t, err)
	for _, query := range []string{
		"DROP TABLE pipeline_components",
		`CREATE TABLE pipeline_components (
			component_id INTEGER PRIMARY KEY AUTOINCREMENT,
			pipeline_id INTEGER NOT NULL,
			component_role TEXT CHECK (component_role IN ('receiver','processor','exporter')) NOT NULL,
			component_name TEXT NOT NULL, name TEXT, config TEXT, supported_signals TEXT NOT NULL,
			created_at INTEGER DEFAULT (strftime('%s', 'now')),
			FOREIGN KEY (pipeline_id) REFERENCES pipelines(pipeline_id) ON DELETE CASCADE)`,
		"INSERT INTO pipelines (pipeline_id, name, created_by) VALUES (1, 'p', 'u')",
		"INSERT INTO pipeline_components (component_id, pipeline_id, component_role, component_name, supported_signals) VALUES (1, 1, 'receiver', 'otlp_receiver', 'logs'), (2, 1, 'exporter', 'debug_exporter', 'logs')",
		"INSERT INTO pipeline_component_edges (pipeline_id, parent_component_id, child_component_id) VALUES (1, 1, 2)",
	} {
		_, err = db.Exec(query)
		require.NoError(t, err)
	}
	require.NoError(t, db.Close())

	db, err = DBInit(path)
	require.NoError(t, err)
	defer db.Close()
	_, err = db.Exec("INSERT INTO pipeline_components (pipeline_id, component_role, component_name, supported_signals) VALUES (1, 'input', 'tail_input', 'logs')")
	require.NoError(t, err)

	var components, edges, foreignKeys int
	require.NoError(t, db.QueryRow("SELECT COUNT(*) FROM pipeline_components").Scan(&components))
	require.NoError(t, db.QueryRow("SELECT COUNT(*) FROM pipeline_component_edges").Scan(&edges))
	require.NoError(t, db.QueryRow("PRAGMA foreign_keys").Scan(&foreignKeys))
	require.Equal(t, []int{3, 1, 1}, []int{components, edges, foreignKeys})
}
