import "server-only";
import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

const S = schema;

export async function classList(activeOnly = true) {
  const rows = await db.select({
    id: S.classes.id, grade: S.classes.grade, identifier: S.classes.identifier, isActive: S.classes.isActive,
    giftedClassId: S.classes.giftedClassId, gifted: S.giftedClasses.name,
  }).from(S.classes).innerJoin(S.giftedClasses, eq(S.classes.giftedClassId, S.giftedClasses.id))
    .where(activeOnly ? eq(S.classes.isActive, true) : undefined)
    .orderBy(asc(S.classes.grade), asc(S.giftedClasses.name));
  return rows.map((r) => ({ ...r, name: `${r.grade} ${r.gifted}` }));
}
export type ClassItem = Awaited<ReturnType<typeof classList>>[number];

export async function classNameMap() {
  return new Map((await classList(false)).map((c) => [c.id, c.name]));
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
