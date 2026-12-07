#!/usr/bin/env node
/**
 * Tạo (hoặc đặt lại mật khẩu) tài khoản quản trị.
 *   node scripts/create-admin.mjs <ten_dang_nhap> <mat_khau>
 */
import process from "node:process";
import pg from "pg";
import bcrypt from "bcryptjs";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const [username, password] = process.argv.slice(2);
if (!username || !password || password.length < 6) {
  console.error("Cách dùng: node scripts/create-admin.mjs <ten_dang_nhap> <mat_khau (>= 6 ký tự)>");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const hash = await bcrypt.hash(password, 10);
const r = await client.query(
  `INSERT INTO users (username, password_hash, role, is_active) VALUES ($1, $2, 1, true)
   ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 1, is_active = true RETURNING id`,
  [username, hash],
);
console.log(`Đã tạo/cập nhật quản trị viên "${username}" (id ${r.rows[0].id}).`);
await client.end();
