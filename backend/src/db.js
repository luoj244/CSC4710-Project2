import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  // DATETIME as plain strings: JS Date objects would shift by the server's timezone.
  dateStrings: true,
  // DECIMAL as numbers: mysql2 returns strings by default, which breaks `a + b` and sorting.
  // Safe here because money is DECIMAL(10,2); do the final rounding in SQL, not in JS floats.
  decimalNumbers: true,
  // Local dev only: lets mysql2 fetch the server's RSA key for caching_sha2_password
  // over a non-TLS connection. Keep false (and use SSL) for a remote/deployed DB.
  allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
});

export default pool;
