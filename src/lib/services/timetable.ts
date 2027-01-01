import "server-only";
import type ExcelJS from "exceljs";
import { and, eq, isNull, lte, max, min } from "drizzle-orm";
import { db, schema } from "@/db";
import { today } from "../dates";
import { cellText, loadWorkbook, norm } from "../excel";
import { ServiceError } from "./emulation";

const S = schema;
export const SHEET_MORNING = "TKB Sang";
export const SHEET_AFTERNOON = "TKB Chiều";
const CLASS_ROW = 5; // hàng chứa tên lớp
const START_COL = 4; // cột D

/** Điều kiện lọc theo phân hiệu, null là cơ sở chính */
export const inCampus = (campusId: number | null) => (campusId ? eq(S.timetables.campusId, campusId) : isNull(S.timetables.campusId));

/**
 * Nhập TKB từ Excel theo mẫu của hệ thống cũ:
 *  - Sheet "TKB Sang": hàng 5 là tên lớp (từ cột D); 30 hàng tiếp = 6 ngày x 5 tiết.
 *  - Sheet "TKB Chiều": hàng 5 là tên lớp; 24 hàng tiếp = 6 ngày x (2 tiết tuần chẵn + 2 tiết tuần lẻ).
 *  - Ô dạng "Môn-GiáoViên" hoặc chỉ "Môn". Lớp lặp ở cột kế tiếp => tiết tăng cường.
 */
export async function importTimetable(buf: ArrayBuffer, applyDate: string, campus: { id: number; name: string } | null) {
  const wb = await loadWorkbook(buf);
  const find = (name: string) => wb.worksheets.find((w) => norm(w.name) === norm(name));
  const morning = find(SHEET_MORNING);
  const afternoon = find(SHEET_AFTERNOON);
  if (!morning) throw new ServiceError(`Không có sheet "${SHEET_MORNING}"`);
  if (!afternoon) throw new ServiceError(`Không có sheet "${SHEET_AFTERNOON}"`);

  const classMap = new Map((await db.select().from(S.classes).where(and(eq(S.classes.isActive, true), campus ? eq(S.classes.campusId, campus.id) : isNull(S.classes.campusId)))).map((c) => [norm(c.identifier), c]));
  const teacherMap = new Map((await db.select().from(S.teachers)).map((t) => [norm(t.identifier), t]));
  const rows: (typeof S.timetables.$inferInsert)[] = [];

  const parse = (ws: ExcelJS.Worksheet, nRows: number, isAfternoon: boolean) => {
    let col = START_COL;
    let prev: number | null = null;
    let add = 0;
    for (;; col++) {
      const name = cellText(ws, CLASS_ROW, col);
      if (!name) break;
      const c = classMap.get(norm(name));
      if (!c) throw new ServiceError(`Không tìm thấy lớp "${name}" (sheet ${ws.name})${campus ? ` ở ${campus.name}` : ""}. Hãy kiểm tra định danh lớp.`);
      add = prev === c.id ? add + 1 : 0;
      prev = c.id;
      for (let k = 0; k < nRows; k++) {
        const data = cellText(ws, CLASS_ROW + 1 + k, col);
        if (!data) continue;
        const i = data.indexOf("-");
        const subject = (i === -1 ? data : data.slice(0, i)).trim();
        const gv = i === -1 ? "" : data.slice(i + 1).trim();
        let teacherId: number | null = null;
        if (gv) {
          const t = teacherMap.get(norm(gv));
          if (!t) throw new ServiceError(`Không tìm thấy giáo viên "${gv}" (lớp ${name}).`);
          teacherId = t.id;
        }
        const day = isAfternoon ? Math.floor(k / 4) + 1 : Math.floor(k / 5) + 1;
        const slot = isAfternoon ? (k % 2) + 1 : (k % 5) + 1;
        rows.push({
          classId: c.id, campusId: c.campusId, teacherId, subject: subject.slice(0, 50), slot, day, applyFromDate: applyDate, isAfternoon,
          isOddWeek: isAfternoon ? k % 4 >= 2 : null, isAdditional: add,
        });
      }
    }
    if (col === START_COL) throw new ServiceError(`Sheet ${ws.name} trống.`);
  };
  parse(morning, 30, false);
  parse(afternoon, 24, true);

  await db.transaction(async (tx) => {
    await tx.delete(S.timetables).where(and(inCampus(campus?.id ?? null), eq(S.timetables.applyFromDate, applyDate)));
    for (let i = 0; i < rows.length; i += 500) await tx.insert(S.timetables).values(rows.slice(i, i + 500));
  });
  return rows.length;
}

/** Đợt TKB đang áp dụng của một phân hiệu. Chưa có đợt nào bắt đầu thì lấy đợt sớm nhất sắp tới. */
export async function currentApplyDate(campusId: number | null) {
  const d = await applyDateAsOf(campusId, today());
  if (d) return d;
  const [f] = await db.select({ m: min(S.timetables.applyFromDate) }).from(S.timetables).where(inCampus(campusId));
  return f?.m ?? null;
}

export async function applyDateAsOf(campusId: number | null, onDay: string) {
  const [r] = await db.select({ m: max(S.timetables.applyFromDate) }).from(S.timetables).where(and(inCampus(campusId), lte(S.timetables.applyFromDate, onDay)));
  return r?.m ?? null;
}

/** Các đợt áp dụng, mới nhất trước. Bỏ trống campusId để lấy của mọi phân hiệu. */
export async function applyDates(campusId?: number | null) {
  const rows = await db.selectDistinct({ d: S.timetables.applyFromDate }).from(S.timetables)
    .where(campusId === undefined ? undefined : inCampus(campusId)).orderBy(S.timetables.applyFromDate);
  return rows.map((r) => r.d).reverse();
}

export type TTEntry = { day: number; slot: number; isAfternoon: boolean; isOddWeek: boolean | null; subject: string; label: string; extra: number };

/** Lưới TKB: morning[slot 0..4][day 0..5], afternoon[row 0..3][day 0..5] (hàng 0-1 tuần chẵn, 2-3 tuần lẻ) */
export function buildGrid(entries: TTEntry[]) {
  const morning = Array.from({ length: 5 }, () => Array.from({ length: 6 }, () => [] as TTEntry[]));
  const afternoon = Array.from({ length: 4 }, () => Array.from({ length: 6 }, () => [] as TTEntry[]));
  for (const e of entries) {
    if (e.day < 1 || e.day > 6) continue;
    if (e.isAfternoon) {
      const row = e.slot - 1 + (e.isOddWeek ? 2 : 0);
      if (row >= 0 && row < 4) afternoon[row][e.day - 1].push(e);
    } else if (e.slot >= 1 && e.slot <= 5) morning[e.slot - 1][e.day - 1].push(e);
  }
  return { morning, afternoon };
}
