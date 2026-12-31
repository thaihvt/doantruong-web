import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { platformDb } from "@/db/platform";
import { schools, type School } from "@/db/schema";
import { COOKIE, readToken } from "./session";

/** Tên miền gốc của nền tảng, ví dụ "doantruong.vn". Để trống khi chưa có tên miền. */
export const ROOT_DOMAIN = (process.env.ROOT_DOMAIN ?? "").trim().toLowerCase();

/** Tên miền con dành cho nền tảng, không đặt cho trường */
export const RESERVED_SLUGS = new Set(["www", "admin", "api", "app", "mail", "smtp", "ftp", "ns1", "ns2", "static", "he-thong"]);

/**
 * Địa chỉ web đang được mở thuộc loại nào:
 *  - school: tên miền con của một trường (le-loi.doantruong.vn);
 *  - root: tên miền gốc, là trang chung của nền tảng;
 *  - other: chưa cấu hình tên miền, hoặc mở bằng IP trong mạng nhà, *.ts.net, *.vercel.app, Codespaces...
 */
export async function siteOf(): Promise<{ kind: "school"; slug: string } | { kind: "root" | "other" }> {
  // Next.js luôn đặt x-forwarded-host (từ Host nếu proxy không gửi). Phải ưu tiên nó: khi action chuyển trang,
  // Next.js tự gọi lại chính mình với Host là địa chỉ nội bộ, chỉ x-forwarded-host còn giữ tên miền con.
  const h = await headers();
  const host = (h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host") || "").toLowerCase();
  if (!ROOT_DOMAIN) return { kind: "other" };
  if (host === ROOT_DOMAIN || host === `www.${ROOT_DOMAIN}`) return { kind: "root" };
  if (host.endsWith(`.${ROOT_DOMAIN}`)) return { kind: "school", slug: host.slice(0, -ROOT_DOMAIN.length - 1) };
  return { kind: "other" };
}

/**
 * Trường của yêu cầu hiện tại (không tính trường đang bị khóa).
 * Có tên miền: theo tên miền con. Chưa có: theo trường đã chọn ở /truong/<mã>, hoặc trường duy nhất của nền tảng.
 * Hàm này không nói lên người xem được phép thấy gì: xem requireView() và src/db/index.ts.
 */
export const currentSchool = cache(async (): Promise<School | null> => {
  const site = await siteOf();
  if (site.kind === "root") return null;
  const bySlug = (slug: string) => platformDb.query.schools.findFirst({ where: and(eq(schools.slug, slug), eq(schools.isActive, true)) });
  if (site.kind === "school") return (await bySlug(site.slug)) ?? null;
  const slug = (await cookies()).get(COOKIE.view)?.value;
  const chosen = slug ? await bySlug(slug) : null;
  if (chosen) return chosen;
  const all = await platformDb.select().from(schools).where(eq(schools.isActive, true)).limit(2);
  return all.length === 1 ? all[0] : null;
});

/** Trường mà yêu cầu này được phép truy vấn dữ liệu: có phiên đăng nhập của chính trường đó, hoặc trường mở cho khách xem */
export async function currentSchoolId() {
  const school = await currentSchool();
  if (!school) return null;
  return school.publicEnabled || (await readToken(COOKIE.school))?.sid === school.id ? school.id : null;
}

/** Dùng trong action/dịch vụ, nơi chắc chắn đã ở trong một trường */
export async function requireSchool(): Promise<School> {
  const s = await currentSchool();
  if (!s) redirect("/chon-truong");
  return s;
}

/** Danh sách trường cho trang chung của nền tảng */
export const activeSchools = () =>
  platformDb.select({ slug: schools.slug, name: schools.name, address: schools.address, logo: schools.logo })
    .from(schools).where(eq(schools.isActive, true)).orderBy(asc(schools.name));

/** Địa chỉ trang của một trường: tên miền con nếu đã có tên miền, không thì /truong/<mã> */
export async function schoolUrl(slug: string) {
  if (!ROOT_DOMAIN) return `/truong/${slug}`;
  const proto = (await headers()).get("x-forwarded-proto")?.split(",")[0].trim() || "https";
  return `${proto}://${slug}.${ROOT_DOMAIN}`;
}

export const slugHint = () => (ROOT_DOMAIN ? `Địa chỉ của trường có dạng le-loi.${ROOT_DOMAIN}` : "Chưa có tên miền nên tạm dùng địa chỉ dạng /truong/le-loi");

/** Ảnh bìa của bài viết, hoặc ảnh mặc định của trường */
export const coverOf = (s: Pick<School, "defaultCover">, cover: string) => cover || s.defaultCover || "/img/cover-blank.svg";

export const gradesOf = (s: Pick<School, "minGrade" | "maxGrade">) =>
  Array.from({ length: s.maxGrade - s.minGrade + 1 }, (_, i) => s.minGrade + i);
