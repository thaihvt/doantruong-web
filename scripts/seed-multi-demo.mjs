#!/usr/bin/env node
/**
 * Tạo hai trường GIẢ để thử bản nhiều trường. Mọi tên người, lớp, điểm đều bịa.
 *   node scripts/seed-multi-demo.mjs
 *  - Trường Mẫu Hoa Sen (hoa-sen): khách xem được không cần đăng nhập, lớp A1–A4.
 *  - Trường Mẫu Bình Minh (binh-minh): mọi trang đều cần đăng nhập, khối 6–9, thang điểm khác.
 * Cả hai có tài khoản cùng tên: admin / admin123, saodo1 / saodo123, loptruong1 / loptruong123.
 * Trường nào đã có thì bỏ qua.
 */
import process from "node:process";
import pg from "pg";
import bcrypt from "bcryptjs";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
const one = async (sql, params) => (await client.query(sql, params)).rows[0];

const SCHOOLS = [
  {
    slug: "hoa-sen", name: "Trường Mẫu Hoa Sen (dữ liệu giả)", short: "Trường Mẫu Hoa Sen", open: true, grades: [10, 11, 12], groups: ["A1", "A2", "A3", "A4"],
    address: "Số 1 đường Ví Dụ", learning: 20, rules: [["Nề nếp", 10, [["Đi học muộn", 1], ["Không mặc đồng phục", 0.5]]], ["Vệ sinh", 5, [["Lớp chưa sạch", 1]]]],
    posts: ["Hoa Sen phát động tuần lễ trồng cây", "Kết quả giải bóng đá Hoa Sen"], teachers: ["Cô Sen Một", "Thầy Sen Hai"],
  },
  {
    slug: "binh-minh", name: "Trường Mẫu Bình Minh (dữ liệu giả)", short: "Trường Mẫu Bình Minh", open: false, grades: [6, 7, 8, 9], groups: ["A", "B"],
    address: "Số 2 đường Ví Dụ", learning: 50, rules: [["Chuyên cần", 30, [["Nghỉ học không phép", 5], ["Đi học muộn", 2]]], ["Trật tự", 20, [["Mất trật tự", 3]]]],
    posts: ["Bình Minh tổ chức ngày hội đọc sách", "Bình Minh thông báo lịch sinh hoạt"], teachers: ["Cô Minh Một", "Thầy Minh Hai"],
  },
];

const now = new Date();
const startYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => iso(new Date(now.getTime() - n * 86400_000));
const passwords = { admin: await bcrypt.hash("admin123", 10), saodo: await bcrypt.hash("saodo123", 10), loptruong: await bcrypt.hash("loptruong123", 10) };

for (const s of SCHOOLS) {
  await client.query("BEGIN");
  const school = await one(
    `INSERT INTO schools (slug, name, short_name, address, public_enabled, min_grade, max_grade, max_learning) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (slug) DO NOTHING RETURNING id`,
    [s.slug, s.name, s.short, s.address, s.open, s.grades[0], s.grades.at(-1), s.learning]);
  if (!school) {
    await client.query("ROLLBACK");
    console.log(`${s.name}: đã có, bỏ qua.`);
    continue;
  }
  await client.query("SELECT set_config('app.school_id', $1, true)", [String(school.id)]);
  const user = (username, hash, role, classId, name) => one(
    "INSERT INTO users (username, password_hash, role, class_id, full_name) VALUES ($1, $2, $3, $4, $5) RETURNING id", [username, hash, role, classId, name]);
  const admin = await user("admin", passwords.admin, 1, null, `Quản trị ${s.short}`);

  const classes = [];
  for (const g of s.groups) {
    const { id } = await one("INSERT INTO gifted_classes (name) VALUES ($1) RETURNING id", [g]);
    for (const grade of s.grades) classes.push(await one("INSERT INTO classes (identifier, grade, gifted_class_id) VALUES ($1, $2, $3) RETURNING id, grade", [`${grade}${g}`, grade, id]));
  }
  let n = 0;
  for (const c of classes) {
    n++;
    await user(`loptruong${n}`, passwords.loptruong, 4, c.id, `Lớp trưởng mẫu ${n}`);
    await user(`saodo${2 * n - 1}`, passwords.saodo, 3, c.id, `Sao đỏ mẫu ${2 * n - 1}`);
    await user(`saodo${2 * n}`, passwords.saodo, 3, c.id, `Sao đỏ mẫu ${2 * n}`);
  }
  for (const role of [3, 5]) for (let day = 1; day <= 7; day++) await client.query("INSERT INTO entering_times (role, day, start_time, end_time) VALUES ($1, $2, '00:00', '23:59')", [role, day]);

  const violations = [];
  let base = 0;
  for (const [name, total, items] of s.rules) {
    base += total;
    const { id } = await one("INSERT INTO violation_types (name, total_grade) VALUES ($1, $2) RETURNING id", [name, total]);
    for (const [d, sub] of items) violations.push({ sub, ...(await one("INSERT INTO violations (type_id, description, subtract_grade) VALUES ($1, $2, $3) RETURNING id", [id, d, sub])) });
  }
  const year = await one("INSERT INTO school_years (from_year, to_year, from_date, to_date) VALUES ($1, $2, $3, $4) RETURNING id",
    [startYear, startYear + 1, `${startYear}-08-01`, `${startYear + 1}-07-31`]);

  // Tuần 1 đã xếp hạng, vài lỗi mới hơn chưa xếp hạng
  const week = await one("INSERT INTO weeks (year_id, week) VALUES ($1, 1) RETURNING id", [year.id]);
  const scores = [];
  for (const [i, c] of classes.entries()) {
    const v = violations[i % violations.length];
    const quantity = (i % 3) + 1;
    await client.query("INSERT INTO violation_records (class_id, violation_id, quantity, date, note, created_by, week_id, year_id) VALUES ($1, $2, $3, $4, $5, 'saodo1', $6, $7)",
      [c.id, v.id, quantity, daysAgo(8), `Ghi chú mẫu của ${s.short}`, week.id, year.id]);
    if (i < 3) await client.query("INSERT INTO violation_records (class_id, violation_id, quantity, date, created_by, year_id) VALUES ($1, $2, 1, $3, 'saodo1', $4)", [c.id, v.id, daysAgo(1), year.id]);
    const emulation = Math.round((base - v.sub * quantity) * 100) / 100;
    scores.push({ id: c.id, emulation, total: Math.round((emulation + s.learning + 0.4) * 100) / 100 });
  }
  scores.sort((a, b) => b.total - a.total);
  for (const x of scores) {
    await client.query("INSERT INTO rank_weeks (week_id, class_id, emulation_grade, learning_grade, movement_grade, labor_grade, total_grade, rank) VALUES ($1, $2, $3, $4, 0.2, 0.2, $5, $6)",
      [week.id, x.id, x.emulation, s.learning, x.total, 1 + scores.filter((y) => y.total > x.total).length]);
  }

  const teachers = [];
  for (const [i, t] of s.teachers.entries()) teachers.push(await one("INSERT INTO teachers (identifier, full_name) VALUES ($1, $2) RETURNING id", [`GV${i + 1}`, t]));
  const subjects = ["Toán", "Ngữ văn", "Tiếng Anh", "Lịch sử", "Tin học"];
  for (const [i, c] of classes.entries()) for (let day = 1; day <= 6; day++) for (let slot = 1; slot <= 5; slot++) {
    await client.query("INSERT INTO timetables (class_id, teacher_id, subject, slot, day, apply_from_date) VALUES ($1, $2, $3, $4, $5, $6)",
      [c.id, teachers[(i + slot) % teachers.length].id, subjects[(i + day + slot) % subjects.length], slot, day, `${startYear}-09-01`]);
  }
  for (const [i, title] of s.posts.entries()) {
    await client.query("INSERT INTO posts (author_id, title, summary, content, is_pinned, status) VALUES ($1, $2, 'Bài viết mẫu, nội dung bịa để thử giao diện.', $3, $4, 0)",
      [admin.id, title, `<p>Đây là bài viết mẫu của ${s.short}.</p>`, i === 0]);
  }
  await client.query("COMMIT");
  console.log(`${s.name}: ${classes.length} lớp, ${s.open ? "khách xem được" : "bắt buộc đăng nhập"}.`);
}
await client.end();
