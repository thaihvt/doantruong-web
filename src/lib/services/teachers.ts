import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cellText, loadWorkbook, norm } from "../excel";
import { ServiceError } from "./emulation";

const S = schema;
type Key = "identifier" | "fullName" | "phone" | "email";

/** Các cột của file mẫu, cùng những tên cột khác hay gặp trong danh sách có sẵn của trường */
export const TEACHER_COLUMNS: { key: Key; title: string; also: string[]; max: number }[] = [
  { key: "identifier", title: "Định danh", also: ["mã định danh", "tên viết tắt", "tên tkb"], max: 50 },
  { key: "fullName", title: "Họ tên", also: ["họ và tên", "họ tên giáo viên", "họ và tên giáo viên"], max: 100 },
  { key: "phone", title: "Điện thoại", also: ["số điện thoại", "sđt", "đt"], max: 20 },
  { key: "email", title: "Email", also: ["e-mail", "thư điện tử"], max: 100 },
];
const MAX_ROWS = 2000;
const MAX_ERRORS = 10;

/** Đọc danh sách giáo viên từ Excel. Có bất kỳ hàng nào sai thì không ghi gì cả. */
export async function importTeachers(buf: ArrayBuffer) {
  const wb = await loadWorkbook(buf);
  // Hàng tiêu đề là hàng đầu tiên (trong 20 hàng đầu) có ô "Định danh"
  const header = () => {
    for (const ws of wb.worksheets) {
      for (let row = 1; row <= Math.min(20, ws.rowCount); row++) {
        const cols: Partial<Record<Key, number>> = {};
        for (let c = 1; c <= Math.min(50, ws.columnCount); c++) {
          const name = norm(cellText(ws, row, c)).replace(/\s*\(.*\)$/, "").replace(/\s+/g, " ");
          const def = TEACHER_COLUMNS.find((d) => norm(d.title) === name || d.also.includes(name));
          if (def) cols[def.key] ??= c;
        }
        if (cols.identifier) return { ws, row, cols };
      }
    }
    throw new ServiceError('Không tìm thấy cột "Định danh". Hãy dùng file mẫu và giữ nguyên hàng tiêu đề.');
  };
  const { ws, row: headerRow, cols } = header();

  const errors: string[] = [];
  const rows: Record<Key, string>[] = [];
  const seen = new Map<string, number>();
  for (let r = headerRow + 1; r <= ws.rowCount; r++) {
    const v = { identifier: "", fullName: "", phone: "", email: "" };
    for (const { key } of TEACHER_COLUMNS) {
      const c = cols[key];
      if (c) v[key] = cellText(ws, r, c).normalize("NFC").replace(/\s+/g, " ");
    }
    if (!v.identifier && !v.fullName && !v.phone && !v.email) continue;
    // Excel lưu số điện thoại dạng số thì mất số 0 ở đầu
    if (cols.phone && /^[1-9]\d{8}$/.test(v.phone)) v.phone = `0${v.phone}`;
    const bad = (msg: string) => errors.push(`Hàng ${r}: ${msg}`);
    if (!v.identifier) bad(`thiếu định danh${v.fullName ? ` (${v.fullName})` : ""}.`);
    else {
      const first = seen.get(norm(v.identifier));
      if (first) bad(`định danh "${v.identifier}" trùng với hàng ${first}.`);
      else seen.set(norm(v.identifier), r);
    }
    for (const d of TEACHER_COLUMNS) if (v[d.key].length > d.max) bad(`${d.title.toLowerCase()} dài quá ${d.max} ký tự.`);
    if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) bad(`email "${v.email.slice(0, 100)}" không hợp lệ.`);
    rows.push(v);
    if (rows.length > MAX_ROWS) throw new ServiceError(`File có quá nhiều hàng (tối đa ${MAX_ROWS} giáo viên).`);
  }
  if (errors.length) {
    const more = errors.length > MAX_ERRORS ? `\n… và ${errors.length - MAX_ERRORS} lỗi khác.` : "";
    throw new ServiceError(`Chưa nhập giáo viên nào. Hãy sửa file rồi tải lại:\n${errors.slice(0, MAX_ERRORS).join("\n")}${more}`);
  }
  if (!rows.length) throw new ServiceError("File chưa có giáo viên nào bên dưới hàng tiêu đề.");

  return db.transaction(async (tx) => {
    const old = new Map((await tx.select().from(S.teachers)).map((t) => [norm(t.identifier), t]));
    const fresh = rows.filter((v) => !old.has(norm(v.identifier)));
    let updated = 0;
    for (const v of rows) {
      const t = old.get(norm(v.identifier));
      if (!t) continue;
      const next = { fullName: v.fullName || t.fullName, phone: v.phone || t.phone, email: v.email || t.email };
      if (next.fullName === t.fullName && next.phone === t.phone && next.email === t.email) continue;
      await tx.update(S.teachers).set(next).where(eq(S.teachers.id, t.id));
      updated++;
    }
    for (let i = 0; i < fresh.length; i += 500) await tx.insert(S.teachers).values(fresh.slice(i, i + 500));
    return { added: fresh.length, updated, same: rows.length - fresh.length - updated };
  });
}
