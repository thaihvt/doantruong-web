import { and, desc, eq, ilike, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { cancelRequestAction, createRequestAction, handleRequestAction } from "@/app/actions/emulation";
import { requireUser } from "@/lib/auth";
import { inScope, isAdminRole } from "@/lib/campus";
import { REQUEST_STATUS_NAMES, RequestStatus, Role } from "@/lib/constants";
import { fmtDate, isValidDate, today } from "@/lib/dates";
import { classAt, classList, classNameMap, toInt } from "@/lib/queries";

export const metadata = { title: "Yêu cầu sửa vi phạm" };
const S = schema;

const statusBadge = (s: number) => <span className={s === 0 ? "badge-amber" : s === 2 ? "badge-green" : "badge-red"}>{REQUEST_STATUS_NAMES[s]}</span>;

export default async function RequestsPage(props: PageProps<"/yeu-cau">) {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.MONITOR);
  const sp = await props.searchParams;
  const names = await classNameMap();
  const isAdmin = isAdminRole(me);
  const status = sp.tt === "all" ? null : sp.tt != null && ["0", "1", "2"].includes(String(sp.tt)) ? Number(sp.tt) : isAdmin ? RequestStatus.PENDING : null;

  // Bộ lọc như web cũ: lớp, ngày vi phạm, người yêu cầu
  const fClass = isAdmin ? toInt(sp.lop) : null;
  const fDate = isAdmin && isValidDate(sp.ngay) ? sp.ngay : null;
  const fBy = isAdmin ? String(sp.nguoi ?? "").trim().slice(0, 50) : "";
  const classes = isAdmin ? (await classList()).filter((c) => inScope(me, c.campusId)) : [];
  const requests = await db.select({
    q: S.changeRequests, date: S.violationRecords.date, classId: S.violationRecords.classId, description: S.violations.description,
  }).from(S.changeRequests)
    .innerJoin(S.violationRecords, eq(S.changeRequests.recordId, S.violationRecords.id))
    .innerJoin(S.violations, eq(S.violationRecords.violationId, S.violations.id))
    .where(and(status != null ? eq(S.changeRequests.status, status) : undefined, isAdmin ? undefined : eq(S.changeRequests.createdBy, me.username),
      isAdmin && me.campusId ? classAt(S.violationRecords.classId, me.campusId) : undefined,
      fClass ? eq(S.violationRecords.classId, fClass) : undefined, fDate ? eq(S.violationRecords.date, fDate) : undefined,
      fBy ? ilike(S.changeRequests.createdBy, `%${fBy.replace(/[%_\\]/g, "")}%`) : undefined))
    .orderBy(desc(S.changeRequests.id)).limit(200);

  const todayRecords = !isAdmin && me.classId
    ? await db.select({ r: S.violationRecords, description: S.violations.description }).from(S.violationRecords)
      .innerJoin(S.violations, eq(S.violationRecords.violationId, S.violations.id))
      .where(and(eq(S.violationRecords.classId, me.classId), eq(S.violationRecords.date, today()), eq(S.violationRecords.isActive, true)))
    : [];
  const pendingIds = new Set(todayRecords.length
    ? (await db.select({ id: S.changeRequests.recordId }).from(S.changeRequests)
      .where(and(eq(S.changeRequests.status, RequestStatus.PENDING), inArray(S.changeRequests.recordId, todayRecords.map((x) => x.r.id))))).map((x) => x.id)
    : []);

  return (
    <>
      <PageHeader title="Yêu cầu sửa vi phạm" sub={isAdmin ? "Duyệt các đề nghị thay đổi số lần vi phạm của lớp trưởng" : `Lớp ${me.classId ? names.get(me.classId) : ""}: gửi đề nghị nếu lớp bị ghi lỗi chưa đúng (trong ngày)`}>
        <form className="flex flex-wrap items-center gap-2">
          <AutoSubmitSelect name="tt" defaultValue={status == null ? "all" : String(status)} className="input w-40">
            <option value="all">Tất cả</option><option value="0">Chờ duyệt</option><option value="2">Chấp nhận</option><option value="1">Từ chối</option>
          </AutoSubmitSelect>
          {isAdmin && (
            <>
              <AutoSubmitSelect name="lop" defaultValue={fClass ?? ""} className="input w-36" aria-label="Lớp">
                <option value="">Mọi lớp</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </AutoSubmitSelect>
              <input type="date" name="ngay" defaultValue={fDate ?? ""} className="input w-44" aria-label="Ngày vi phạm" />
              <input name="nguoi" defaultValue={fBy} placeholder="Người yêu cầu" className="input w-44" />
              <button className="btn-primary">Lọc</button>
            </>
          )}
        </form>
      </PageHeader>
      <div className="container-x space-y-8 py-8">
        {!isAdmin && (
          <section>
            <h2 className="mb-3 text-lg font-bold">Lỗi của lớp hôm nay ({fmtDate(today())})</h2>
            {todayRecords.length ? (
              <div className="grid gap-4 md:grid-cols-2">
                {todayRecords.map(({ r, description }) => (
                  <div key={r.id} className="card card-pad">
                    <div className="text-sm font-semibold">{description}</div>
                    <div className="text-xs text-slate-500">Số lần: {r.quantity} · Người chấm: {r.createdBy}</div>
                    {r.weekId ? <p className="mt-2 text-xs text-slate-500">Đã xếp hạng.</p> : pendingIds.has(r.id) ? <p className="mt-2 badge-amber">Đang chờ duyệt</p> : (
                      <ActionForm action={createRequestAction} className="mt-3 space-y-2" resetOnSuccess>
                        <input type="hidden" name="recordId" value={r.id} />
                        <div className="flex gap-2">
                          <input name="quantity" type="number" min={0} defaultValue={r.quantity} className="input-sm w-24" aria-label="Số lần đúng" />
                          <input name="reason" placeholder="Lý do" className="input-sm flex-1" required />
                        </div>
                        <SubmitButton className="btn-primary btn-sm">Gửi yêu cầu</SubmitButton>
                      </ActionForm>
                    )}
                  </div>
                ))}
              </div>
            ) : <Empty>Hôm nay lớp không có lỗi nào.</Empty>}
          </section>
        )}

        <section>
          <h2 className="mb-3 text-lg font-bold">{isAdmin ? "Danh sách yêu cầu" : "Yêu cầu đã gửi"}</h2>
          {requests.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Ngày</th><th>Lớp</th><th>Lỗi</th><th className="text-right">Cũ → Mới</th><th>Lý do</th><th>Người gửi</th><th>Trạng thái</th><th /></tr></thead>
                <tbody>
                  {requests.map(({ q, date, classId, description }) => (
                    <tr key={q.id}>
                      <td className="whitespace-nowrap">{fmtDate(date)}</td>
                      <td className="whitespace-nowrap font-semibold">{names.get(classId)}</td>
                      <td>{description}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">{q.quantityOld} → <b>{q.quantityNew}</b></td>
                      <td>{q.reason}</td>
                      <td>{q.createdBy}</td>
                      <td>{statusBadge(q.status)}{q.handledBy && <div className="text-xs text-slate-400">{q.handledBy}</div>}</td>
                      <td className="whitespace-nowrap">
                        {q.status === RequestStatus.PENDING && (isAdmin ? (
                          <div className="flex gap-1">
                            <InlineAction action={handleRequestAction} fields={{ id: q.id, decision: "accept" }} className="btn-primary btn-sm">Duyệt</InlineAction>
                            <InlineAction action={handleRequestAction} fields={{ id: q.id, decision: "reject" }} className="btn-outline btn-sm" confirm="Từ chối yêu cầu này?">Từ chối</InlineAction>
                          </div>
                        ) : <InlineAction action={cancelRequestAction} fields={{ id: q.id }} confirm="Hủy yêu cầu này?">Hủy</InlineAction>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>Không có yêu cầu nào.</Empty>}
        </section>
      </div>
    </>
  );
}
