"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { platformDb } from "@/db/platform";
import { schools } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { Role } from "@/lib/constants";
import type { ActionState } from "@/components/ActionForm";

/** Quản trị viên trường sửa thông tin trường mình. Bảng schools không có RLS nên luôn lọc theo trường của tài khoản. */
export async function saveSchoolAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (me?.role !== Role.ADMIN) return { error: "Bạn không có quyền thực hiện thao tác này." };
  const str = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const num = (k: string) => {
    const v = str(k, 20).replace(",", ".");
    return v === "" ? NaN : Number(v);
  };
  const v = {
    name: str("name", 200), shortName: str("shortName", 100), address: str("address", 300), phone: str("phone", 20),
    email: str("email", 100), facebook: str("facebook", 300), groupLabel: str("groupLabel", 50),
    logo: str("logo", 1000), heroImage: str("heroImage", 1000), photo: str("photo", 1000), defaultCover: str("defaultCover", 1000),
    minGrade: num("minGrade"), maxGrade: num("maxGrade"),
    maxLearning: num("maxLearning"), maxMovement: num("maxMovement"), maxLabor: num("maxLabor"),
    publicEnabled: fd.get("publicEnabled") === "on",
  };
  if (!v.name || !v.shortName) return { error: "Hãy nhập tên trường và tên ngắn." };
  if (!v.groupLabel) return { error: "Hãy nhập tên gọi của nhóm lớp." };
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return { error: "Email không hợp lệ." };
  if (v.facebook && !/^https?:\/\//.test(v.facebook)) return { error: "Đường dẫn Facebook phải bắt đầu bằng https://" };
  if ([v.logo, v.heroImage, v.photo, v.defaultCover].some((u) => u && !/^(\/uploads\/|\/img\/|https:\/\/)/.test(u))) return { error: "Ảnh không hợp lệ." };
  if (![v.minGrade, v.maxGrade].every((g) => Number.isInteger(g) && g >= 1 && g <= 12) || v.minGrade > v.maxGrade) return { error: "Khối lớp phải từ 1 đến 12, khối đầu không lớn hơn khối cuối." };
  if (![v.maxLearning, v.maxMovement, v.maxLabor].every((g) => Number.isFinite(g) && g >= 0 && g <= 1000)) return { error: "Điểm tối đa không hợp lệ." };
  await platformDb.update(schools).set(v).where(eq(schools.id, me.schoolId));
  revalidatePath("/", "layout");
  return { ok: "Đã lưu thông tin trường.", at: Date.now() };
}
