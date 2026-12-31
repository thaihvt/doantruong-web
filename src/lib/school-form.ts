import "server-only";

/** Đọc phần thông tin cơ bản của trường, dùng chung cho quản trị viên trường và quản trị hệ thống */
export function parseSchoolForm(fd: FormData) {
  const str = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const num = (k: string) => {
    const v = str(k, 20).replace(",", ".");
    return v === "" ? NaN : Number(v);
  };
  const v = {
    name: str("name", 200), shortName: str("shortName", 100) || str("name", 100), address: str("address", 300), phone: str("phone", 20),
    email: str("email", 100), facebook: str("facebook", 300), groupLabel: str("groupLabel", 50),
    logo: str("logo", 1000), heroImage: str("heroImage", 1000), photo: str("photo", 1000), defaultCover: str("defaultCover", 1000),
    minGrade: num("minGrade"), maxGrade: num("maxGrade"),
    maxLearning: num("maxLearning"), maxMovement: num("maxMovement"), maxLabor: num("maxLabor"),
    publicEnabled: fd.get("publicEnabled") === "on", publicDetails: fd.get("publicDetails") === "on",
  };
  const fail = (error: string) => ({ error, values: null });
  if (!v.name) return fail("Hãy nhập tên trường.");
  if (!v.groupLabel) return fail("Hãy nhập tên gọi của nhóm lớp.");
  if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return fail("Email không hợp lệ.");
  if (v.facebook && !/^https?:\/\//.test(v.facebook)) return fail("Đường dẫn Facebook phải bắt đầu bằng https://");
  if ([v.logo, v.heroImage, v.photo, v.defaultCover].some((u) => u && !/^(\/uploads\/|\/img\/|https:\/\/)/.test(u))) return fail("Ảnh không hợp lệ.");
  if (![v.minGrade, v.maxGrade].every((g) => Number.isInteger(g) && g >= 1 && g <= 12) || v.minGrade > v.maxGrade) return fail("Khối lớp phải từ 1 đến 12, khối đầu không lớn hơn khối cuối.");
  if (![v.maxLearning, v.maxMovement, v.maxLabor].every((g) => Number.isFinite(g) && g >= 0 && g <= 1000)) return fail("Điểm tối đa không hợp lệ.");
  return { error: null, values: v };
}
