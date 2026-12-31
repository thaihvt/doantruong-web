"use server";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, sql } from "drizzle-orm";
import { forSchool, platformDb } from "@/db/platform";
import { platformAdmins, schools, users } from "@/db/schema";
import {
  createSystemSession, getSystemAdmin, hashPassword, loginBlocked, loginFailed, loginSucceeded, pwStamp, verifyPassword,
} from "@/lib/auth";
import { Role } from "@/lib/constants";
import { toInt } from "@/lib/queries";
import { COOKIE } from "@/lib/session";
import { parseSchoolForm } from "@/lib/school-form";
import { randomPassword } from "@/lib/services/accounts";
import { RESERVED_SLUGS, schoolUrl, siteOf } from "@/lib/tenant";
import type { ActionState } from "@/components/ActionForm";

const str = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
const EXPIRED: ActionState = { error: "Phiên quản trị hệ thống đã hết hạn, hãy đăng nhập lại." };
const done = (ok: string): ActionState => {
  revalidatePath("/he-thong");
  return { ok, at: Date.now() };
};

export async function systemLoginAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if ((await siteOf()).kind === "school") return EXPIRED;
  const username = str(fd, "username", 50).toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!username || !password) return { error: "Hãy nhập tên đăng nhập và mật khẩu." };
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const key = `he-thong|${ip}|${username}`;
  if (loginBlocked(key)) return { error: "Bạn đã nhập sai quá nhiều lần. Hãy thử lại sau 10 phút." };
  const a = await platformDb.query.platformAdmins.findFirst({ where: sql`lower(${platformAdmins.username}) = ${username}` });
  if (!a || !(await verifyPassword(password, a.passwordHash))) {
    loginFailed(key);
    return { error: "Tên đăng nhập hoặc mật khẩu không đúng." };
  }
  loginSucceeded(key);
  await createSystemSession(a.id, pwStamp(a.passwordHash));
  redirect("/he-thong");
}

export async function systemLogoutAction() {
  (await cookies()).delete(COOKIE.system);
  redirect("/he-thong/dang-nhap");
}

async function checkSlug(slug: string, ownId?: number) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return "Tên miền con chỉ gồm chữ thường không dấu, số và dấu gạch ngang, ví dụ: le-loi.";
  if (RESERVED_SLUGS.has(slug)) return `"${slug}" dành riêng cho nền tảng, hãy chọn tên khác.`;
  const used = await platformDb.query.schools.findFirst({ where: eq(schools.slug, slug) });
  return used && used.id !== ownId ? "Tên miền con này đã được dùng." : null;
}

/** Tạo trường cùng tài khoản quản trị đầu tiên. Trường mới không có dữ liệu nào khác. */
export async function createSchoolAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await getSystemAdmin())) return EXPIRED;
  const slug = str(fd, "slug", 40).toLowerCase();
  const username = str(fd, "username", 50) || "admin";
  const { error, values } = parseSchoolForm(fd);
  if (error !== null) return { error };
  const slugError = await checkSlug(slug);
  if (slugError) return { error: slugError };
  if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) return { error: "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu _ . - (3–50 ký tự)." };
  const password = randomPassword();
  const passwordHash = await hashPassword(password);
  const [school] = await platformDb.insert(schools).values({ ...values, slug }).returning();
  try {
    await forSchool(school.id).insert(users).values({ username, passwordHash, role: Role.ADMIN });
  } catch (e) {
    console.error(e);
    await platformDb.delete(schools).where(eq(schools.id, school.id));
    return { error: "Không tạo được tài khoản quản trị nên trường chưa được thêm. Hãy thử lại." };
  }
  return done(`Đã thêm ${values.name}. Hãy ghi lại, mật khẩu chỉ hiện một lần:\nĐịa chỉ: ${await schoolUrl(slug)}\nTên đăng nhập: ${username}\nMật khẩu: ${password}`);
}

export async function updateSchoolAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await getSystemAdmin())) return EXPIRED;
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Trường không tồn tại." };
  const slug = str(fd, "slug", 40).toLowerCase();
  const { error, values } = parseSchoolForm(fd);
  if (error !== null) return { error };
  const slugError = await checkSlug(slug, id);
  if (slugError) return { error: slugError };
  await platformDb.update(schools).set({ ...values, slug }).where(eq(schools.id, id));
  revalidatePath("/", "layout");
  return { ok: "Đã lưu thông tin trường.", at: Date.now() };
}

export async function toggleSchoolAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await getSystemAdmin())) return EXPIRED;
  const id = toInt(fd.get("id"));
  const s = id ? await platformDb.query.schools.findFirst({ where: eq(schools.id, id) }) : null;
  if (!s) return { error: "Trường không tồn tại." };
  await platformDb.update(schools).set({ isActive: !s.isActive }).where(eq(schools.id, s.id));
  return done(s.isActive ? "Đã khóa trường." : "Đã mở lại trường.");
}

/** Cấp lại mật khẩu cho quản trị viên lâu nhất còn hoạt động của trường */
export async function resetSchoolAdminAction(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!(await getSystemAdmin())) return EXPIRED;
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Thiếu trường." };
  const sdb = forSchool(id);
  const admin = await sdb.query.users.findFirst({ where: and(eq(users.role, Role.ADMIN), eq(users.isActive, true)), orderBy: asc(users.id) });
  if (!admin) return { error: "Trường này không có quản trị viên nào đang hoạt động." };
  const password = randomPassword();
  await sdb.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, admin.id));
  return { ok: `Mật khẩu mới của ${admin.username}: ${password}`, at: Date.now() };
}
