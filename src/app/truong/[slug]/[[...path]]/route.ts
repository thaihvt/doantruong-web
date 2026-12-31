import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { platformDb } from "@/db/platform";
import { schools } from "@/db/schema";
import { COOKIE, cookieOptions } from "@/lib/session";
import { schoolUrl, siteOf } from "@/lib/tenant";

/**
 * /truong/<mã>[/xep-hang...]: vào trang của một trường khi chưa có tên miền con (ghi nhớ trường bằng cookie).
 * Khi đã có tên miền thì chuyển sang tên miền con của trường, nên link cũ vẫn dùng được.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/truong/[slug]/[[...path]]">) {
  const { slug, path = [] } = await ctx.params;
  // Location tương đối để đúng địa chỉ khi web chạy sau proxy
  const go = (to: string) => new Response(null, { status: 307, headers: { Location: to, "Cache-Control": "no-store" } });
  const school = await platformDb.query.schools.findFirst({ where: and(eq(schools.slug, slug), eq(schools.isActive, true)) });
  if (!school) return go("/chon-truong");
  const target = `/${path.filter(Boolean).map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  if ((await siteOf()).kind !== "other") return go(`${await schoolUrl(school.slug)}${target}`);
  (await cookies()).set(COOKIE.view, school.slug, { ...cookieOptions(), maxAge: 60 * 60 * 24 * 365 });
  return go(target);
}
