// Create an admin or reset an admin's password:
//   ADMIN_PASSWORD='new password' node scripts/set-admin.mjs someone@example.com
// Resetting signs that admin out everywhere.
import pg from 'pg';
import { hashPassword } from '../db/password.mjs';

const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
if (!email || password.length < 10) {
  console.error("Usage: ADMIN_PASSWORD='at least 10 characters' node scripts/set-admin.mjs <email>");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  const hash = await hashPassword(password);
  await pool.query(
    `INSERT INTO admin_users (email, name, password_hash) VALUES ($1, 'Admin', $2)
     ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           session_version = admin_users.session_version + 1`,
    [email, hash],
  );
  console.log(`Admin ${email} saved.`);
} finally {
  await pool.end();
}
