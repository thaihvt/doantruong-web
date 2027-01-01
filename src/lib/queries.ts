import "server-only";
import { asc, desc, eq, sql, type AnyColumn } from "drizzle-orm";
import { db, schema } from "@/db";

const S = schema;

export async function classList(activeOnly = true) {
  const rows = await db.select({
    id: S.classes.id, grade: S.classes.grade, identifier: S.classes.identifier, isActive: S.classes.isActive,
    giftedClassId: S.classes.giftedClassId, gifted: S.giftedClasses.name,
    campusId: S.classes.campusId, campus: S.campuses.name,
  }).from(S.classes).innerJoin(S.giftedClasses, eq(S.classes.giftedClassId, S.giftedClasses.id))
    .leftJoin(S.campuses, eq(S.classes.campusId, S.campuses.id))
    .where(activeOnly ? eq(S.classes.isActive, true) : undefined)
    .orderBy(asc(S.classes.grade), asc(S.giftedClasses.name), sql`${S.campuses.name} nulls first`);
  // Hai phân hiệu có thể cùng có lớp 10 A1, nên tên lớp ở phân hiệu kèm tên phân hiệu
  return rows.map((r) => ({ ...r, name: `${r.grade} ${r.gifted}${r.campus ? ` (${r.campus})` : ""}` }));
}
export type ClassItem = Awaited<ReturnType<typeof classList>>[number];

export async function classNameMap() {
  return new Map((await classList(false)).map((c) => [c.id, c.name]));
}

export const MAIN_CAMPUS = "Cơ sở chính";
/** Cột phân hiệu đúng bằng `campusId`, null là cơ sở chính */
export const campusIs = (col: AnyColumn, campusId: number | null) => sql`${col} is not distinct from ${campusId}::int`;
/** Cột lớp thuộc các lớp (kể cả lớp cũ) của một phân hiệu */
export const classAt = (col: AnyColumn, campusId: number | null) =>
  sql`${col} in (select c.id from classes c where c.campus_id is not distinct from ${campusId}::int)`;
export const campusList = () => db.select().from(S.campuses).orderBy(asc(S.campuses.name));

/** Nhóm lớp để chọn: theo khối, và theo phân hiệu trước nếu trường có phân hiệu */
export function classGroups(classes: ClassItem[]) {
  const by = new Map<string, ClassItem[]>();
  for (const c of classes) by.set(c.campus ?? "", [...(by.get(c.campus ?? "") ?? []), c]);
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0], "vi")).flatMap(([campus, list]) =>
    groupByGrade(list).map(([grade, items]) => ({ label: by.size > 1 || campus ? `${campus || MAIN_CAMPUS} · Khối ${grade}` : `Khối ${grade}`, items })));
}

export async function yearList() {
  return db.select().from(S.schoolYears).orderBy(desc(S.schoolYears.fromYear));
}

export function groupByGrade<T extends { grade: number }>(items: T[]) {
  const m = new Map<number, T[]>();
  for (const it of items) (m.get(it.grade) ?? m.set(it.grade, []).get(it.grade)!).push(it);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
}

export function toInt(v: unknown): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}
