import pg from 'pg';
import { readFileSync } from 'node:fs';
export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

const [cmd, email] = process.argv.slice(2);
if (cmd === 'init') {
  await pool.query(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
  console.log('Schema ready');
  await pool.end();
} else if (cmd === 'admin') {
  const r = await pool.query("UPDATE users SET role='admin' WHERE email=$1", [email?.toLowerCase()]);
  console.log(r.rowCount ? 'Promoted to admin' : 'No user with that email');
  await pool.end();
}
