import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { forSchool, platformDb } from "@/db/platform";
import * as schema from "@/db/schema";
import { Role } from "./constants";
import { COOKIE, readToken, writeToken } from "./session";
import { currentSchool, siteOf } from "./tenant";

const MAX_AGE = 60 * 60 * 24 * 7; // 7 ngày
const SYSTEM_MAX_AGE = 60 * 60 * 12;

export type SessionUser = Omit<typeof schema.users.$inferSelect, "passwordHash">;

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 10);
}
export async function verifyPassword(pw: string, hash: string) {
  try {
    return await bcrypt.compare(pw, hash); // hỗ trợ cả $2a$ (Spring) lẫn $2b$
  } catch {
    return false;
  }
}

export async function createSession(schoolId: number, userId: number, pwStamp: string) {
  await writeToken(COOKIE.school, { sid: schoolId, uid: userId, ps: pwStamp }, MAX_AGE);
}

export async function destroySession() {
  (await cookies()).delete(COOKIE.school);
}

/** Dấu vân tay mật khẩu: đổi mật khẩu => mọi phiên cũ hết hiệu lực */
export const pwStamp = (hash: string) => hash.slice(-12);

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = await readToken(COOKIE.school);
  if (!token) return null;
  const school = await currentSchool(); // null nếu trường đã bị khóa; phiên của trường khác thì bỏ qua
  if (!school || school.id !== token.sid) return null;
  const u = await forSchool(school.id).query.users.findFirst({ where: eq(schema.users.id, Number(token.uid)) });
  if (!u || !u.isActive || pwStamp(u.passwordHash) !== token.ps) return null;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...rest } = u;
  return rest;
});

export const loginUrl = (next?: string) => (next && next !== "/" ? `/dang-nhap?next=${encodeURIComponent(next)}` : "/dang-nhap");

export async function requireUser(...roles: number[]): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect(loginUrl());
  if (roles.length && !roles.includes(u.role)) redirect("/khong-co-quyen");
  return u;
}

/**
 * Trang xem được khi đã đăng nhập, hoặc khi trường mở cho khách.
 * `details`: vi phạm, nội quy, phân công trực tuần, trường có thể tắt riêng với khách.
 */
export async function requireView(next?: string, details = false): Promise<{ school: schema.School; user: SessionUser | null }> {
  const [school, user] = await Promise.all([currentSchool(), getCurrentUser()]);
  if (!school) redirect("/chon-truong");
  if (!user && !(school.publicEnabled && (!details || school.publicDetails))) redirect(loginUrl(next));
  return { school, user };
}

/* ------------------------------------------------------------- Quản trị hệ thống */
export async function createSystemSession(id: number, stamp: string) {
  await writeToken(COOKIE.system, { uid: id, ps: stamp }, SYSTEM_MAX_AGE);
}
/** Trang quản trị hệ thống không mở trên tên miền con của các trường */
export const getSystemAdmin = cache(async () => {
  if ((await siteOf()).kind === "school") return null;
  const token = await readToken(COOKIE.system);
  if (!token) return null;
  const a = await platformDb.query.platformAdmins.findFirst({ where: eq(schema.platformAdmins.id, Number(token.uid)) });
  return a && pwStamp(a.passwordHash) === token.ps ? { id: a.id, username: a.username } : null;
});
export async function requireSystemAdmin() {
  const a = await getSystemAdmin();
  if (!a) redirect("/he-thong/dang-nhap");
  return a;
}

export const requireAdmin = () => requireUser(Role.ADMIN);
/** Trang mà quản trị phân hiệu cũng vào được; trang và thao tác phải tự giới hạn theo me.campusId */
export const requireAnyAdmin = () => requireUser(Role.ADMIN, Role.CAMPUS_ADMIN);

export function hasRole(u: SessionUser | null, ...roles: number[]) {
  return !!u && roles.includes(u.role);
}

// Giới hạn số lần đăng nhập sai (bộ nhớ trong tiến trình)
const attempts = new Map<string, { n: number; until: number }>();
export function loginBlocked(key: string) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
export function loginFailed(key: string) {
  const a = attempts.get(key);
  const n = a && a.until > Date.now() ? a.n + 1 : 1;
  attempts.set(key, { n, until: Date.now() + 10 * 60 * 1000 });
}
export function loginSucceeded(key: string) {
  attempts.delete(key);
}
