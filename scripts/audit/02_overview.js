// Audit script (READ-ONLY): Overview survey of a database (default: MinERP).
// Usage: node scripts/audit/02_overview.js [DbName]
// Outputs: object counts, top tables by rows, empty vs used tables, FK/trigger stats.
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const targetDb = process.argv[2] || 'MinERP';

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: targetDb,
  options: { encrypt: false, trustServerCertificate: true },
  requestTimeout: 120000
};
if (process.env.DB_USER && process.env.DB_USER.trim() !== '') {
  config.user = process.env.DB_USER;
  config.password = process.env.DB_PASSWORD;
} else {
  config.options.trustedConnection = true;
}

try {
  const pool = await new sql.ConnectionPool(config).connect();
  console.log(`=== OVERVIEW SURVEY: ${targetDb} ===\n`);

  const version = await pool.request().query(`SELECT @@VERSION AS v;`);
  console.log('[Server]', version.recordset[0].v.split('\n')[0]);

  const counts = await pool.request().query(`
    SELECT
      (SELECT COUNT(*) FROM sys.tables) AS tables_count,
      (SELECT COUNT(*) FROM sys.views) AS views_count,
      (SELECT COUNT(*) FROM sys.procedures) AS procs_count,
      (SELECT COUNT(*) FROM sys.objects WHERE type IN ('FN','IF','TF')) AS functions_count,
      (SELECT COUNT(*) FROM sys.triggers WHERE parent_class = 1) AS table_triggers,
      (SELECT COUNT(*) FROM sys.foreign_keys) AS foreign_keys,
      (SELECT COUNT(*) FROM sys.indexes WHERE object_id IN (SELECT object_id FROM sys.tables) AND index_id > 0) AS indexes_count,
      (SELECT COUNT(*) FROM sys.key_constraints WHERE type = 'PK') AS primary_keys;
  `);
  console.log('\n[Object counts]');
  console.table(counts.recordset);

  const rows = await pool.request().query(`
    SELECT t.name AS table_name, SUM(p.rows) AS row_count
    FROM sys.tables t
    JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0,1)
    GROUP BY t.name;
  `);
  const all = rows.recordset;
  const used = all.filter(r => Number(r.row_count) > 0);
  const empty = all.filter(r => Number(r.row_count) === 0);
  console.log(`\n[Tables] total: ${all.length}, with data: ${used.length}, empty: ${empty.length}`);

  console.log('\n[Top 30 tables by row count]');
  used.sort((a, b) => Number(b.row_count) - Number(a.row_count));
  for (const r of used.slice(0, 30)) {
    console.log(`  ${String(r.table_name).padEnd(30)} ${r.row_count}`);
  }

  console.log('\n[All tables with data > 0 rows] (name only, alphabetical)');
  console.log(used.map(r => r.table_name).sort().join(', '));

  await pool.close();
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
