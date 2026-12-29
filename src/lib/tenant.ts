import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { platformDb } from "@/db/platform";
import { schools, type School } from "@/db/schema";
import { COOKIE, readToken } from "./session";

/**
 * Trường của yêu cầu hiện tại: theo phiên đăng nhập, nếu chưa đăng nhập thì theo trang công khai đang xem.
 * Trường bị khóa, hoặc đã tắt trang công khai (với khách), coi như không có.
 */
export const currentSchool = cache(async (): Promise<School | null> => {
  const session = await readToken(COOKIE.school);
  if (session) {
    const s = await platformDb.query.schools.findFirst({ where: and(eq(schools.id, Number(session.sid)), eq(schools.isActive, true)) });
    if (s) return s;
  }
  const slug = (await cookies()).get(COOKIE.guest)?.value;
  if (!slug) return null;
  return (await platformDb.query.schools.findFirst({
    where: and(eq(schools.slug, slug), eq(schools.isActive, true), eq(schools.publicEnabled, true)),
  })) ?? null;
});

export const currentSchoolId = async () => (await currentSchool())?.id ?? null;

/** Dùng trong action/dịch vụ, nơi chắc chắn đã ở trong một trường */
export async function requireSchool(): Promise<School> {
  const s = await currentSchool();
  if (!s) redirect("/dang-nhap");
  return s;
}

/** Danh sách trường cho màn hình đăng nhập */
export const activeSchools = () =>
  platformDb.select({ slug: schools.slug, name: schools.name, address: schools.address, publicEnabled: schools.publicEnabled })
    .from(schools).where(eq(schools.isActive, true)).orderBy(asc(schools.name));

/** Ảnh bìa của bài viết, hoặc ảnh mặc định của trường */
export const coverOf = (s: Pick<School, "defaultCover">, cover: string) => cover || s.defaultCover || "/img/cover-blank.svg";

export const gradesOf = (s: Pick<School, "minGrade" | "maxGrade">) =>
  Array.from({ length: s.maxGrade - s.minGrade + 1 }, (_, i) => s.minGrade + i);
