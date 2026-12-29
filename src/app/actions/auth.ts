"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { forSchool, platformDb } from "@/db/platform";
import {
  createSession, destroySession, getCurrentUser, hashPassword, loginBlocked, loginFailed, loginSucceeded, pwStamp, verifyPassword,
} from "@/lib/auth";
import { COOKIE, cookieOptions } from "@/lib/session";
import type { ActionState } from "@/components/ActionForm";

export async function loginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const slug = String(fd.get("school") ?? "").trim();
  const username = String(fd.get("username") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const next = String(fd.get("next") ?? "/");
  if (!slug) return { error: "Hãy chọn trường của bạn trong danh sách." };
  if (!username) return { error: "Hãy nhập tên đăng nhập." };
  if (!password) return { error: "Hãy nhập mật khẩu." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `${ip}:${slug}:${username.toLowerCase()}`;
  if (loginBlocked(key)) return { error: "Bạn đã nhập sai quá nhiều lần. Hãy thử lại sau 10 phút." };

  const school = await platformDb.query.schools.findFirst({ where: and(eq(schema.schools.slug, slug), eq(schema.schools.isActive, true)) });
  if (!school) return { error: "Trường này không tồn tại hoặc đang tạm khóa." };
  const u = await forSchool(school.id).query.users.findFirst({ where: sql`lower(${schema.users.username}) = ${username.toLowerCase()}` });
  if (!u || !(await verifyPassword(password, u.passwordHash))) {
    loginFailed(key);
    return { error: "Tên đăng nhập hoặc mật khẩu không đúng." };
  }
  if (!u.isActive) return { error: "Tài khoản này đã bị khóa." };
  loginSucceeded(key);
  await createSession(school.id, u.id, pwStamp(u.passwordHash));
  const jar = await cookies();
  jar.set(COOKIE.lastSchool, school.slug, { ...cookieOptions(), maxAge: 60 * 60 * 24 * 365 });
  jar.delete(COOKIE.guest);
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logoutAction() {
  await destroySession();
  redirect("/dang-nhap");
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Bạn chưa đăng nhập." };
  const oldPw = String(fd.get("old") ?? "");
  const newPw = String(fd.get("new") ?? "");
  const again = String(fd.get("again") ?? "");
  if (newPw.length < 6) return { error: "Mật khẩu mới phải có ít nhất 6 ký tự." };
  if (newPw !== again) return { error: "Mật khẩu nhập lại không khớp." };
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  if (!u || !(await verifyPassword(oldPw, u.passwordHash))) return { error: "Mật khẩu hiện tại không đúng." };
  const hash = await hashPassword(newPw);
  await db.update(schema.users).set({ passwordHash: hash }).where(eq(schema.users.id, me.id));
  await createSession(me.schoolId, me.id, pwStamp(hash));
  return { ok: "Đã đổi mật khẩu.", at: Date.now() };
}

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Bạn chưa đăng nhập." };
  const fullName = String(fd.get("fullName") ?? "").trim().slice(0, 100);
  const phone = String(fd.get("phone") ?? "").trim().slice(0, 20);
  const email = String(fd.get("email") ?? "").trim().slice(0, 100);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Email không hợp lệ." };
  await db.update(schema.users).set({ fullName, phone, email }).where(eq(schema.users.id, me.id));
  return { ok: "Đã lưu thông tin.", at: Date.now() };
}
