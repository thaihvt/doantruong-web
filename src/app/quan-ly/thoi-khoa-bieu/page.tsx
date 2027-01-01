import { count, desc } from "drizzle-orm";
import { FileSpreadsheet } from "lucide-react";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import CampusSelect from "@/components/CampusSelect";
import { PageHeader } from "@/components/ui";
import { deleteTimetableAction, uploadTimetableAction } from "@/app/actions/manage";
import { requireUser } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { fmtDate, today } from "@/lib/dates";
import { MAIN_CAMPUS, campusList } from "@/lib/queries";
import { inCampus } from "@/lib/services/timetable";

export const metadata = { title: "Cập nhật thời khóa biểu" };

export default async function ManageTimetable() {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.TIMETABLE_MANAGER);
  const S = schema;
  const campuses = await campusList();
  const mine = campuses.find((c) => c.id === me.campusId); // người phụ trách một phân hiệu chỉ thấy phân hiệu đó
  const versions = await db.select({ campusId: S.timetables.campusId, d: S.timetables.applyFromDate, n: count() }).from(S.timetables)
    .where(me.campusId ? inCampus(me.campusId) : undefined)
    .groupBy(S.timetables.campusId, S.timetables.applyFromDate).orderBy(desc(S.timetables.applyFromDate));
  const campusName = (id: number | null) => campuses.find((c) => c.id === id)?.name ?? MAIN_CAMPUS;
  return (
    <>
      <PageHeader title={mine ? `Thời khóa biểu ${mine.name}` : "Cập nhật thời khóa biểu"} sub="Tải file Excel TKB theo mẫu, chọn ngày bắt đầu áp dụng" />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Tải lên TKB mới</h2>
          <ActionForm action={uploadTimetableAction} className="mt-4 space-y-4">
            {!mine && <CampusSelect campuses={campuses} label="Nhập cho" />}
            <div><label className="label">Ngày áp dụng</label><input type="date" name="applyDate" defaultValue={today()} className="input" required /></div>
            <div><label className="label">File Excel (.xlsx)</label>
              <input type="file" name="file" accept=".xlsx" required className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-semibold file:text-brand-700 hover:file:bg-brand-100" /></div>
            <p className="text-xs text-slate-500">Nếu ngày áp dụng đã có TKB, dữ liệu cũ của ngày đó sẽ bị ghi đè.{campuses.length > 0 && !mine && " Mỗi cơ sở có thời khóa biểu riêng, nhập nơi này không ảnh hưởng nơi khác."}</p>
            <SubmitButton>Nhập thời khóa biểu</SubmitButton>
          </ActionForm>
          <div className="mt-6 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
            <div className="flex items-center gap-2 font-semibold text-slate-800"><FileSpreadsheet className="h-4 w-4 text-emerald-600" />Mẫu file (giữ như hệ thống cũ)</div>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Hai sheet tên <b>TKB Sang</b> và <b>TKB Chiều</b>.</li>
              <li>Hàng 5, từ cột D: định danh lớp (ví dụ 10T, 11A1). Hai cột cùng lớp liền nhau thì cột sau là tiết tăng cường.</li>
              <li>Sáng: 30 hàng tiếp theo = Thứ 2 đến Thứ 7, mỗi ngày 5 tiết.</li>
              <li>Chiều: 24 hàng tiếp theo = mỗi ngày 4 hàng (tiết 1, 2 tuần chẵn; tiết 1, 2 tuần lẻ).</li>
              <li>Mỗi ô: <code>Môn-ĐịnhDanhGV</code>, ví dụ <code>T-BHương</code>. Định danh GV phải khớp danh sách giáo viên.</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              {campuses.length > 0 && !mine ? [null, ...campuses].map((c) => (
                <a key={c?.id ?? 0} href={`/quan-ly/thoi-khoa-bieu/mau?campusId=${c?.id ?? ""}`} className="btn-outline btn-sm">File mẫu {c?.name ?? MAIN_CAMPUS}</a>
              )) : <a href="/quan-ly/thoi-khoa-bieu/mau" className="btn-outline btn-sm">Tải file mẫu</a>}
            </div>
          </div>
        </div>
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Các phiên bản TKB</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {versions.map((v) => (
              <li key={`${v.campusId}-${v.d}`} className="flex items-center justify-between py-3">
                <span>Áp dụng từ <b>{fmtDate(v.d)}</b> <span className="text-sm text-slate-500">· {v.n} tiết</span>{campuses.length > 0 && !mine && <span className="block text-xs text-slate-500">{campusName(v.campusId)}</span>}</span>
                <span className="flex gap-2">
                  {!campuses.length && <a href={`/thoi-khoa-bieu?ngay=${v.d}`} className="btn-ghost btn-sm">Xem</a>}
                  <InlineAction action={deleteTimetableAction} fields={{ applyDate: v.d, campusId: v.campusId ?? "" }} className="btn-outline btn-sm text-red-600" confirm={`Xóa TKB${campuses.length ? ` của ${campusName(v.campusId)}` : ""} áp dụng từ ${fmtDate(v.d)}?`}>Xóa</InlineAction>
                </span>
              </li>
            ))}
            {!versions.length && <li className="py-3 text-slate-500">Chưa có thời khóa biểu.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
