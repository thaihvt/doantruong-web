"use server";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { classInScope, isAdminRole } from "@/lib/campus";
import { RequestStatus } from "@/lib/constants";
import { isValidDate } from "@/lib/dates";
import { toInt } from "@/lib/queries";
import { addHistory, canRequestChange, checkCanGrade, yearIdForDate } from "@/lib/services/emulation";
import type { ActionState } from "@/components/ActionForm";

const S = schema;
const done = (msg: string): ActionState => {
  revalidatePath("/cham-diem");
  revalidatePath("/yeu-cau");
  return { ok: msg, at: Date.now() };
};

export async function addViolationsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Bạn chưa đăng nhập." };
  const date = String(fd.get("date") ?? "");
  const classId = toInt(fd.get("classId"));
  if (!isValidDate(date)) return { error: "Hãy chọn ngày." };
  if (!classId) return { error: "Hãy chọn lớp." };
  const deny = await checkCanGrade(me, classId, date);
  if (deny) return { error: deny };
  const yearId = await yearIdForDate(date);
  if (!yearId) return { error: "Ngày này không thuộc năm học nào. Hãy tạo năm học trước." };

  const items: { violationId: number; quantity: number; note: string }[] = [];
  for (const [k, v] of fd.entries()) {
    const m = /^q_(\d+)$/.exec(k);
    if (!m) continue;
    const q = Number(v);
    if (!Number.isInteger(q) || q < 0 || q > 100) return { error: "Số lần vi phạm không hợp lệ." };
    if (q > 0) items.push({ violationId: Number(m[1]), quantity: q, note: String(fd.get(`n_${m[1]}`) ?? "").slice(0, 1000) });
  }
  if (!items.length) return { error: "Hãy nhập số lần cho ít nhất một lỗi." };
  const valid = new Set((await db.select({ id: S.violations.id }).from(S.violations).where(eq(S.violations.isActive, true))).map((v) => v.id));
  if (items.some((i) => !valid.has(i.violationId))) return { error: "Có lỗi vi phạm không hợp lệ." };

  await db.insert(S.violationRecords).values(items.map((i) => ({
    ...i, classId, date, yearId, createdBy: me.username, history: addHistory("", `${me.username} thêm ${i.quantity} lần`),
  })));
  return done(`Đã ghi ${items.length} lỗi vi phạm.`);
}

export async function updateRecordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Bạn chưa đăng nhập." };
  const id = toInt(fd.get("id"));
  const quantity = Number(fd.get("quantity"));
  const note = String(fd.get("note") ?? "").slice(0, 1000);
  if (!id) return { error: "Thiếu bản ghi." };
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100) return { error: "Số lần không hợp lệ." };
  const rec = await db.query.violationRecords.findFirst({ where: eq(S.violationRecords.id, id) });
  if (!rec) return { error: "Không tìm thấy bản ghi." };
  if (rec.weekId) return { error: "Ngày này đã được xếp hạng." };
  const deny = await checkCanGrade(me, rec.classId, rec.date);
  if (deny) return { error: deny };
  await db.update(S.violationRecords).set({
    quantity, note, isActive: quantity > 0,
    history: addHistory(rec.history, quantity > 0 ? `${me.username} sửa ${rec.quantity} → ${quantity}` : `${me.username} xóa`),
  }).where(eq(S.violationRecords.id, id));
  return done(quantity > 0 ? "Đã cập nhật." : "Đã xóa lỗi.");
}

export async function createRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me) return { error: "Bạn chưa đăng nhập." };
  const id = toInt(fd.get("recordId"));
  const quantityNew = Number(fd.get("quantity"));
  const reason = String(fd.get("reason") ?? "").trim().slice(0, 1000);
  if (!id) return { error: "Hãy chọn lỗi của lớp." };
  if (!Number.isInteger(quantityNew) || quantityNew < 0) return { error: "Hãy nhập số lượng mà bạn muốn." };
  if (!reason) return { error: "Hãy nhập lý do của bạn." };
  const rec = await db.query.violationRecords.findFirst({ where: eq(S.violationRecords.id, id) });
  if (!rec || !rec.isActive) return { error: "Thông tin chấm điểm không tồn tại." };
  const deny = await canRequestChange(me, rec);
  if (deny) return { error: deny };
  const pending = await db.query.changeRequests.findFirst({ where: and(eq(S.changeRequests.recordId, id), eq(S.changeRequests.status, RequestStatus.PENDING)) });
  if (pending) return { error: "Lỗi này đã có yêu cầu đang chờ duyệt." };
  if (quantityNew === rec.quantity) return { error: "Số lần mới phải khác số lần hiện tại." };
  await db.insert(S.changeRequests).values({ recordId: id, createdBy: me.username, quantityNew, quantityOld: rec.quantity, reason });
  return done("Đã gửi yêu cầu thay đổi.");
}

export async function cancelRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  const id = toInt(fd.get("id"));
  if (!me || !id) return { error: "Không hợp lệ." };
  const r = await db.query.changeRequests.findFirst({ where: eq(S.changeRequests.id, id) });
  if (!r) return { error: "Yêu cầu thay đổi này đã được hủy." };
  if (r.status !== RequestStatus.PENDING) return { error: "Không thể hủy yêu cầu đã được xử lý." };
  if (r.createdBy !== me.username) {
    const rec = await db.query.violationRecords.findFirst({ where: eq(S.violationRecords.id, r.recordId) });
    if (!isAdminRole(me) || !rec || !(await classInScope(me, rec.classId))) return { error: "Bạn không có quyền." };
  }
  await db.delete(S.changeRequests).where(eq(S.changeRequests.id, id));
  return done("Đã hủy yêu cầu.");
}

export async function handleRequestAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me || !isAdminRole(me)) return { error: "Bạn không có quyền duyệt yêu cầu." };
  const id = toInt(fd.get("id"));
  const accept = fd.get("decision") === "accept";
  if (!id) return { error: "Thiếu yêu cầu." };
  try {
    await db.transaction(async (tx) => {
      const r = await tx.query.changeRequests.findFirst({ where: eq(S.changeRequests.id, id) });
      if (!r || r.status !== RequestStatus.PENDING) throw new Error("Yêu cầu đã được xử lý.");
      const rec = await tx.query.violationRecords.findFirst({ where: eq(S.violationRecords.id, r.recordId) });
      if (!rec) throw new Error("Bản ghi vi phạm không còn.");
      if (!(await classInScope(me, rec.classId))) throw new Error("Lớp này không thuộc phân hiệu bạn phụ trách.");
      if (accept) {
        if (rec.weekId) throw new Error("Ngày này đã được xếp hạng, không thể thay đổi.");
        await tx.update(S.violationRecords).set({
          quantity: r.quantityNew, isActive: r.quantityNew > 0,
          history: addHistory(rec.history, `${me.username} duyệt yêu cầu của ${r.createdBy}: ${rec.quantity} → ${r.quantityNew}`),
        }).where(eq(S.violationRecords.id, rec.id));
      }
      await tx.update(S.changeRequests).set({ status: accept ? RequestStatus.ACCEPTED : RequestStatus.REJECTED, handledBy: me.username })
        .where(eq(S.changeRequests.id, id));
    });
  } catch (e) {
    return { error: (e as Error).message };
  }
  revalidatePath("/", "layout");
  return done(accept ? "Yêu cầu thay đổi được chấp nhận." : "Đã từ chối yêu cầu.");
}

/** Quản trị viên sửa một lỗi vi phạm ngay trên trang Danh sách vi phạm: đổi lỗi, số lần, ghi chú (số lần 0 = xóa). */
export async function adminEditRecordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await getCurrentUser();
  if (!me || !isAdminRole(me)) return { error: "Chỉ quản trị viên mới được sửa vi phạm." };
  const id = toInt(fd.get("id"));
  const violationId = toInt(fd.get("violationId"));
  const quantity = Number(fd.get("quantity"));
  const note = String(fd.get("note") ?? "").trim().slice(0, 1000);
  if (!id || !violationId) return { error: "Thiếu thông tin lỗi vi phạm." };
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 100) return { error: "Số lần không hợp lệ (0–100)." };
  const rec = await db.query.violationRecords.findFirst({ where: eq(S.violationRecords.id, id) });
  if (!rec) return { error: "Không tìm thấy lỗi vi phạm." };
  if (!(await classInScope(me, rec.classId))) return { error: "Lớp này không thuộc phân hiệu bạn phụ trách." };
  if (rec.weekId) return { error: "Ngày này đã được xếp hạng tuần. Muốn sửa, hãy xóa xếp hạng tuần đó trước (Quản lý → Xếp hạng thi đua)." };
  const vio = await db.query.violations.findFirst({ where: eq(S.violations.id, violationId) });
  if (!vio) return { error: "Lỗi vi phạm không hợp lệ." };

  const changes: string[] = [];
  if (violationId !== rec.violationId) {
    const old = await db.query.violations.findFirst({ where: eq(S.violations.id, rec.violationId) });
    changes.push(`đổi lỗi "${old?.description ?? ""}" → "${vio.description}"`);
  }
  if (quantity !== rec.quantity) changes.push(quantity > 0 ? `số lần ${rec.quantity} → ${quantity}` : "xóa lỗi");
  if (note !== rec.note) changes.push("sửa ghi chú");
  if (!changes.length) return { error: "Bạn chưa thay đổi gì." };

  await db.update(S.violationRecords).set({
    violationId, quantity: quantity > 0 ? quantity : rec.quantity, note, isActive: quantity > 0,
    history: addHistory(rec.history, `${me.username} ${changes.join(", ")}`),
  }).where(eq(S.violationRecords.id, id));
  revalidatePath("/vi-pham");
  return done(quantity > 0 ? "Đã lưu thay đổi." : "Đã xóa lỗi vi phạm.");
}
