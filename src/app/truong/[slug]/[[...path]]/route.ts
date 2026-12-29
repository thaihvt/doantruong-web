import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { platformDb } from "@/db/platform";
import { schools } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { COOKIE, cookieOptions } from "@/lib/session";

/** Đường dẫn riêng của từng trường: /truong/<mã>[/xep-hang...]. Trường chưa mở công khai thì tới màn hình đăng nhập, chọn sẵn trường. */
export async function GET(req: NextRequest, ctx: RouteContext<"/truong/[slug]/[[...path]]">) {
  const { slug, path = [] } = await ctx.params;
  // Location tương đối để đúng địa chỉ khi web chạy sau proxy
  const go = (to: string) => new Response(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
  const target = `/${path.filter(Boolean).map(encodeURIComponent).join("/")}${req.nextUrl.search}`;

  // Đã đăng nhập thì luôn ở trong trường của tài khoản
  if (await getCurrentUser()) return go("/");
  const school = await platformDb.query.schools.findFirst({ where: and(eq(schools.slug, slug), eq(schools.isActive, true)) });
  if (!school) return go("/dang-nhap");
  if (!school.publicEnabled) return go(`/dang-nhap?${new URLSearchParams({ truong: school.slug, next: target })}`);
  const jar = await cookies();
  jar.delete(COOKIE.school); // phiên cũ đã hết hiệu lực, nếu có
  jar.set(COOKIE.guest, school.slug, cookieOptions());
  return go(target);
}
