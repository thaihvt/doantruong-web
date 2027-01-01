import "server-only";
import { and, desc, eq, gt, isNotNull, lte, max, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { Role } from "../constants";
import { isoWeekday, nowTime, today } from "../dates";
import type { SessionUser } from "../auth";
import { classAt } from "../queries";

const { redStarAssignments: rsa, violationRecords: vr, enteringTimes: et } = schema;

export class ServiceError extends Error {}

export const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;

export function addHistory(history: string, text: string, day = today()) {
  const [y, m, d] = day.split("-");
  const line = `${d}/${m}/${y}: ${text}`;
  return history ? `${history}\n${line}` : line;
}

/** Ngày phân công gần nhất (<= day) của một lớp */
async function latestAssignmentDateForClass(classId: number, day: string) {
  const [r] = await db.select({ m: max(rsa.fromDate) }).from(rsa).where(and(eq(rsa.classId, classId), lte(rsa.fromDate, day)));
  return r?.m ?? null;
}

/** Sao đỏ `userId` có được chấm lớp `classId` vào ngày `day` không */
export async function redStarCanGrade(userId: number, classId: number, day: string) {
  const latest = await latestAssignmentDateForClass(classId, day);
  if (!latest) return false;
  const row = await db.query.redStarAssignments.findFirst({
    where: and(eq(rsa.classId, classId), eq(rsa.fromDate, latest), eq(rsa.redStarId, userId)),
  });
  return !!row;
}

/** Lớp Sao đỏ được phân công chấm vào ngày `day` */
export async function redStarClassOn(userId: number, day: string) {
  const a = await db.query.redStarAssignments.findFirst({
    where: and(eq(rsa.redStarId, userId), lte(rsa.fromDate, day)),
    orderBy: desc(rsa.fromDate),
  });
  if (!a) return null;
  return (await redStarCanGrade(userId, a.classId, day)) ? a.classId : null;
}

/** Ngày gần nhất đã xếp hạng, tính riêng từng phân hiệu */
export async function biggestRankedDate(campusId: number | null) {
  const [r] = await db.select({ m: max(vr.date) }).from(vr).where(and(isNotNull(vr.weekId), eq(vr.isActive, true), classAt(vr.classId, campusId)));
  return r?.m ?? null;
}

export async function dateOpenForEntry(day: string, campusId: number | null) {
  if (day > today()) return false;
  const ranked = await biggestRankedDate(campusId);
  return !ranked || day > ranked;
}

export async function withinEnteringTime(role: number, day: string) {
  const t = nowTime();
  const rows = await db.select({ id: et.id }).from(et)
    .where(and(eq(et.role, role), eq(et.day, isoWeekday(day)), lte(et.startTime, t), sql`${et.endTime} >= ${t}`)).limit(1);
  return rows.length > 0;
}

/** Trả về null nếu được phép thêm/sửa lỗi cho lớp vào ngày, ngược lại là câu báo lỗi */
export async function checkCanGrade(user: SessionUser, classId: number, day: string): Promise<string | null> {
  if (day > today()) return "Bạn không thể chấm điểm ngày ở tương lai.";
  const cls = await db.query.classes.findFirst({ where: eq(schema.classes.id, classId) });
  if (!cls) return "Lớp không tồn tại.";
  if (user.campusId && user.campusId !== cls.campusId) return "Lớp này không thuộc phân hiệu bạn phụ trách.";
  if (user.role === Role.ADMIN || user.role === Role.CAMPUS_ADMIN) {
    return (await dateOpenForEntry(day, cls.campusId)) ? null : "Điểm thi đua của lớp vào ngày này đã được xếp hạng.";
  }
  if (user.role === Role.SUMMARY_GROUP) {
    if (!(await dateOpenForEntry(day, cls.campusId))) return "Điểm thi đua của lớp vào ngày này đã được xếp hạng.";
    if (!(await withinEnteringTime(user.role, day))) return "Đã quá thời gian để thêm/chỉnh sửa lỗi.";
    return null;
  }
  if (user.role === Role.RED_STAR) {
    if (day !== today()) return "Sao đỏ chỉ được chấm trong ngày hôm nay.";
    if (!(await redStarCanGrade(user.id, classId, day))) return "Bạn không có quyền thêm/chỉnh sửa với lớp này.";
    if (!(await withinEnteringTime(user.role, day))) return "Đã quá thời gian để thêm/chỉnh sửa lỗi.";
    return null;
  }
  return "Bạn không có quyền thêm/chỉnh sửa lỗi.";
}

export async function canRequestChange(user: SessionUser, record: typeof vr.$inferSelect) {
  if (record.weekId) return "Ngày này đã được xếp hạng.";
  if (user.role !== Role.MONITOR || user.classId !== record.classId) return "Chỉ lớp trưởng của lớp mới được gửi yêu cầu thay đổi.";
  if (record.date !== today()) return "Bạn chỉ có thể yêu cầu thay đổi trong ngày hôm nay.";
  return null;
}

export async function yearIdForDate(day: string) {
  const y = await db.query.schoolYears.findFirst({
    where: and(lte(schema.schoolYears.fromDate, day), sql`${schema.schoolYears.toDate} >= ${day}`),
  });
  return y?.id ?? null;
}

/** Các ngày đã có vi phạm nhưng chưa thuộc tuần nào (sau ngày xếp hạng gần nhất) */
export async function unrankedDates(campusId: number | null) {
  const ranked = await biggestRankedDate(campusId);
  const rows = await db.selectDistinct({ d: vr.date }).from(vr)
    .where(and(sql`${vr.weekId} is null`, eq(vr.isActive, true), classAt(vr.classId, campusId), ranked ? gt(vr.date, ranked) : undefined))
    .orderBy(vr.date);
  return rows.map((r) => r.d);
}
