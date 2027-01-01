#!/usr/bin/env node
/**
 * Chép toàn bộ dữ liệu từ CSDL trực tuyến (Neon) về CSDL trong DATABASE_URL,
 * đồng thời tải ảnh bài viết trên Vercel Blob về UPLOAD_DIR.
 *
 *   SOURCE_DATABASE_URL='postgresql://...' node scripts/copy-online.mjs [--force]
 *
 * Chỉ dùng cho nguồn là bản một trường (trước khi nâng cấp); dữ liệu được ghi vào trường số 1.
 * CSDL nguồn chỉ được đọc, không bị thay đổi. CSDL đích phải chạy migrate.mjs trước.
 * --force: XÓA dữ liệu hiện có ở CSDL đích rồi chép lại. Mặc định chỉ chạy khi CSDL đích đang trống.
 * Không dùng pg_dump vì pg_dump cũ hơn phiên bản PostgreSQL của Neon sẽ từ chối chạy.
 */
import process from "node:process";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";
import pg from "pg";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const force = process.argv.includes("--force");
const { SOURCE_DATABASE_URL, DATABASE_URL } = process.env;
if (!SOURCE_DATABASE_URL || !DATABASE_URL) {
  console.error("Cần SOURCE_DATABASE_URL (CSDL trực tuyến) và DATABASE_URL (CSDL trên máy này).");
  process.exit(1);
}
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "uploads");
const BATCH = 5000;
const BLOB_URL = /https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/(uploads\/\d{4}\/\d{2}\/[\w-]+\.(?:jpg|png|gif|webp))/gi;
const q = (name) => pg.escapeIdentifier(name);

const src = new pg.Client({ connectionString: SOURCE_DATABASE_URL });
const dst = new pg.Client({ connectionString: DATABASE_URL });

async function columns(client) {
  const { rows } = await client.query(
    `SELECT c.table_name AS t, c.column_name AS c FROM information_schema.columns c
     JOIN information_schema.tables b USING (table_schema, table_name)
     WHERE c.table_schema = 'public' AND b.table_type = 'BASE TABLE' ORDER BY 1, 2`);
  const map = new Map();
  for (const r of rows) map.set(r.t, [...(map.get(r.t) ?? []), r.c]);
  return map;
}

/** Bảng được tham chiếu đứng trước bảng tham chiếu tới nó */
async function insertOrder(client, tables) {
  const { rows } = await client.query(
    `SELECT DISTINCT c.relname AS child, p.relname AS parent FROM pg_constraint k
     JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
     WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace AND c.oid <> p.oid`);
  const done = new Set();
  while (done.size < tables.length) {
    const ready = tables.filter((t) => !done.has(t) && rows.every((r) => r.child !== t || !tables.includes(r.parent) || done.has(r.parent)));
    if (!ready.length) throw new Error("Các bảng tham chiếu vòng nhau, không xác định được thứ tự chép.");
    ready.forEach((t) => done.add(t));
  }
  return [...done];
}

async function copyTable(table, cols) {
  const list = cols.map(q).join(", ");
  await src.query(`DECLARE cur NO SCROLL CURSOR FOR SELECT to_jsonb(t)::text AS j FROM ${q(table)} t`);
  let n = 0;
  for (;;) {
    const { rows } = await src.query(`FETCH ${BATCH} FROM cur`);
    if (!rows.length) break;
    await dst.query(
      `INSERT INTO ${q(table)} (${list}) SELECT ${list} FROM jsonb_populate_recordset(NULL::${q(table)}, $1::jsonb)`,
      [`[${rows.map((r) => r.j).join(",")}]`]);
    n += rows.length;
  }
  await src.query("CLOSE cur");
  const { rows: [{ count }] } = await dst.query(`SELECT COUNT(*)::int AS count FROM ${q(table)}`);
  if (count !== n) throw new Error(`Bảng ${table}: đọc ${n} dòng nhưng chỉ ghi được ${count}.`);
  console.log(`  ${table}: ${n} dòng`);
}

/** Tải ảnh Vercel Blob về máy và đổi đường dẫn trong bài viết. Ảnh lỗi thì giữ nguyên link cũ. */
async function localizeImages() {
  const { rows } = await dst.query("SELECT id, cover_image, content FROM posts");
  const urls = new Map();
  for (const p of rows) for (const m of `${p.cover_image}\n${p.content}`.matchAll(BLOB_URL)) urls.set(m[0], m[1]);
  const saved = new Set();
  const failed = [];
  for (const [url, rel] of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const file = path.join(UPLOAD_DIR, rel.slice("uploads/".length));
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      saved.add(url);
    } catch (e) {
      failed.push(`${url} (${e.message})`);
    }
  }
  const swap = (s) => s.replace(BLOB_URL, (url, rel) => (saved.has(url) ? `/${rel}` : url));
  for (const p of rows) {
    const cover = swap(p.cover_image);
    const content = swap(p.content);
    if (cover !== p.cover_image || content !== p.content)
      await dst.query("UPDATE posts SET cover_image = $1, content = $2 WHERE id = $3", [cover, content, p.id]);
  }
  console.log(`Ảnh trên Vercel Blob: tải được ${saved.size}/${urls.size}.`);
  if (failed.length) console.warn(`Các ảnh sau vẫn dùng link cũ, hãy chạy lại trước khi xóa Vercel Blob:\n  ${failed.join("\n  ")}`);
}

let inTransaction = false; // chưa kết nối thì gọi ROLLBACK sẽ treo
try {
  await src.connect();
  await dst.connect();
  await src.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"); // ảnh chụp nhất quán dù web vẫn đang chạy
  await dst.query("BEGIN");
  inTransaction = true;

  const [from, to] = [await columns(src), await columns(dst)];
  if (!to.size) throw new Error("CSDL đích chưa có bảng. Chạy node scripts/migrate.mjs trước.");
  if (from.has("schools")) throw new Error("CSDL nguồn đã là bản nhiều trường, script này chỉ chép được từ bản một trường.");
  const { rows: schools } = await dst.query("SELECT id FROM schools ORDER BY id");
  if (schools.length !== 1) throw new Error(`Máy này đang có ${schools.length} trường. Chỉ chép được khi có đúng một trường, để không xóa nhầm dữ liệu trường khác.`);
  await dst.query("SELECT set_config('app.school_id', $1, true)", [String(schools[0].id)]);
  // Bảng của nền tảng và cột school_id, campus_id chỉ có ở bản nhiều trường
  for (const t of ["schools", "platform_admins", "campuses"]) to.delete(t);
  for (const [t, cols] of to) to.set(t, cols.filter((c) => c !== "school_id" && c !== "campus_id"));
  if (JSON.stringify([...from]) !== JSON.stringify([...to])) throw new Error("Cấu trúc bảng ở hai CSDL khác nhau. Cập nhật mã nguồn và chạy migrate.mjs cho cả hai.");
  const tables = await insertOrder(dst, [...to.keys()]);

  let hasData = false;
  for (const t of tables) hasData ||= (await dst.query(`SELECT 1 FROM ${q(t)} LIMIT 1`)).rowCount > 0;
  if (hasData && !force) throw new Error("CSDL trên máy này đã có dữ liệu. Chạy lại với --force để xóa và chép lại.");
  if (hasData) await dst.query(`TRUNCATE ${tables.map(q).join(", ")} CASCADE`);

  console.log("Đang chép dữ liệu:");
  for (const t of tables) await copyTable(t, to.get(t));

  const { rows: serials } = await dst.query(
    `SELECT table_name AS t, column_name AS c, pg_get_serial_sequence(quote_ident(table_name), column_name) AS s
     FROM information_schema.columns WHERE table_schema = 'public' AND column_default LIKE 'nextval(%' AND table_name = ANY($1)`, [tables]);
  for (const { t, c, s } of serials)
    await dst.query(`SELECT setval($1, GREATEST(COALESCE(MAX(${q(c)}), 0), 1), COALESCE(MAX(${q(c)}), 0) > 0) FROM ${q(t)}`, [s]);

  await localizeImages();
  await dst.query("COMMIT");
  console.log("Đã chép xong dữ liệu.");
} catch (e) {
  if (inTransaction) await dst.query("ROLLBACK").catch(() => {});
  console.error(`Lỗi: ${e.message}\nCSDL trên máy này được giữ nguyên như trước khi chạy.`);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([src.end(), inTransaction && dst.end()]);
}
