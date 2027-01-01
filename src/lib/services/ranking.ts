import "server-only";
import { and, eq, inArray, isNull, ne, notInArray, sum } from "drizzle-orm";
import { db, schema, type Tx } from "@/db";
import { campusIs, classAt } from "../queries";
import { RequestStatus } from "../constants";
import type { SessionUser } from "../auth";
import { inScope } from "../campus";
import { fmtDate, today } from "../dates";
import { requireSchool } from "../tenant";
import { addHistory, r2, ServiceError } from "./emulation";

const S = schema;

/** Xếp hạng kiểu thi đấu (1, 1, 3...) theo điểm giảm dần */
export function competitionRank<T extends { rank: number }>(items: T[], score: (x: T) => number) {
  items.sort((a, b) => score(b) - score(a));
  let prev: number | null = null;
  let rank = 0;
  items.forEach((it, i) => {
    const v = r2(score(it));
    if (v !== prev) {
      rank = i + 1;
      prev = v;
    }
    it.rank = rank;
  });
  return items;
}

/* Mỗi phân hiệu xếp hạng riêng; campusId = null là cơ sở chính, hoặc cả trường nếu trường không có phân hiệu. */

async function activeClassIds(tx: Tx, campusId: number | null) {
  return (await tx.select({ id: S.classes.id }).from(S.classes).where(and(eq(S.classes.isActive, true), campusIs(S.classes.campusId, campusId)))).map((c) => c.id);
}

/* ------------------------------------------------------------------ TUẦN */
export async function saveRankWeek(opts: { yearId: number; weekNo: number; dates: string[]; campusId: number | null; username: string; weekId?: number }) {
  const { yearId, weekNo, dates, campusId, username, weekId } = opts;
  if (!dates.length) throw new ServiceError("Hãy chọn ít nhất một ngày.");
  const school = await requireSchool();
  return db.transaction(async (tx) => {
    const dup = await tx.query.weeks.findFirst({
      where: and(eq(S.weeks.yearId, yearId), eq(S.weeks.week, weekNo), campusIs(S.weeks.campusId, campusId), weekId ? ne(S.weeks.id, weekId) : undefined),
    });
    if (dup) throw new ServiceError("Tên tuần trong năm học đã tồn tại.");

    const pending = await tx.select({ date: S.violationRecords.date }).from(S.changeRequests)
      .innerJoin(S.violationRecords, eq(S.changeRequests.recordId, S.violationRecords.id))
      .where(and(eq(S.changeRequests.status, RequestStatus.PENDING), inArray(S.violationRecords.date, dates), classAt(S.violationRecords.classId, campusId)))
      .orderBy(S.violationRecords.date).limit(1);
    if (pending.length) {
      throw new ServiceError(`Ngày ${fmtDate(pending[0].date)} vẫn còn yêu cầu thay đổi chưa được xử lý, không thể tạo xếp hạng.`);
    }

    let id: number;
    const oldExtra = new Map<number, typeof S.rankWeeks.$inferSelect>();
    if (!weekId) {
      const [w] = await tx.insert(S.weeks).values({ yearId, campusId, week: weekNo, history: addHistory("", `${username} tạo`) }).returning();
      id = w.id;
    } else {
      const w = await tx.query.weeks.findFirst({ where: eq(S.weeks.id, weekId) });
      if (!w || w.campusId !== campusId) throw new ServiceError("Tuần không tồn tại.");
      if (w.monthId) throw new ServiceError("Bạn không thể sửa tuần đã được xếp hạng ở tháng.");
      id = w.id;
      await tx.update(S.weeks).set({ week: weekNo, history: addHistory(w.history, `${username} sửa`) }).where(eq(S.weeks.id, id));
      for (const r of await tx.select().from(S.rankWeeks).where(eq(S.rankWeeks.weekId, id))) oldExtra.set(r.classId, r);
      await tx.update(S.violationRecords).set({ weekId: null })
        .where(and(eq(S.violationRecords.weekId, id), notInArray(S.violationRecords.date, dates)));
      await tx.delete(S.rankWeeks).where(eq(S.rankWeeks.weekId, id));
    }

    await tx.update(S.violationRecords).set({ weekId: id })
      .where(and(inArray(S.violationRecords.date, dates), eq(S.violationRecords.isActive, true), classAt(S.violationRecords.classId, campusId)));

    const [{ base }] = await tx.select({ base: sum(S.violationTypes.totalGrade) }).from(S.violationTypes)
      .where(eq(S.violationTypes.isActive, true));
    const baseGrade = Number(base ?? 0);
    const subtract = new Map<number, number>();
    const recs = await tx.select({ classId: S.violationRecords.classId, q: S.violationRecords.quantity, g: S.violations.subtractGrade })
      .from(S.violationRecords).innerJoin(S.violations, eq(S.violationRecords.violationId, S.violations.id))
      .where(and(eq(S.violationRecords.weekId, id), eq(S.violationRecords.isActive, true)));
    for (const r of recs) subtract.set(r.classId, (subtract.get(r.classId) ?? 0) + r.q * r.g);

    const rows = (await activeClassIds(tx, campusId)).map((classId) => {
      const prev = oldExtra.get(classId);
      const learningGrade = prev?.learningGrade ?? school.maxLearning;
      const movementGrade = prev?.movementGrade ?? school.maxMovement;
      const laborGrade = prev?.laborGrade ?? school.maxLabor;
      const emulationGrade = r2(baseGrade - (subtract.get(classId) ?? 0));
      return {
        weekId: id, classId, emulationGrade, learningGrade, movementGrade, laborGrade,
        totalGrade: r2(emulationGrade + learningGrade + movementGrade + laborGrade), rank: 0,
      };
    });
    competitionRank(rows, (r) => r.totalGrade);
    if (rows.length) await tx.insert(S.rankWeeks).values(rows);
    return id;
  });
}

export async function updateWeekScores(me: SessionUser, weekId: number, data: Map<number, [number, number, number]>) {
  const { maxLearning, maxMovement, maxLabor } = await requireSchool();
  return db.transaction(async (tx) => {
    const w = await tx.query.weeks.findFirst({ where: eq(S.weeks.id, weekId) });
    if (!w || !inScope(me, w.campusId)) throw new ServiceError("Tuần không tồn tại.");
    if (w.monthId) throw new ServiceError("Bạn không thể sửa tuần đã được xếp hạng ở tháng.");
    const rows = await tx.select().from(S.rankWeeks).where(eq(S.rankWeeks.weekId, weekId));
    for (const r of rows) {
      const v = data.get(r.classId);
      if (!v) continue;
      const [l, m, b] = v;
      if (!(l >= 0 && l <= maxLearning)) throw new ServiceError(`Điểm học tập phải từ 0 đến ${maxLearning}.`);
      if (!(m >= 0 && m <= maxMovement)) throw new ServiceError(`Điểm phong trào phải từ 0 đến ${maxMovement}.`);
      if (!(b >= 0 && b <= maxLabor)) throw new ServiceError(`Điểm lao động phải từ 0 đến ${maxLabor}.`);
      r.learningGrade = r2(l);
      r.movementGrade = r2(m);
      r.laborGrade = r2(b);
      r.totalGrade = r2(r.emulationGrade + r.learningGrade + r.movementGrade + r.laborGrade);
    }
    competitionRank(rows, (r) => r.totalGrade);
    for (const r of rows) {
      await tx.update(S.rankWeeks).set({
        learningGrade: r.learningGrade, movementGrade: r.movementGrade, laborGrade: r.laborGrade, totalGrade: r.totalGrade, rank: r.rank,
      }).where(eq(S.rankWeeks.id, r.id));
    }
  });
}

/* ------------------------------------------------------------------ Gộp cấp */
function aggregate(children: { classId: number; totalGrade: number; rank: number }[], classIds: number[]) {
  const g = new Map<number, number>();
  const rk = new Map<number, number>();
  for (const c of children) {
    g.set(c.classId, (g.get(c.classId) ?? 0) + c.totalGrade);
    rk.set(c.classId, (rk.get(c.classId) ?? 0) + c.rank);
  }
  const rows = classIds.map((classId) => ({ classId, totalGrade: r2(g.get(classId) ?? 0), totalRank: rk.get(classId) ?? 0, rank: 0 }));
  return competitionRank(rows, (r) => r.totalGrade);
}

export async function saveRankMonth(opts: { yearId: number; monthNo: number; weekIds: number[]; campusId: number | null; username: string; monthId?: number }) {
  const { yearId, monthNo, weekIds, campusId, username, monthId } = opts;
  if (!weekIds.length) throw new ServiceError("Hãy chọn ít nhất một tuần.");
  return db.transaction(async (tx) => {
    const dup = await tx.query.months.findFirst({
      where: and(eq(S.months.yearId, yearId), eq(S.months.month, monthNo), campusIs(S.months.campusId, campusId), monthId ? ne(S.months.id, monthId) : undefined),
    });
    if (dup) throw new ServiceError("Tên tháng trong năm học đã tồn tại.");
    let id: number;
    if (!monthId) {
      [{ id }] = await tx.insert(S.months).values({ yearId, campusId, month: monthNo, history: addHistory("", `${username} tạo`) }).returning({ id: S.months.id });
    } else {
      const m = await tx.query.months.findFirst({ where: eq(S.months.id, monthId) });
      if (!m || m.campusId !== campusId) throw new ServiceError("Tháng không tồn tại.");
      if (m.semesterId) throw new ServiceError("Bạn không thể sửa tháng đã được xếp hạng ở học kỳ.");
      id = m.id;
      await tx.update(S.months).set({ month: monthNo, history: addHistory(m.history, `${username} sửa`) }).where(eq(S.months.id, id));
      await tx.update(S.weeks).set({ monthId: null }).where(and(eq(S.weeks.monthId, id), notInArray(S.weeks.id, weekIds)));
      await tx.delete(S.rankMonths).where(eq(S.rankMonths.monthId, id));
    }
    await tx.update(S.weeks).set({ monthId: id }).where(and(inArray(S.weeks.id, weekIds), eq(S.weeks.yearId, yearId), campusIs(S.weeks.campusId, campusId)));
    const children = await tx.select({ classId: S.rankWeeks.classId, totalGrade: S.rankWeeks.totalGrade, rank: S.rankWeeks.rank })
      .from(S.rankWeeks).innerJoin(S.weeks, eq(S.rankWeeks.weekId, S.weeks.id)).where(eq(S.weeks.monthId, id));
    const rows = aggregate(children, await activeClassIds(tx, campusId)).map((r) => ({ ...r, monthId: id }));
    if (rows.length) await tx.insert(S.rankMonths).values(rows);
    return id;
  });
}

export async function saveRankSemester(opts: { yearId: number; semesterNo: number; monthIds: number[]; campusId: number | null; username: string; semesterId?: number }) {
  const { yearId, semesterNo, monthIds, campusId, username, semesterId } = opts;
  if (!monthIds.length) throw new ServiceError("Hãy chọn ít nhất một tháng.");
  return db.transaction(async (tx) => {
    const dup = await tx.query.semesters.findFirst({
      where: and(eq(S.semesters.yearId, yearId), eq(S.semesters.semester, semesterNo), campusIs(S.semesters.campusId, campusId), semesterId ? ne(S.semesters.id, semesterId) : undefined),
    });
    if (dup) throw new ServiceError("Học kỳ này đã tồn tại trong năm học.");
    let id: number;
    if (!semesterId) {
      [{ id }] = await tx.insert(S.semesters).values({ yearId, campusId, semester: semesterNo, history: addHistory("", `${username} tạo`) }).returning({ id: S.semesters.id });
    } else {
      const s = await tx.query.semesters.findFirst({ where: eq(S.semesters.id, semesterId) });
      if (!s || s.campusId !== campusId) throw new ServiceError("Học kỳ không tồn tại.");
      if (s.rankedInYear) throw new ServiceError("Bạn không thể sửa học kỳ đã được xếp hạng ở năm học.");
      id = s.id;
      await tx.update(S.semesters).set({ semester: semesterNo, history: addHistory(s.history, `${username} sửa`) }).where(eq(S.semesters.id, id));
      await tx.update(S.months).set({ semesterId: null }).where(and(eq(S.months.semesterId, id), notInArray(S.months.id, monthIds)));
      await tx.delete(S.rankSemesters).where(eq(S.rankSemesters.semesterId, id));
    }
    await tx.update(S.months).set({ semesterId: id }).where(and(inArray(S.months.id, monthIds), eq(S.months.yearId, yearId), campusIs(S.months.campusId, campusId)));
    const children = await tx.select({ classId: S.rankMonths.classId, totalGrade: S.rankMonths.totalGrade, rank: S.rankMonths.rank })
      .from(S.rankMonths).innerJoin(S.months, eq(S.rankMonths.monthId, S.months.id)).where(eq(S.months.semesterId, id));
    const rows = aggregate(children, await activeClassIds(tx, campusId)).map((r) => ({ ...r, semesterId: id }));
    if (rows.length) await tx.insert(S.rankSemesters).values(rows);
    return id;
  });
}

export async function saveRankYear(opts: { yearId: number; semesterIds: number[]; campus: { id: number; name: string } | null; username: string }) {
  const { yearId, semesterIds, campus, username } = opts;
  const campusId = campus?.id ?? null;
  if (!semesterIds.length) throw new ServiceError("Hãy chọn ít nhất một học kỳ.");
  return db.transaction(async (tx) => {
    const y = await tx.query.schoolYears.findFirst({ where: eq(S.schoolYears.id, yearId) });
    if (!y) throw new ServiceError("Năm học không tồn tại.");
    await tx.delete(S.rankYears).where(and(eq(S.rankYears.yearId, yearId), classAt(S.rankYears.classId, campusId)));
    await tx.update(S.semesters).set({ rankedInYear: false }).where(and(eq(S.semesters.yearId, yearId), campusIs(S.semesters.campusId, campusId)));
    await tx.update(S.semesters).set({ rankedInYear: true }).where(and(inArray(S.semesters.id, semesterIds), eq(S.semesters.yearId, yearId), campusIs(S.semesters.campusId, campusId)));
    const children = await tx.select({ classId: S.rankSemesters.classId, totalGrade: S.rankSemesters.totalGrade, rank: S.rankSemesters.rank })
      .from(S.rankSemesters).innerJoin(S.semesters, eq(S.rankSemesters.semesterId, S.semesters.id))
      .where(and(inArray(S.semesters.id, semesterIds), eq(S.semesters.yearId, yearId), campusIs(S.semesters.campusId, campusId)));
    const rows = aggregate(children, await activeClassIds(tx, campusId)).map((r) => ({ ...r, yearId }));
    if (rows.length) await tx.insert(S.rankYears).values(rows);
    await tx.update(S.schoolYears).set({ rankedAt: today(), history: addHistory(y.history, `${username} xếp hạng năm${campus ? ` ${campus.name}` : ""}`) })
      .where(eq(S.schoolYears.id, yearId));
  });
}

/** Xóa xếp hạng (chỉ khi chưa được gộp lên cấp trên) */
export async function deleteRank(me: SessionUser, level: "week" | "month" | "semester", id: number) {
  return db.transaction(async (tx) => {
    if (level === "week") {
      const w = await tx.query.weeks.findFirst({ where: eq(S.weeks.id, id) });
      if (!w || !inScope(me, w.campusId) || w.monthId) throw new ServiceError("Không thể xóa tuần đã được xếp hạng ở tháng.");
      await tx.update(S.violationRecords).set({ weekId: null }).where(eq(S.violationRecords.weekId, id));
      await tx.delete(S.weeks).where(eq(S.weeks.id, id));
    } else if (level === "month") {
      const m = await tx.query.months.findFirst({ where: eq(S.months.id, id) });
      if (!m || !inScope(me, m.campusId) || m.semesterId) throw new ServiceError("Không thể xóa tháng đã được xếp hạng ở học kỳ.");
      await tx.update(S.weeks).set({ monthId: null }).where(eq(S.weeks.monthId, id));
      await tx.delete(S.months).where(eq(S.months.id, id));
    } else {
      const s = await tx.query.semesters.findFirst({ where: eq(S.semesters.id, id) });
      if (!s || !inScope(me, s.campusId) || s.rankedInYear) throw new ServiceError("Không thể xóa học kỳ đã được xếp hạng ở năm học.");
      await tx.update(S.months).set({ semesterId: null }).where(eq(S.months.semesterId, id));
      await tx.delete(S.semesters).where(eq(S.semesters.id, id));
    }
  });
}

export async function unrankedWeeks(yearId: number, campusId: number | null) {
  return db.select().from(S.weeks).where(and(eq(S.weeks.yearId, yearId), campusIs(S.weeks.campusId, campusId), isNull(S.weeks.monthId))).orderBy(S.weeks.week);
}
export async function unrankedMonths(yearId: number, campusId: number | null) {
  return db.select().from(S.months).where(and(eq(S.months.yearId, yearId), campusIs(S.months.campusId, campusId), isNull(S.months.semesterId))).orderBy(S.months.createdAt);
}
