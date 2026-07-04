// Audit script (READ-ONLY): test the app's existing connection config as-is.
import { poolPromise } from '../../src/config/db.js';

try {
  const pool = await poolPromise;
  const r = await pool.request().query('SELECT DB_NAME() AS db, SUSER_SNAME() AS login_name;');
  console.log('Connected OK:', r.recordset[0]);
  await pool.close();
  process.exit(0);
} catch (err) {
  console.error('FAILED:', err.message);
  process.exit(1);
}
