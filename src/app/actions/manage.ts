"use server";
import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { pickCampus } from "@/lib/campus";
import { PostStatus, Role } from "@/lib/constants";
import { isValidDate, today } from "@/lib/dates";
import { classAt, toInt } from "@/lib/queries";
import { cleanHtml } from "@/lib/sanitize";
import { ServiceError } from "@/lib/services/emulation";
import {
  deleteRank, saveRankMonth, saveRankSemester, saveRankWeek, saveRankYear, updateWeekScores,
} from "@/lib/services/ranking";
import { generateAssignment, saveAssignment } from "@/lib/services/redstar";
import { importTimetable, inCampus } from "@/lib/services/timetable";
import type { ActionState } from "@/components/ActionForm";

const S = schema;

async function need(...roles: number[]) {
  const me = await getCurrentUser();
  if (!me || !roles.includes(me.role)) throw new ServiceError("Bạn không có quyền thực hiện thao tác này.");
  return me;
}
function wrap(fn: (fd: FormData) => Promise<ActionState>) {
  return async (_: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      return await fn(fd);
    } catch (e) {
      if (e instanceof ServiceError) return { error: e.message };
      unstable_rethrow(e);
      console.error(e);
      return { error: "Có lỗi xảy ra, vui lòng thử lại." };
    }
  };
}
const ok = (msg: string, ...paths: string[]): ActionState => {
  for (const p of paths) revalidatePath(p);
  return { ok: msg, at: Date.now() };
};
const ids = (fd: FormData, k: string) => fd.getAll(k).map((v) => toInt(v)).filter((v): v is number => !!v);

/* ================================================================ TKB */
export const uploadTimetableAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN, Role.TIMETABLE_MANAGER);
  const campus = await pickCampus(me, fd.get("campusId"));
  const file = fd.get("file");
  const applyDate = String(fd.get("applyDate") ?? "");
  if (!isValidDate(applyDate)) return { error: "Hãy chọn ngày áp dụng." };
  if (!(file instanceof File) || !file.size) return { error: "Hãy chọn file Excel." };
  if (file.size > 5 * 1024 * 1024) return { error: "File quá lớn (tối đa 5MB)." };
  const n = await importTimetable(await file.arrayBuffer(), applyDate, campus);
  return ok(`Đã nhập ${n} tiết học${campus ? ` cho ${campus.name}` : ""}, áp dụng từ ngày ${applyDate.split("-").reverse().join("/")}.`, "/thoi-khoa-bieu", "/quan-ly/thoi-khoa-bieu");
});

export const deleteTimetableAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN, Role.TIMETABLE_MANAGER);
  const campus = await pickCampus(me, fd.get("campusId"));
  const d = String(fd.get("applyDate") ?? "");
  if (!isValidDate(d)) return { error: "Thiếu ngày áp dụng." };
  await db.delete(S.timetables).where(and(inCampus(campus?.id ?? null), eq(S.timetables.applyFromDate, d)));
  return ok("Đã xóa thời khóa biểu.", "/thoi-khoa-bieu", "/quan-ly/thoi-khoa-bieu");
});

/* ================================================================ XẾP HẠNG */
export const saveRankWeekAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const yearId = toInt(fd.get("yearId"));
  const weekNo = toInt(fd.get("week"));
  const dates = fd.getAll("dates").map(String).filter(isValidDate);
  if (!yearId) return { error: "Không có năm học hiện tại." };
  if (!weekNo) return { error: "Hãy điền tên tuần." };
  const weekId = toInt(fd.get("weekId")) ?? undefined;
  const id = await saveRankWeek({ yearId, weekNo, dates, campusId: campus?.id ?? null, username: me.username, weekId });
  revalidatePath("/xep-hang");
  redirect(`/quan-ly/xep-hang/tuan/${id}`);
});

export const updateWeekScoresAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const weekId = toInt(fd.get("weekId"));
  if (!weekId) return { error: "Hãy chọn tuần." };
  const data = new Map<number, [number, number, number]>();
  for (const [k] of fd.entries()) {
    const m = /^l_(\d+)$/.exec(k);
    if (!m) continue;
    const c = Number(m[1]);
    const n = (x: string) => Number(String(fd.get(`${x}_${c}`) ?? "").replace(",", "."));
    data.set(c, [n("l"), n("m"), n("b")]);
  }
  await updateWeekScores(me, weekId, data);
  return ok("Đã cập nhật điểm và xếp hạng lại.", "/xep-hang", `/quan-ly/xep-hang/tuan/${weekId}`);
});

export const saveRankMonthAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const yearId = toInt(fd.get("yearId"));
  const monthNo = toInt(fd.get("month"));
  if (!yearId) return { error: "Không có năm học hiện tại." };
  if (!monthNo || monthNo > 12) return { error: "Hãy điền tên tháng." };
  await saveRankMonth({ yearId, monthNo, weekIds: ids(fd, "ids"), campusId: campus?.id ?? null, username: me.username, monthId: toInt(fd.get("monthId")) ?? undefined });
  return ok("Đã lưu xếp hạng tháng.", "/xep-hang", "/quan-ly/xep-hang");
});

export const saveRankSemesterAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const yearId = toInt(fd.get("yearId"));
  const semesterNo = toInt(fd.get("semester"));
  if (!yearId) return { error: "Không có năm học hiện tại." };
  if (!semesterNo) return { error: "Hãy điền tên kỳ." };
  await saveRankSemester({ yearId, semesterNo, monthIds: ids(fd, "ids"), campusId: campus?.id ?? null, username: me.username, semesterId: toInt(fd.get("semesterId")) ?? undefined });
  return ok("Đã lưu xếp hạng học kỳ.", "/xep-hang", "/quan-ly/xep-hang");
});

export const saveRankYearAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const yearId = toInt(fd.get("yearId"));
  if (!yearId) return { error: "Hãy chọn năm học." };
  await saveRankYear({ yearId, semesterIds: ids(fd, "ids"), campus, username: me.username });
  return ok("Đã lưu xếp hạng năm học.", "/xep-hang", "/quan-ly/xep-hang");
});

export const deleteRankAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const level = String(fd.get("level"));
  const id = toInt(fd.get("id"));
  if (!id || !["week", "month", "semester"].includes(level)) return { error: "Thiếu thông tin." };
  await deleteRank(me, level as "week" | "month" | "semester", id);
  return ok("Đã xóa xếp hạng.", "/xep-hang", "/quan-ly/xep-hang");
});

/* ================================================================ PHÂN CÔNG SAO ĐỎ */
export const generateAssignmentAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const fromDate = String(fd.get("fromDate") ?? "");
  if (!isValidDate(fromDate)) return { error: "Hãy lựa chọn ngày." };
  if (fromDate <= today()) return { error: "Không thể thêm phân công có ngày áp dụng nhỏ hơn hoặc bằng ngày hiện tại." };
  const { pairs, fails } = await generateAssignment(fromDate, campus);
  await saveAssignment(fromDate, campus?.id ?? null, pairs);
  return ok(
    `Đã phân công ${pairs.length} lượt Sao đỏ${campus ? ` ở ${campus.name}` : ""}, áp dụng từ ${fromDate.split("-").reverse().join("/")}.` +
      (fails ? ` Có ${fails} vị trí không thỏa hết ràng buộc, hãy kiểm tra lại.` : ""),
    "/phan-cong", "/quan-ly/phan-cong",
  );
});

export const deleteAssignmentAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN);
  const campus = await pickCampus(me, fd.get("campusId"));
  const fromDate = String(fd.get("fromDate") ?? "");
  if (!isValidDate(fromDate)) return { error: "Hãy lựa chọn ngày." };
  if (fromDate <= today()) return { error: "Không thể xóa phân công có ngày áp dụng nhỏ hơn hoặc bằng ngày hiện tại." };
  await db.delete(S.redStarAssignments).where(and(eq(S.redStarAssignments.fromDate, fromDate), classAt(S.redStarAssignments.classId, campus?.id ?? null)));
  return ok("Đã xóa phân công.", "/phan-cong", "/quan-ly/phan-cong");
});


/* ================================================================ BÀI VIẾT */
export const savePostAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER);
  const id = toInt(fd.get("id"));
  const title = String(fd.get("title") ?? "").trim().slice(0, 1000);
  const summary = String(fd.get("summary") ?? "").trim().slice(0, 500);
  const coverImage = String(fd.get("coverImage") ?? "").trim().slice(0, 1000);
  const content = cleanHtml(String(fd.get("content") ?? ""));
  const isAdmin = me.role === Role.ADMIN;
  if (!title) return { error: "Hãy nhập tiêu đề của bài viết." };
  if (!content.replace(/<[^>]+>/g, "").trim() && !/<img/i.test(content)) return { error: "Hãy nhập nội dung của bài viết." };
  if (coverImage && !/^(\/uploads\/|https?:\/\/)/.test(coverImage)) return { error: "Ảnh bìa không hợp lệ." };
  const isPinned = isAdmin && fd.get("isPinned") === "on";
  const status = isAdmin ? (fd.get("publish") === "on" ? PostStatus.PUBLISHED : PostStatus.HIDDEN) : PostStatus.PENDING;

  let postId = id;
  await db.transaction(async (tx) => {
    if (isPinned) await tx.update(S.posts).set({ isPinned: false }).where(id ? ne(S.posts.id, id) : undefined);
    if (id) {
      const p = await tx.query.posts.findFirst({ where: eq(S.posts.id, id) });
      if (!p) throw new ServiceError("Bài viết không tồn tại.");
      if (!isAdmin && (p.authorId !== me.id || p.status === PostStatus.PUBLISHED)) throw new ServiceError("Bạn không có quyền chỉnh sửa bài viết này.");
      await tx.update(S.posts).set({ title, summary, coverImage, content, isPinned: isAdmin ? isPinned : p.isPinned, status, updatedAt: new Date() }).where(eq(S.posts.id, id));
    } else {
      [{ id: postId }] = await tx.insert(S.posts).values({ authorId: me.id, title, summary, coverImage, content, isPinned, status }).returning({ id: S.posts.id });
    }
  });
  revalidatePath("/");
  revalidatePath("/bai-viet");
  revalidatePath("/quan-ly/bai-viet");
  redirect(`/quan-ly/bai-viet?luu=${postId}`);
});

export const setPostStatusAction = wrap(async (fd) => {
  await need(Role.ADMIN);
  const id = toInt(fd.get("id"));
  const status = Number(fd.get("status"));
  if (!id || ![0, 1, 2].includes(status)) return { error: "Hãy lựa chọn trạng thái." };
  await db.update(S.posts).set({ status, ...(status !== PostStatus.PUBLISHED ? { isPinned: false } : {}) }).where(eq(S.posts.id, id));
  return ok("Đã cập nhật trạng thái.", "/", "/bai-viet", "/quan-ly/bai-viet");
});

export const pinPostAction = wrap(async (fd) => {
  await need(Role.ADMIN);
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy chọn bài viết." };
  const p = await db.query.posts.findFirst({ where: eq(S.posts.id, id) });
  if (!p) return { error: "Bài viết không tồn tại." };
  await db.transaction(async (tx) => {
    await tx.update(S.posts).set({ isPinned: false }).where(eq(S.posts.isPinned, true));
    if (!p.isPinned) await tx.update(S.posts).set({ isPinned: true, status: PostStatus.PUBLISHED }).where(eq(S.posts.id, id));
  });
  return ok(p.isPinned ? "Đã bỏ ghim." : "Đã ghim bài viết lên đầu trang chủ.", "/", "/quan-ly/bai-viet");
});

export const deletePostAction = wrap(async (fd) => {
  const me = await need(Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER);
  const id = toInt(fd.get("id"));
  if (!id) return { error: "Hãy chọn bài viết." };
  const p = await db.query.posts.findFirst({ where: eq(S.posts.id, id) });
  if (!p) return { error: "Bài viết không tồn tại." };
  if (me.role !== Role.ADMIN && (p.authorId !== me.id || p.status === PostStatus.PUBLISHED)) return { error: "Bạn không có quyền xóa bài viết này." };
  await db.delete(S.posts).where(eq(S.posts.id, id));
  return ok("Đã xóa bài viết.", "/", "/bai-viet", "/quan-ly/bai-viet");
});

