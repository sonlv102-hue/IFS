import sql from 'mssql';
import dotenv from 'dotenv';

// local.env (gitignored) takes precedence over .env (later files in the list override earlier ones)
dotenv.config({ path: ['.env', 'local.env'], override: true });

const dbConfig = {
  server: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  database: process.env.DB_DATABASE || 'MinERP_DEV', // KHÔNG dùng "MiniERP_DEV" — bản cũ trùng tên, xem CLAUDE.md §2
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

// If DB_USER is provided, use SQL Server Authentication, otherwise use Windows Integrated Security
if (process.env.DB_USER && process.env.DB_USER.trim() !== '') {
  dbConfig.user = process.env.DB_USER;
  dbConfig.password = process.env.DB_PASSWORD;
} else {
  dbConfig.options.trustedConnection = true;
}

console.log('Database Config:', {
  server: dbConfig.server,
  port: dbConfig.port,
  database: dbConfig.database,
  user: dbConfig.user,
  hasPassword: !!dbConfig.password,
  trustedConnection: dbConfig.options.trustedConnection
});

const poolPromise = new sql.ConnectionPool(dbConfig)
  .connect()
  .then(pool => {
    console.log(`Connected to SQL Server: ${dbConfig.server}, Database: ${dbConfig.database}`);
    return pool;
  })
  .catch(err => {
    console.error('Database Connection Failed! Bad Config: ', err);
    throw err;
  });

export { sql, poolPromise };
export default poolPromise;
