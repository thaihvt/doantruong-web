#!/usr/bin/env node
/**
 * Chuyển dữ liệu từ file script SQL Server cũ (HVTSchoolDB*.sql, sinh bởi SSMS "Generate Scripts")
 * sang CSDL PostgreSQL mới.
 *
 *   node scripts/import-legacy.mjs /duong/dan/HVTSchoolDB2021-v4.sql [--force]
 *
 * --force: XÓA toàn bộ dữ liệu hiện có trước khi nhập. Mặc định chỉ chạy khi CSDL đang trống.
 * Mật khẩu BCrypt cũ được giữ nguyên nên người dùng đăng nhập bằng mật khẩu cũ.
 */
import fs from "node:fs";
import process from "node:process";
import pg from "pg";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }

const file = process.argv[2];
const force = process.argv.includes("--force");
if (!file) {
  console.error("Cách dùng: node scripts/import-legacy.mjs <file.sql> [--force]");
  process.exit(1);
}

// ---------------------------------------------------------------- Đọc file dump
function readText(path) {
  const buf = fs.readFileSync(path);
  if (buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder("utf-16le").decode(buf.subarray(2));
  if (buf[0] === 0xfe && buf[1] === 0xff) return new TextDecoder("utf-16be").decode(buf.subarray(2));
  return new TextDecoder("utf-8").decode(buf).replace(/^﻿/, "");
}

const TOKEN = /\s*,?\s*(?:CAST\(N?'((?:[^']|'')*)'\s+AS\s+\w+(?:\(\d+\))?\)|N?'((?:[^']|'')*)'|(NULL)|(-?\d+(?:\.\d+)?(?:E[-+]?\d+)?))/iy;

function parseValues(s) {
  const out = [];
  TOKEN.lastIndex = 0;
  let pos = 0;
  while (pos < s.length) {
    if (/^[\s,]*$/.test(s.slice(pos))) break;
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(s);
    if (!m) throw new Error(`Không phân tích được: ${s.slice(pos, pos + 60)}`);
    const [, cast, str, nul, num] = m;
    if (cast !== undefined) out.push(cast.replace(/''/g, "'"));
    else if (str !== undefined) out.push(str.replace(/''/g, "'"));
    else if (nul) out.push(null);
    else out.push(Number(num));
    pos = TOKEN.lastIndex;
  }
  return out;
}

function parseDump(path) {
  const lines = readText(path).replace(/\r\n/g, "\n").split("\n");
  const tables = {};
  let buf = "";
  for (const line of lines) {
    buf = buf ? `${buf}\n${line}` : line;
    if (!buf.startsWith("INSERT ")) { buf = ""; continue; }
    if ((buf.match(/'/g) ?? []).length % 2) continue; // chuỗi nhiều dòng
    const m = /^INSERT \[dbo\]\.\[(\w+)\] \(([\s\S]*?)\) VALUES \(([\s\S]*)\)\s*$/.exec(buf);
    buf = "";
    if (!m) continue;
    const cols = m[2].split(",").map((c) => c.trim().replace(/^\[|\]$/g, ""));
    const vals = parseValues(m[3]);
    if (vals.length !== cols.length) throw new Error(`${m[1]}: số cột không khớp`);
    (tables[m[1]] ??= []).push(Object.fromEntries(cols.map((c, i) => [c, vals[i]])));
  }
  return tables;
}

// ---------------------------------------------------------------- Nhập
const T = parseDump(file);
const rows = (name) => T[name] ?? [];
console.log("Đã đọc file dump:");
for (const [k, v] of Object.entries(T)) console.log(`  ${k.padEnd(28)} ${v.length}`);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const TABLES = [
  "change_requests", "violation_records", "rank_weeks", "rank_months", "rank_semesters", "rank_years", "weeks", "months",
  "semesters", "red_star_assignments", "timetables", "posts", "entering_times", "violations", "violation_types", "users",
  "teachers", "classes", "gifted_classes", "school_years",
];

async function insert(table, cols, data) {
  if (!data.length) return 0;
  const chunk = 500;
  for (let i = 0; i < data.length; i += chunk) {
    const part = data.slice(i, i + chunk);
    const params = [];
    const tuples = part.map((r) => `(${cols.map((c) => { params.push(r[c]); return `$${params.length}`; }).join(",")})`);
    await client.query(`INSERT INTO ${table} (${cols.join(",")}) VALUES ${tuples.join(",")}`, params);
  }
  return data.length;
}

const nz = (v) => (v === 0 || v == null ? null : v); // 0 là bản ghi "trống" ở hệ thống cũ
const s = (v) => (v == null ? "" : String(v));
const d = (v) => (v == null ? null : String(v).slice(0, 10));

try {
  await client.query("BEGIN");
  // Dữ liệu cũ thuộc về trường số 1. Lệnh này xóa và ghi theo id cũ nên không dùng được khi nền tảng đã có trường khác.
  const { rows: schools } = await client.query("SELECT id FROM schools ORDER BY id");
  if (schools.length !== 1) throw new Error(`Chỉ nhập được khi nền tảng có đúng một trường (hiện có ${schools.length}).`);
  await client.query("SELECT set_config('app.school_id', $1, true)", [String(schools[0].id)]);
  const { rows: [{ n }] } = await client.query("SELECT (SELECT count(*) FROM users) + (SELECT count(*) FROM classes) AS n");
  if (Number(n) > 0) {
    if (!force) throw new Error("CSDL đã có dữ liệu. Chạy lại với --force để xóa và nhập lại.");
    await client.query(`TRUNCATE ${TABLES.join(",")} RESTART IDENTITY CASCADE`);
  }

  const c = {};
  c.gifted = await insert("gifted_classes", ["id", "name"], rows("GIFTED_CLASS").map((r) => ({ id: r.GIFTED_CLASS_ID, name: r.NAME })));
  c.classes = await insert("classes", ["id", "identifier", "grade", "gifted_class_id", "is_active"],
    rows("CLASSES").map((r) => ({ id: r.CLASS_ID, identifier: r.CLASS_IDENTIFIER, grade: r.GRADE, gifted_class_id: r.GIFTED_CLASS_ID, is_active: r.STATUS !== 1 })));

  const users = rows("USERS").map((r, i) => ({
    id: i + 1, username: r.USER_NAME, password_hash: r.PASS_WORD, role: r.ROLE_ID, class_id: nz(r.CLASS_ID_OFUSER),
    full_name: s(r.FULL_NAME), phone: s(r.PHONE), email: s(r.EMAIL), is_active: r.STATUS !== 1,
  }));
  const uid = new Map(users.map((u) => [u.username.toLowerCase(), u.id]));
  c.users = await insert("users", ["id", "username", "password_hash", "role", "class_id", "full_name", "phone", "email", "is_active"], users);

  // Mã giáo viên phải duy nhất: nếu dữ liệu cũ bị trùng, giữ nguyên mã cho bản đang dùng, đổi tên bản ngừng dùng thành "Mã (cũ)".
  const teacherRows = rows("TEACHERS").map((r) => ({ id: r.TEACHER_ID, identifier: s(r.TEACHER_IDENTIFIER), full_name: s(r.FULL_NAME), phone: s(r.PHONE), email: s(r.EMAIL), is_active: r.STATUS !== 1 }));
  teacherRows.sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.id - b.id);
  const usedCodes = new Set();
  for (const t of teacherRows) {
    let code = t.identifier, n = 1;
    while (usedCodes.has(code.toLowerCase())) { code = `${t.identifier} (cũ${n > 1 ? " " + n : ""})`; n++; }
    if (code !== t.identifier) console.warn(`Mã giáo viên trùng: "${t.identifier}" (id ${t.id}) đổi thành "${code}"`);
    t.identifier = code; usedCodes.add(code.toLowerCase());
  }
  c.teachers = await insert("teachers", ["id", "identifier", "full_name", "phone", "email", "is_active"], teacherRows);

  c.years = await insert("school_years", ["id", "from_year", "to_year", "from_date", "to_date", "history", "ranked_at"],
    rows("SCHOOL_YEARS").filter((r) => r.YEAR_ID !== 0).map((r) => ({
      id: r.YEAR_ID, from_year: r.FROM_YEAR, to_year: r.TO_YEAR, from_date: d(r.FROM_DATE), to_date: d(r.TO_DATE), history: s(r.RANK_HISTORY), ranked_at: d(r.RANK_CREATE_DATE),
    })));
  const today = new Date().toISOString().slice(0, 10);
  c.semesters = await insert("semesters", ["id", "year_id", "semester", "ranked_in_year", "history", "created_at"],
    rows("SCHOOL_SEMESTERS").filter((r) => r.SEMESTER_ID !== 0).map((r) => ({
      id: r.SEMESTER_ID, year_id: r.YEAR_ID, semester: r.SEMESTER, ranked_in_year: r.IS_RANKED === 1, history: s(r.RANK_HISTORY), created_at: d(r.RANK_CREATE_DATE) ?? today,
    })));
  c.months = await insert("months", ["id", "year_id", "semester_id", "month", "history", "created_at"],
    rows("SCHOOL_MONTHS").filter((r) => r.MONTH_ID !== 0).map((r) => ({
      id: r.MONTH_ID, year_id: r.YEAR_ID, semester_id: nz(r.SEMESTER_ID), month: r.MONTH, history: s(r.RANK_HISTORY), created_at: d(r.RANK_CREATE_DATE) ?? today,
    })));
  c.weeks = await insert("weeks", ["id", "year_id", "month_id", "week", "history", "created_at"],
    rows("SCHOOL_WEEKS").filter((r) => r.WEEK_ID !== 0).map((r) => ({
      id: r.WEEK_ID, year_id: r.YEAR_ID, month_id: nz(r.MONTH_ID), week: r.WEEK, history: s(r.RANK_HISTORY), created_at: d(r.RANK_CREATE_DATE) ?? today,
    })));
  c.rankWeeks = await insert("rank_weeks", ["week_id", "class_id", "emulation_grade", "learning_grade", "movement_grade", "labor_grade", "total_grade", "rank"],
    rows("SCHOOL_RANK_WEEKS").filter((r) => r.WEEK_ID !== 0).map((r) => ({
      week_id: r.WEEK_ID, class_id: r.CLASS_ID, emulation_grade: r.EMULATION_GRADE, learning_grade: r.LEARNING_GRADE, movement_grade: r.MOVEMENT_GRADE,
      labor_grade: r.LABOR_GRADE, total_grade: r.TOTAL_GRADE, rank: r.RANK,
    })));
  c.rankMonths = await insert("rank_months", ["month_id", "class_id", "total_rank", "total_grade", "rank"],
    rows("SCHOOL_RANK_MONTHS").map((r) => ({ month_id: r.MONTH_ID, class_id: r.CLASS_ID, total_rank: r.TOTAL_RANK_WEEK, total_grade: r.TOTAL_GRADE_WEEK, rank: r.RANK })));
  c.rankSemesters = await insert("rank_semesters", ["semester_id", "class_id", "total_rank", "total_grade", "rank"],
    rows("SCHOOL_RANK_SEMESTERS").map((r) => ({ semester_id: r.SEMESTER_ID, class_id: r.CLASS_ID, total_rank: r.TOTAL_RANK_MONTH, total_grade: r.TOTAL_GRADE_MONTH, rank: r.RANK })));
  c.rankYears = await insert("rank_years", ["year_id", "class_id", "total_rank", "total_grade", "rank"],
    rows("SCHOOL_RANK_YEARS").map((r) => ({ year_id: r.YEAR_ID, class_id: r.CLASS_ID, total_rank: r.TOTAL_RANK_SEMESTER, total_grade: r.TOTAL_GRADE_SEMESTER, rank: r.RANK })));

  c.vtypes = await insert("violation_types", ["id", "name", "total_grade", "is_active"],
    rows("VIOLATION_TYPE").map((r) => ({ id: r.TYPE_ID, name: r.NAME, total_grade: r.TOTAL_GRADE, is_active: r.STATUS !== 1 })));
  c.violations = await insert("violations", ["id", "type_id", "description", "subtract_grade", "is_active"],
    rows("VIOLATIONS").map((r) => ({ id: r.VIOLATION_ID, type_id: r.TYPE_ID, description: r.DESCRIPTION, subtract_grade: r.SUBSTRACT_GRADE, is_active: r.STATUS !== 1 })));
  c.records = await insert("violation_records", ["id", "class_id", "violation_id", "quantity", "date", "note", "created_by", "history", "is_active", "week_id", "year_id"],
    rows("VIOLATION_CLASSES").filter((r) => r.YEAR_ID !== 0).map((r) => ({
      id: r.VIOLATION_CLASS_ID, class_id: r.CLASS_ID, violation_id: r.VIOLATION_ID, quantity: r.QUANTITY, date: d(r.DATE), note: s(r.NOTE),
      created_by: r.CREATE_BY, history: s(r.HISTORY), is_active: r.STATUS === 1, week_id: nz(r.WEEK_ID), year_id: r.YEAR_ID,
    })));
  c.requests = await insert("change_requests", ["id", "record_id", "created_by", "quantity_new", "quantity_old", "date_change", "reason", "status"],
    rows("VIOLATION_CLASS_REQUESTS").map((r) => ({
      id: r.REQUEST_ID, record_id: r.VIOLATION_CLASS_ID, created_by: r.CREATE_BY, quantity_new: r.QUANTITY_NEW, quantity_old: r.QUANTITY_OLD,
      date_change: d(r.DATE_CHANGE), reason: r.REASON, status: r.STATUS_CHANGE,
    })));
  c.entering = await insert("entering_times", ["id", "role", "day", "start_time", "end_time"],
    rows("VIOLATION_ENTERING_TIME").map((r) => ({ id: r.ID, role: r.ROLE_ID, day: r.DAY_ID, start_time: String(r.START_TIME).slice(0, 8), end_time: String(r.END_TIME).slice(0, 8) })));

  const missing = new Set();
  c.redstars = await insert("red_star_assignments", ["red_star_id", "class_id", "from_date"],
    rows("CLASS_RED_STARS").flatMap((r) => {
      const id = uid.get(String(r.RED_STAR).toLowerCase());
      if (!id) { missing.add(r.RED_STAR); return []; }
      return [{ red_star_id: id, class_id: r.CLASS_ID, from_date: d(r.FROM_DATE) }];
    }));
  c.timetables = await insert("timetables", ["class_id", "teacher_id", "subject", "slot", "day", "apply_from_date", "is_afternoon", "is_odd_week", "is_additional"],
    rows("TIMETABLES").map((r) => ({
      class_id: r.CLASS_ID, teacher_id: nz(r.TEACHER_ID), subject: s(r.SUBJECT), slot: r.SLOT, day: r.DAY_ID, apply_from_date: d(r.APPLY_FROM_DATE),
      is_afternoon: r.IS_AFTERNOON === 1, is_odd_week: r.IS_ODD_WEEK == null ? null : r.IS_ODD_WEEK === 1, is_additional: r.IS_ADDITIONAL ?? 0,
    })));
  c.posts = await insert("posts", ["id", "author_id", "title", "cover_image", "content", "is_pinned", "status", "created_at", "updated_at"],
    rows("NEWSLETTERS").flatMap((r) => {
      const id = uid.get(String(r.FROM_USER).toLowerCase());
      if (!id) { missing.add(r.FROM_USER); return []; }
      return [{
        id: r.NEWSLETTER_ID, author_id: id, title: r.HEADER, cover_image: s(r.HEADER_IMAGE), content: r.CONTENT, is_pinned: r.GIM === 1,
        status: r.STATUS ?? 0, created_at: d(r.CREATE_DATE), updated_at: d(r.CREATE_DATE),
      }];
    }));

  // Đặt lại bộ đếm id
  for (const t of TABLES) {
    await client.query(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), GREATEST((SELECT COALESCE(MAX(id), 0) FROM ${t}), 1), (SELECT COUNT(*) > 0 FROM ${t}))`);
  }
  await client.query("COMMIT");
  console.log("\nĐã nhập:", c);
  if (missing.size) console.warn("Bỏ qua do không tìm thấy tài khoản:", [...missing].join(", "));
} catch (e) {
  await client.query("ROLLBACK");
  console.error("LỖI:", e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
