#!/usr/bin/env node
/**
 * Lối lui khi bản nhiều trường gặp sự cố: cho web bản MỘT trường (trước migration 0001) chạy trên CSDL đã nâng cấp,
 * nhờ đó không phải khôi phục bản sao lưu và không mất dữ liệu nhập sau khi nâng cấp.
 *   node scripts/old-web-mode.mjs on    chạy trước khi quay lại web cũ
 *   node scripts/old-web-mode.mjs off   chạy trước khi dùng lại bản nhiều trường
 * Chỉ bật được khi có đúng một trường, vì web cũ không phân biệt được các trường.
 */
import process from "node:process";
import pg from "pg";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const mode = process.argv[2];
if (mode !== "on" && mode !== "off") {
  console.error("Cách dùng: node scripts/old-web-mode.mjs on|off");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("BEGIN");
  const { rows: schools } = await client.query("SELECT id FROM schools ORDER BY id");
  if (mode === "on" && schools.length !== 1) throw new Error(`Đang có ${schools.length} trường, web cũ sẽ trộn lẫn dữ liệu các trường nên không bật.`);
  const { rows: tables } = await client.query("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'school_id'");
  for (const { t } of tables) {
    const name = pg.escapeIdentifier(t);
    const def = mode === "on" ? String(schools[0].id) : "nullif(current_setting('app.school_id', true), '')::int";
    await client.query(`ALTER TABLE ${name} ALTER COLUMN school_id SET DEFAULT ${def}`);
    await client.query(`ALTER TABLE ${name} ${mode === "on" ? "NO FORCE" : "FORCE"} ROW LEVEL SECURITY`);
  }
  await client.query("COMMIT");
  console.log(mode === "on" ? `Đã mở cho web bản cũ (${tables.length} bảng).` : `Đã đưa về chế độ nhiều trường (${tables.length} bảng).`);
} catch (e) {
  await client.query("ROLLBACK");
  console.error(e.message);
  process.exitCode = 1;
}
await client.end();
