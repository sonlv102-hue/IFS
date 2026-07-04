// Audit script (READ-ONLY): List databases on the configured SQL Server
// and verify existence of MinERP / MiniERP / MiniERP_DEV.
// Connects using credentials from .env (never printed).
import sql from 'mssql';
import dotenv from 'dotenv';

dotenv.config();

const config = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: 'master',
  options: { encrypt: false, trustServerCertificate: true }
};
if (process.env.DB_USER && process.env.DB_USER.trim() !== '') {
  config.user = process.env.DB_USER;
  config.password = process.env.DB_PASSWORD;
} else {
  config.options.trustedConnection = true;
}

try {
  const pool = await new sql.ConnectionPool(config).connect();
  const dbs = await pool.request().query(`
    SELECT name, database_id, create_date, state_desc,
           CONVERT(DECIMAL(10,1), SUM(CAST(mf.size AS BIGINT)) * 8.0 / 1024) AS size_mb
    FROM sys.databases d
    JOIN sys.master_files mf ON mf.database_id = d.database_id
    WHERE d.database_id > 4
    GROUP BY name, d.database_id, create_date, state_desc
    ORDER BY name;
  `);
  console.log('User databases on server:');
  for (const r of dbs.recordset) {
    console.log(`- ${r.name} | created: ${r.create_date.toISOString().slice(0,10)} | state: ${r.state_desc} | size: ${r.size_mb} MB`);
  }
  await pool.close();
} catch (err) {
  console.error('Connection/query failed:', err.message);
  process.exit(1);
}
