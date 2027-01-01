"use server";
import { revalidatePath } from "next/cache";
import { and, count, eq, gte, isNull, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser, hashPassword, type SessionUser } from "@/lib/auth";
import { CAMPUS_ROLES, CAMPUS_STAFF, CLASS_ROLES, accountsOf, classInScope, isAdminRole, pickCampus } from "@/lib/campus";
import { ROLE_NAMES, Role } from "@/lib/constants";
import { isValidDate } from "@/lib/dates";
import { campusIs, toInt } from "@/lib/queries";
import { gradesOf, requireSchool } from "@/lib/tenant";
import { generateUsername, randomPassword } from "@/lib/services/accounts";
import { importTeachers } from "@/lib/services/teachers";
import type { ActionState } from "@/components/ActionForm";

const S = schema;
const str = (fd: FormData, k: string, max = 255) => String(fd.get(k) ?? "").trim().slice(0, max);
const num = (fd: FormData, k: string) => {
  const v = String(fd.get(k) ?? "").replace(",", ".").trim();
  return v === "" ? NaN : Number(v);
};
const ok = (msg: string, path: string): ActionState => {
  revalidatePath(path);
  return { ok: msg, at: Date.now() };
};
async function admin() {
  const me = await getCurrentUser();
  if (me?.role !== Role.ADMIN) throw new Error("Bạn không có quyền thực hiện thao tác này.");
  return me;
}
function wrap(fn: (fd: FormData) => Promise<ActionState>) {
  return async (_: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      return await fn(fd);
    } catch (e) {
      // Drizzle bọc lỗi của PostgreSQL trong cause
      const msg = ((e as Error).cause as Error | undefined)?.message ?? (e as Error).message ?? "";
      if (/duplicate key|unique/i.test(msg)) return { error: "Dữ liệu bị trùng, hãy kiểm tra lại." };
      if (/foreign key/i.test(msg)) return { error: "Không thể xóa vì dữ liệu đang được sử dụng." };
      return { error: msg || "Có lỗi xảy ra." };
    }
  };
}

/** Thao tác mà quản trị phân hiệu cũng làm được, trong phân hiệu của mình */
async function anyAdmin() {
  const me = await getCurrentUser();
  if (!me || !isAdminRole(me)) throw new Error("Bạn không có quyền thực hiện thao tác này.");
  return me;
}

/** Kiểm tra chức vụ, lớp của tài khoản sắp lưu và trả về phân hiệu phụ trách. Sao đỏ, Lớp trưởng thuộc phân hiệu theo lớp. */
async function accountCampus(me: SessionUser, role: number, classId: number | null, fd: FormData) {
  if (me.role !== Role.ADMIN) {
    if (!CAMPUS_STAFF.includes(role)) throw new Error("Bạn không được tạo hoặc sửa tài khoản có chức vụ này.");
    if (classId && !(await classInScope(me, classId))) throw new Error("Lớp này không thuộc phân hiệu bạn phụ trách.");
    if (CLASS_ROLES.includes(role) && !classId) throw new Error("Sao đỏ và Lớp trưởng phải thuộc một lớp.");
  }
  if (!CAMPUS_ROLES.includes(role)) return null;
  const campus = await pickCampus(me, fd.get("campusId"));
  if (role === Role.CAMPUS_ADMIN && !campus) throw new Error("Hãy chọn phân hiệu mà tài khoản này quản trị.");
  return campus?.id ?? null;
}

/** Tài khoản mà người này được sửa, khóa, đặt lại mật khẩu */
async function findAccount(me: SessionUser, id: number | null) {
  const u = id ? await db.query.users.findFirst({ where: and(eq(S.users.id, id), accountsOf(me)) }) : null;
  if (!u) throw new Error("Tài khoản không tồn tại.");
  return u;
}

/* ================================================================ TÀI KHOẢN */
export const suggestUsernameAction = wrap(async (fd) => {
  await anyAdmin();
  const role = toInt(fd.get("role"));
  const classId = toInt(fd.get("classId"));
  if (!role || !ROLE_NAMES[role]) return { error: "Hãy chọn chức vụ." };
  let cls = null;
  if (classId) {
    const [c] = await db.select({ grade: S.classes.grade, giftedName: S.giftedClasses.name }).from(S.classes)
      .innerJoin(S.giftedClasses, eq(S.classes.giftedClassId, S.giftedClasses.id)).where(eq(S.classes.id, classId));
    cls = c ?? null;
  }
  return { ok: await generateUsername(role, cls) };
});

export const createAccountAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const role = toInt(fd.get("role"));
  const classId = toInt(fd.get("classId"));
  if (!role || !ROLE_NAMES[role]) return { error: "Hãy chọn chức vụ." };
  if ((role === Role.RED_STAR || role === Role.MONITOR) && !classId) return { error: "Sao đỏ và Lớp trưởng phải thuộc một lớp." };
  const campusId = await accountCampus(me, role, classId, fd);
  let username = str(fd, "username", 50);
  if (!username) {
    let cls = null;
    if (classId) {
      [cls] = await db.select({ grade: S.classes.grade, giftedName: S.giftedClasses.name }).from(S.classes)
        .innerJoin(S.giftedClasses, eq(S.classes.giftedClassId, S.giftedClasses.id)).where(eq(S.classes.id, classId));
    }
    username = await generateUsername(role, cls);
  }
  if (!/^[a-zA-Z0-9_.-]{3,50}$/.test(username)) return { error: "Tên đăng nhập chỉ gồm chữ không dấu, số, dấu _ . - (3–50 ký tự)." };
  const exists = await db.query.users.findFirst({ where: sql`lower(${S.users.username}) = ${username.toLowerCase()}` });
  if (exists) return { error: "Tên tài khoản đã tồn tại." };
  const password = str(fd, "password", 100) || randomPassword();
  if (password.length < 6) return { error: "Mật khẩu phải có ít nhất 6 ký tự." };
  await db.insert(S.users).values({
    username, role, classId, campusId, passwordHash: await hashPassword(password),
    fullName: str(fd, "fullName", 100), phone: str(fd, "phone", 20), email: str(fd, "email", 100),
  });
  return ok(`Đã tạo tài khoản "${username}" với mật khẩu: ${password}`, "/quan-ly/tai-khoan");
});

export const updateAccountAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const id = toInt(fd.get("id"));
  const classId = toInt(fd.get("classId"));
  const role = toInt(fd.get("role"));
  if (!id || !role || !ROLE_NAMES[role]) return { error: "Thiếu thông tin." };
  if (id === me.id && role !== Role.ADMIN) return { error: "Bạn không thể tự bỏ quyền quản trị của mình." };
  await findAccount(me, id);
  const campusId = await accountCampus(me, role, classId, fd);
  await db.update(S.users).set({
    role, classId, campusId, fullName: str(fd, "fullName", 100), phone: str(fd, "phone", 20), email: str(fd, "email", 100),
  }).where(eq(S.users.id, id));
  return ok("Thông tin sửa thành công!", "/quan-ly/tai-khoan");
});

export const toggleAccountAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const id = toInt(fd.get("id"));
  if (!id || id === me.id) return { error: "Không thể khóa chính bạn." };
  const u = await findAccount(me, id);
  await db.update(S.users).set({ isActive: !u.isActive }).where(eq(S.users.id, id));
  return ok(u.isActive ? "Đã khóa tài khoản." : "Đã mở khóa tài khoản.", "/quan-ly/tai-khoan");
});

export const resetPasswordAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const { id } = await findAccount(me, toInt(fd.get("id")));
  const password = randomPassword();
  const [u] = await db.update(S.users).set({ passwordHash: await hashPassword(password) }).where(eq(S.users.id, id)).returning({ username: S.users.username });
  if (!u) return { error: "Tài khoản không tồn tại." };
  return ok(`Mật khẩu mới của ${u.username}: ${password}`, "/quan-ly/tai-khoan");
});

/* ================================================================ GIÁO VIÊN */
export const saveTeacherAction = wrap(async (fd) => {
  await anyAdmin();
  const id = toInt(fd.get("id"));
  const identifier = str(fd, "identifier", 50);
  if (!identifier) return { error: "Hãy nhập định danh (tên viết tắt dùng trong TKB)." };
  const email = str(fd, "email", 100);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Email không hợp lệ." };
  const dup = await db.query.teachers.findFirst({ where: and(sql`lower(${S.teachers.identifier}) = ${identifier.toLowerCase()}`, id ? ne(S.teachers.id, id) : undefined) });
  if (dup) return { error: "Tên định danh của giáo viên đã tồn tại." };
  const v = { identifier, fullName: str(fd, "fullName", 100), phone: str(fd, "phone", 20), email };
  if (id) await db.update(S.teachers).set(v).where(eq(S.teachers.id, id));
  else await db.insert(S.teachers).values(v);
  return ok(id ? "Sửa thông tin giáo viên thành công!" : "Thêm giáo viên thành công!", "/quan-ly/giao-vien");
});

export const importTeachersAction = wrap(async (fd) => {
  await anyAdmin();
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Hãy chọn file Excel." };
  if (file.size > 5 * 1024 * 1024) return { error: "File quá lớn (tối đa 5MB)." };
  const r = await importTeachers(await file.arrayBuffer());
  const parts = [`thêm ${r.added} giáo viên`, r.updated && `cập nhật ${r.updated}`, r.same && `${r.same} người đã có sẵn, không đổi`].filter(Boolean);
  return ok(`Đã nhập xong: ${parts.join(", ")}.`, "/quan-ly/giao-vien");
});

export const toggleTeacherAction = wrap(async (fd) => {
  await anyAdmin();
  const id = toInt(fd.get("id"));
  const t = id ? await db.query.teachers.findFirst({ where: eq(S.teachers.id, id) }) : null;
  if (!t) return { error: "Giáo viên không tồn tại." };
  await db.update(S.teachers).set({ isActive: !t.isActive }).where(eq(S.teachers.id, t.id));
  return ok(t.isActive ? "Đã ẩn giáo viên." : "Đã hiện giáo viên.", "/quan-ly/giao-vien");
});

/* ================================================================ LỚP & HỆ CHUYÊN */
export const saveGiftedAction = wrap(async (fd) => {
  await anyAdmin();
  const name = str(fd, "name", 50);
  if (!name) return { error: "Hãy nhập tên." };
  await db.insert(S.giftedClasses).values({ name });
  return ok("Đã thêm.", "/quan-ly/lop");
});

export const deleteGiftedAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Thiếu thông tin." };
  const [{ n }] = await db.select({ n: count() }).from(S.classes).where(eq(S.classes.giftedClassId, id));
  if (n > 0) return { error: "Không thể xóa vì đã có lớp." };
  await db.delete(S.giftedClasses).where(eq(S.giftedClasses.id, id));
  return ok("Đã xóa.", "/quan-ly/lop");
});

export const saveClassAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const id = toInt(fd.get("id"));
  if (id && !(await classInScope(me, id))) return { error: "Lớp này không thuộc phân hiệu bạn phụ trách." };
  const campusId = (await pickCampus(me, fd.get("campusId")))?.id ?? null;
  const grade = toInt(fd.get("grade"));
  const giftedClassId = toInt(fd.get("giftedClassId"));
  const identifier = str(fd, "identifier", 50);
  if (!grade || !gradesOf(await requireSchool()).includes(grade)) return { error: "Hãy lựa chọn khối lớp." };
  if (!giftedClassId) return { error: "Hãy chọn đủ thông tin lớp." };
  if (!identifier) return { error: "Hãy nhập tên định danh cho lớp." };
  const isActive = fd.get("isActive") !== "off";
  const dup = await db.query.classes.findFirst({
    where: and(eq(S.classes.isActive, true), campusId ? eq(S.classes.campusId, campusId) : isNull(S.classes.campusId), id ? ne(S.classes.id, id) : undefined,
      sql`(lower(${S.classes.identifier}) = ${identifier.toLowerCase()} or (${S.classes.grade} = ${grade} and ${S.classes.giftedClassId} = ${giftedClassId}))`),
  });
  if (dup && isActive) return { error: "Lớp hoặc tên định danh này đã tồn tại với một lớp đang hoạt động." };
  if (id) await db.transaction(async (tx) => {
    await tx.update(S.classes).set({ grade, giftedClassId, identifier, isActive, campusId }).where(eq(S.classes.id, id));
    // Chuyển lớp sang phân hiệu khác thì thời khóa biểu đã nhập của lớp đi theo
    await tx.update(S.timetables).set({ campusId }).where(and(eq(S.timetables.classId, id), sql`${S.timetables.campusId} is distinct from ${campusId}::int`));
  });
  if (id) return ok("Đã cập nhật lớp.", "/quan-ly/lop");
  const [created] = await db.insert(S.classes).values({ grade, giftedClassId, identifier, campusId }).returning({ id: S.classes.id });
  // Như web cũ: tùy chọn tạo luôn 1 tài khoản Lớp trưởng và 2 tài khoản Sao đỏ cho lớp mới
  const wanted: number[] = [];
  if (fd.get("makeMonitor")) wanted.push(Role.MONITOR);
  if (fd.get("makeRedStar")) wanted.push(Role.RED_STAR, Role.RED_STAR);
  if (!wanted.length) return ok("Đã thêm lớp.", "/quan-ly/lop");
  const [g] = await db.select({ name: S.giftedClasses.name }).from(S.giftedClasses).where(eq(S.giftedClasses.id, giftedClassId));
  const lines: string[] = [];
  for (const role of wanted) {
    const username = await generateUsername(role, { grade, giftedName: g?.name ?? "" });
    const password = randomPassword(8);
    await db.insert(S.users).values({ username, role, classId: created.id, passwordHash: await hashPassword(password) });
    lines.push(`${ROLE_NAMES[role]}: ${username} / mật khẩu: ${password}`);
  }
  revalidatePath("/quan-ly/tai-khoan");
  return ok(`Đã thêm lớp và tạo tài khoản (hãy ghi lại, mật khẩu chỉ hiện một lần):\n${lines.join("\n")}`, "/quan-ly/lop");
});

/** Lên lớp cuối năm: khối cao nhất ngừng hoạt động, các khối khác lên một khối (giữ nguyên lịch sử xếp hạng). Mỗi phân hiệu lên lớp riêng. */
export const promoteClassesAction = wrap(async (fd) => {
  const me = await anyAdmin();
  const { minGrade, maxGrade } = await requireSchool();
  const campus = await pickCampus(me, fd.get("campusId"));
  const here = and(eq(S.classes.isActive, true), campusIs(S.classes.campusId, campus?.id ?? null));
  await db.transaction(async (tx) => {
    await tx.update(S.classes).set({ isActive: false }).where(and(gte(S.classes.grade, maxGrade), here));
    const rows = await tx.select().from(S.classes).where(here);
    for (const c of rows.sort((a, b) => b.grade - a.grade)) {
      // tạo lớp mới cho khối trên để không làm sai lịch sử xếp hạng cũ
      await tx.update(S.classes).set({ isActive: false }).where(eq(S.classes.id, c.id));
      const [n] = await tx.insert(S.classes).values({
        grade: c.grade + 1, giftedClassId: c.giftedClassId, campusId: c.campusId, identifier: c.identifier.replace(new RegExp(`^${c.grade}`), String(c.grade + 1)),
      }).returning();
      await tx.update(S.users).set({ classId: n.id }).where(eq(S.users.classId, c.id));
    }
  });
  return ok(`Đã lên lớp${campus ? ` ở ${campus.name}` : ""}, khối ${maxGrade} cũ ngừng hoạt động. Hãy thêm các lớp ${minGrade} mới.`, "/quan-ly/lop");
});

/* ================================================================ PHÂN HIỆU */
export const saveCampusAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  const v = { name: str(fd, "name", 100), address: str(fd, "address", 300) };
  if (!v.name) return { error: "Hãy nhập tên phân hiệu." };
  const dup = await db.query.campuses.findFirst({ where: and(sql`lower(${S.campuses.name}) = lower(${v.name})`, id ? ne(S.campuses.id, id) : undefined) });
  if (dup) return { error: "Đã có phân hiệu tên này." };
  if (id) await db.update(S.campuses).set(v).where(eq(S.campuses.id, id));
  else await db.insert(S.campuses).values(v);
  return ok(id ? "Đã lưu phân hiệu." : "Đã thêm phân hiệu. Hãy thêm lớp cho phân hiệu ở mục Quản lý → Lớp.", "/quan-ly/truong");
});

export const deleteCampusAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Thiếu thông tin." };
  const [[c], [u], [w]] = await Promise.all([
    db.select({ n: count() }).from(S.classes).where(eq(S.classes.campusId, id)),
    db.select({ n: count() }).from(S.users).where(eq(S.users.campusId, id)),
    db.select({ n: count() }).from(S.weeks).where(eq(S.weeks.campusId, id)),
  ]);
  if (c.n || u.n) return { error: `Chưa xóa được: phân hiệu còn ${c.n} lớp (kể cả lớp cũ) và ${u.n} tài khoản phụ trách.` };
  if (w.n) return { error: "Chưa xóa được: phân hiệu còn dữ liệu xếp hạng thi đua." };
  await db.delete(S.campuses).where(eq(S.campuses.id, id));
  return ok("Đã xóa phân hiệu.", "/quan-ly/truong");
});

/* ================================================================ NĂM HỌC */
export const saveYearAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  const fromDate = str(fd, "fromDate");
  const toDate = str(fd, "toDate");
  if (!isValidDate(fromDate)) return { error: "Hãy nhập ngày bắt đầu." };
  if (!isValidDate(toDate)) return { error: "Hãy nhập ngày kết thúc." };
  if (fromDate >= toDate) return { error: "Hãy chọn ngày kết thúc xảy ra sau ngày bắt đầu." };
  const overlap = await db.query.schoolYears.findFirst({
    where: and(id ? ne(S.schoolYears.id, id) : undefined, sql`${S.schoolYears.fromDate} <= ${toDate} and ${S.schoolYears.toDate} >= ${fromDate}`),
  });
  if (overlap) return { error: `Khoảng thời gian bị trùng với năm học ${overlap.fromYear}-${overlap.toYear}.` };
  const v = { fromDate, toDate, fromYear: Number(fromDate.slice(0, 4)), toYear: Number(toDate.slice(0, 4)) };
  if (v.toYear === v.fromYear) v.toYear = v.fromYear + 1;
  if (id) await db.update(S.schoolYears).set(v).where(eq(S.schoolYears.id, id));
  else await db.insert(S.schoolYears).values(v);
  return ok("Đã lưu năm học.", "/quan-ly/nam-hoc");
});

export const deleteYearAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy lựa chọn năm học." };
  const [[a], [b]] = await Promise.all([
    db.select({ n: count() }).from(S.weeks).where(eq(S.weeks.yearId, id)),
    db.select({ n: count() }).from(S.violationRecords).where(eq(S.violationRecords.yearId, id)),
  ]);
  if (a.n + b.n > 0) return { error: "Không thể xóa năm học đã có dữ liệu chấm điểm hoặc xếp hạng." };
  await db.delete(S.schoolYears).where(eq(S.schoolYears.id, id));
  return ok("Đã xóa năm học.", "/quan-ly/nam-hoc");
});

/* ================================================================ NỘI QUY */
export const saveViolationTypeAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  const name = str(fd, "name");
  const totalGrade = num(fd, "totalGrade");
  if (!name) return { error: "Hãy điền nội quy." };
  if (!Number.isFinite(totalGrade) || totalGrade < 0) return { error: "Hãy nhập điểm." };
  if (id) await db.update(S.violationTypes).set({ name, totalGrade }).where(eq(S.violationTypes.id, id));
  else await db.insert(S.violationTypes).values({ name, totalGrade });
  return ok(id ? "Thông tin sửa thành công!" : "Thêm loại lỗi thành công!", "/quan-ly/noi-quy");
});

export const deleteViolationTypeAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy chọn nội quy." };
  const [{ n }] = await db.select({ n: count() }).from(S.violations).where(and(eq(S.violations.typeId, id), eq(S.violations.isActive, true)));
  if (n > 0) return { error: "Không thể xóa loại lỗi này! Vẫn còn các lỗi đang hoạt động." };
  await db.update(S.violationTypes).set({ isActive: false }).where(eq(S.violationTypes.id, id));
  return ok("Loại lỗi đã bị xóa!", "/quan-ly/noi-quy");
});

export const saveViolationAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  const typeId = toInt(fd.get("typeId"));
  const description = str(fd, "description", 1000);
  const subtractGrade = num(fd, "subtractGrade");
  if (!typeId) return { error: "Hãy chọn nội quy." };
  if (!description) return { error: "Hãy điền mô tả." };
  if (!Number.isFinite(subtractGrade) || subtractGrade < 0) return { error: "Hãy nhập điểm trừ." };
  if (id) await db.update(S.violations).set({ typeId, description, subtractGrade }).where(eq(S.violations.id, id));
  else await db.insert(S.violations).values({ typeId, description, subtractGrade });
  return ok(id ? "Thông tin sửa thành công!" : "Thêm lỗi thành công!", "/quan-ly/noi-quy");
});

export const deleteViolationAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy chọn lỗi." };
  await db.update(S.violations).set({ isActive: false }).where(eq(S.violations.id, id));
  return ok("Lỗi đã bị xóa!", "/quan-ly/noi-quy");
});

/* ================================================================ THỜI GIAN CHẤM */
export const addEnteringTimeAction = wrap(async (fd) => {
  await admin();
  const role = toInt(fd.get("role"));
  const days = fd.getAll("day").map((d) => Number(d)).filter((d) => d >= 1 && d <= 7);
  const startTime = str(fd, "startTime");
  const endTime = str(fd, "endTime");
  if (!role) return { error: "Hãy chọn chức vụ." };
  if (!days.length) return { error: "Hãy chọn ít nhất một ngày." };
  if (!/^\d{2}:\d{2}/.test(startTime)) return { error: "Hãy chọn thời gian bắt đầu." };
  if (!/^\d{2}:\d{2}/.test(endTime)) return { error: "Hãy chọn thời gian kết thúc." };
  if (startTime >= endTime) return { error: "Thời gian kết thúc phải sau thời gian bắt đầu." };
  await db.insert(S.enteringTimes).values(days.map((day) => ({ role, day, startTime, endTime })));
  return ok("Thêm thời gian trực tuần thành công!", "/quan-ly/thoi-gian-cham");
});

export const deleteEnteringTimeAction = wrap(async (fd) => {
  await admin();
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy chọn thời gian thực thi để xóa." };
  await db.delete(S.enteringTimes).where(eq(S.enteringTimes.id, id));
  return ok("Xóa thành công!", "/quan-ly/thoi-gian-cham");
});
