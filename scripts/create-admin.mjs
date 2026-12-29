#!/usr/bin/env node
/**
 * Tạo (hoặc đặt lại mật khẩu) tài khoản quản trị.
 *   node scripts/create-admin.mjs <ten_dang_nhap> <mat_khau> [ma_truong]   quản trị viên của một trường (mặc định: trường đầu tiên)
 *   node scripts/create-admin.mjs --he-thong <ten_dang_nhap> <mat_khau>    quản trị hệ thống (thêm, khóa trường)
 */
import process from "node:process";
import pg from "pg";
import bcrypt from "bcryptjs";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const args = process.argv.slice(2);
const system = args[0] === "--he-thong";
if (system) args.shift();
const [username, password, slug] = args;
const min = system ? 10 : 6;
if (!username || !password || password.length < min) {
  console.error(system
    ? "Cách dùng: node scripts/create-admin.mjs --he-thong <ten_dang_nhap> <mat_khau (>= 10 ký tự)>"
    : "Cách dùng: node scripts/create-admin.mjs <ten_dang_nhap> <mat_khau (>= 6 ký tự)> [ma_truong]");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const hash = await bcrypt.hash(password, 10);
if (system) {
  await client.query(
    "INSERT INTO platform_admins (username, password_hash) VALUES ($1, $2) ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash",
    [username, hash]);
  console.log(`Đã tạo/cập nhật quản trị hệ thống "${username}". Đăng nhập tại /he-thong`);
} else {
  const { rows: [school] } = await client.query("SELECT id, name FROM schools WHERE $1::text IS NULL OR slug = $1 ORDER BY id LIMIT 1", [slug ?? null]);
  if (!school) {
    console.error(`Không có trường nào mang mã "${slug}".`);
    process.exit(1);
  }
  await client.query("SELECT set_config('app.school_id', $1, false)", [String(school.id)]);
  const r = await client.query(
    `INSERT INTO users (username, password_hash, role, is_active) VALUES ($1, $2, 1, true)
     ON CONFLICT (school_id, username) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 1, is_active = true RETURNING id`,
    [username, hash]);
  console.log(`Đã tạo/cập nhật quản trị viên "${username}" (id ${r.rows[0].id}) của ${school.name}.`);
}
await client.end();
