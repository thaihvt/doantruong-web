import "server-only";
import { and, eq, inArray, or } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "./auth";
import { Role } from "./constants";
import { classAt, toInt } from "./queries";
import { ServiceError } from "./services/emulation";

export const isAdminRole = (me: SessionUser | null) => me?.role === Role.ADMIN || me?.role === Role.CAMPUS_ADMIN;

/** Người chỉ phụ trách một phân hiệu có được đụng tới dữ liệu của phân hiệu này không. Người của cả trường thì luôn được. */
export const inScope = (me: SessionUser, campusId: number | null) => !me.campusId || me.campusId === campusId;

/** Chức vụ gắn với một phân hiệu, hoặc cả trường nếu để trống (riêng quản trị phân hiệu thì bắt buộc có) */
export const CAMPUS_ROLES: number[] = [Role.CAMPUS_ADMIN, Role.TIMETABLE_MANAGER, Role.SUMMARY_GROUP];
export const CLASS_ROLES: number[] = [Role.RED_STAR, Role.MONITOR];
/** Chức vụ mà quản trị phân hiệu được tạo và quản lý; quản trị viên do quản trị chính tạo */
export const CAMPUS_STAFF: number[] = [Role.TIMETABLE_MANAGER, Role.SUMMARY_GROUP, ...CLASS_ROLES];

/** Điều kiện lọc các tài khoản mà người này quản lý */
export const accountsOf = (me: SessionUser) => (me.campusId ? and(
  inArray(schema.users.role, CAMPUS_STAFF), or(eq(schema.users.campusId, me.campusId), classAt(schema.users.classId, me.campusId)),
) : undefined);

export async function classInScope(me: SessionUser, classId: number) {
  if (!me.campusId) return true;
  const c = await db.query.classes.findFirst({ where: eq(schema.classes.id, classId) });
  return !!c && inScope(me, c.campusId);
}

/** Phân hiệu đang xem ở trang xếp hạng, phân công...: theo địa chỉ trang, mặc định là nơi người xem phụ trách */
export function viewCampus(param: unknown, campuses: { id: number }[], me: SessionUser | null) {
  if (param == null) return me?.campusId ?? null;
  return campuses.find((c) => c.id === toInt(param))?.id ?? null;
}

/**
 * Phân hiệu mà thao tác này áp dụng, null là cơ sở chính.
 * Người phụ trách một phân hiệu luôn ở phân hiệu của mình, bất kể form hay địa chỉ trang gửi lên gì.
 */
export async function pickCampus(me: SessionUser, requested: unknown) {
  const id = me.campusId ?? toInt(requested);
  if (!id) return null;
  const campus = await db.query.campuses.findFirst({ where: eq(schema.campuses.id, id) });
  if (!campus) throw new ServiceError("Phân hiệu không tồn tại.");
  return campus;
}
