"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { platformDb } from "@/db/platform";
import { schools } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { parseSchoolForm } from "@/lib/school-form";
import type { ActionState } from "@/components/ActionForm";

/** Quản trị viên trường sửa thông tin trường mình. Bảng schools không có RLS nên luôn lọc theo trường của tài khoản. */
export async function saveSchoolAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (me?.role !== Role.ADMIN) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const { error, values } = parseSchoolForm(fd);
  if (error !== null) return { error };
  await platformDb.update(schools).set(values).where(eq(schools.id, me.schoolId));
  revalidatePath("/", "layout");
  return { ok: "Đã lưu thông tin trường.", at: Date.now() };
}
