import "server-only";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { campusIs, classAt, classNameMap } from "./queries";

const S = schema;
export type Level = "tuan" | "thang" | "hoc-ky" | "nam";
export const LEVELS: { key: Level; label: string }[] = [
  { key: "tuan", label: "Tuần" }, { key: "thang", label: "Tháng" }, { key: "hoc-ky", label: "Học kỳ" }, { key: "nam", label: "Năm học" },
];

export async function periodsOf(level: Level, yearId: number, campusId: number | null) {
  if (level === "tuan") return (await db.select().from(S.weeks).where(and(eq(S.weeks.yearId, yearId), campusIs(S.weeks.campusId, campusId))).orderBy(desc(S.weeks.week))).map((w) => ({ id: w.id, label: `Tuần ${w.week}` }));
  if (level === "thang") return (await db.select().from(S.months).where(and(eq(S.months.yearId, yearId), campusIs(S.months.campusId, campusId))).orderBy(desc(S.months.createdAt))).map((m) => ({ id: m.id, label: `Tháng ${m.month}` }));
  if (level === "hoc-ky") return (await db.select().from(S.semesters).where(and(eq(S.semesters.yearId, yearId), campusIs(S.semesters.campusId, campusId))).orderBy(desc(S.semesters.semester))).map((s) => ({ id: s.id, label: `Học kỳ ${s.semester}` }));
  return [{ id: yearId, label: "Cả năm" }];
}

export type RankRow = { rank: number; className: string; classId: number; cols: number[]; total: number };

export async function rankTable(level: Level, id: number, campusId: number | null): Promise<{ headers: string[]; rows: RankRow[] }> {
  const names = await classNameMap();
  if (level === "tuan") {
    const rows = await db.select().from(S.rankWeeks).where(eq(S.rankWeeks.weekId, id)).orderBy(asc(S.rankWeeks.rank));
    return {
      headers: ["Nề nếp", "Học tập", "Phong trào", "Lao động"],
      rows: rows.map((r) => ({ rank: r.rank, classId: r.classId, className: names.get(r.classId) ?? "", cols: [r.emulationGrade, r.learningGrade, r.movementGrade, r.laborGrade], total: r.totalGrade })),
    };
  }
  const table = level === "thang" ? S.rankMonths : level === "hoc-ky" ? S.rankSemesters : S.rankYears;
  const key = level === "thang" ? S.rankMonths.monthId : level === "hoc-ky" ? S.rankSemesters.semesterId : S.rankYears.yearId;
  const rows = await db.select().from(table)
    // Xếp hạng năm lưu theo năm học chung, nên lọc theo lớp của từng phân hiệu
    .where(and(eq(key, id), level === "nam" ? classAt(table.classId, campusId) : undefined)).orderBy(asc(table.rank));
  const child = level === "thang" ? "tuần" : level === "hoc-ky" ? "tháng" : "học kỳ";
  return {
    headers: [`Tổng hạng ${child}`],
    rows: rows.map((r) => ({ rank: r.rank, classId: r.classId, className: names.get(r.classId) ?? "", cols: [r.totalRank], total: r.totalGrade })),
  };
}

/** Lịch sử chỉnh sửa của một kỳ xếp hạng (web cũ có nút "Lịch sử chỉnh sửa" trên trang xếp hạng) */
export async function periodHistory(level: Level, id: number) {
  const t = level === "tuan" ? S.weeks : level === "thang" ? S.months : level === "hoc-ky" ? S.semesters : S.schoolYears;
  const [r] = await db.select({ h: t.history }).from(t).where(eq(t.id, id));
  return r?.h ?? "";
}
