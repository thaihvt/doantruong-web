#!/usr/bin/env node
/** Áp dụng các migration trong thư mục drizzle/ (chạy khi cài đặt hoặc nâng cấp). */
import process from "node:process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const hasSchools = async () => (await pool.query("SELECT to_regclass('public.schools') IS NOT NULL AS ok")).rows[0].ok;

const before = await hasSchools();
await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });

// Vừa nâng cấp lên bản nhiều trường: chuyển các thông tin trước đây đặt trong .env vào trường số 1
if (!before && await hasSchools()) {
  const e = process.env;
  const num = (v) => (v && Number.isFinite(Number(v)) ? Number(v) : null);
  await pool.query(
    `UPDATE schools SET name = COALESCE($1, name), short_name = COALESCE($2, short_name), address = COALESCE($3, address), phone = COALESCE($4, phone),
       email = COALESCE($5, email), facebook = COALESCE($6, facebook), max_learning = COALESCE($7, max_learning),
       max_movement = COALESCE($8, max_movement), max_labor = COALESCE($9, max_labor)
     WHERE id = (SELECT MIN(id) FROM schools)`,
    [...[e.NEXT_PUBLIC_SITE_NAME, e.NEXT_PUBLIC_SITE_SHORT, e.SITE_ADDRESS, e.SITE_PHONE, e.SITE_EMAIL, e.SITE_FACEBOOK].map((v) => v || null),
      ...[e.MAX_LEARNING_GRADE, e.MAX_MOVEMENT_GRADE, e.MAX_LABOR_GRADE].map(num)]);
}

// Bảng mới thêm sau này mà quên bật Row-Level Security sẽ lộ dữ liệu giữa các trường: dừng lại ngay ở đây
const { rows: open } = await pool.query(
  `SELECT relname FROM pg_class c WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname NOT IN ('schools', 'platform_admins')
     AND NOT (relrowsecurity AND relforcerowsecurity AND EXISTS (SELECT 1 FROM pg_policy WHERE polrelid = c.oid))`);
if (open.length) {
  console.error(`Các bảng chưa được tách theo trường: ${open.map((r) => r.relname).join(", ")}. Xem cuối file drizzle/0001_multi_school.sql.`);
  process.exit(1);
}

// Tài khoản CSDL có quyền bỏ qua Row-Level Security (Docker, Neon): web sẽ truy vấn bằng vai trò thường này để dữ liệu các trường vẫn bị tách
const { rows: [me] } = await pool.query("SELECT rolsuper OR rolbypassrls AS bypass, current_user AS name FROM pg_roles WHERE rolname = current_user");
if (me.bypass) {
  if (!(await pool.query("SELECT 1 FROM pg_roles WHERE rolname = 'doantruong_app'")).rowCount) await pool.query("CREATE ROLE doantruong_app NOLOGIN");
  await pool.query(`GRANT doantruong_app TO ${pg.escapeIdentifier(me.name)}`);
  await pool.query(`GRANT USAGE ON SCHEMA public TO doantruong_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO doantruong_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO doantruong_app;
    REVOKE ALL ON platform_admins FROM doantruong_app`);
}
console.log("Đã cập nhật cấu trúc CSDL.");
await pool.end();
