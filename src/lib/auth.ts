import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtVerify, SignJWT } from "jose";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { Role } from "./constants";

const COOKIE = "dt_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 ngày

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET phải dài ít nhất 32 ký tự");
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-please!!");
  }
  return new TextEncoder().encode(s);
}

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

export async function createSession(userId: number, pwStamp: string) {
  const token = await new SignJWT({ uid: userId, ps: pwStamp })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Dấu vân tay mật khẩu: đổi mật khẩu => mọi phiên cũ hết hiệu lực */
export const pwStamp = (hash: string) => hash.slice(-12);

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = Number(payload.uid);
    const u = await db.query.users.findFirst({ where: eq(schema.users.id, uid) });
    if (!u || !u.isActive || pwStamp(u.passwordHash) !== payload.ps) return null;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash, ...rest } = u;
    return rest;
  } catch {
    return null;
  }
});

export async function requireUser(...roles: number[]): Promise<SessionUser> {
  const u = await getCurrentUser();
  if (!u) redirect("/dang-nhap");
  if (roles.length && !roles.includes(u.role)) redirect("/khong-co-quyen");
  return u;
}

export const requireAdmin = () => requireUser(Role.ADMIN);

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
