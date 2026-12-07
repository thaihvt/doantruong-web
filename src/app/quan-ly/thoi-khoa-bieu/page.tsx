import { count, desc } from "drizzle-orm";
import { FileSpreadsheet } from "lucide-react";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { deleteTimetableAction, uploadTimetableAction } from "@/app/actions/manage";
import { requireUser } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { fmtDate, today } from "@/lib/dates";

export const metadata = { title: "Cập nhật thời khóa biểu" };

export default async function ManageTimetable() {
  await requireUser(Role.ADMIN, Role.TIMETABLE_MANAGER);
  const S = schema;
  const versions = await db.select({ d: S.timetables.applyFromDate, n: count() }).from(S.timetables)
    .groupBy(S.timetables.applyFromDate).orderBy(desc(S.timetables.applyFromDate));
  return (
    <>
      <PageHeader title="Cập nhật thời khóa biểu" sub="Tải file Excel TKB theo mẫu, chọn ngày bắt đầu áp dụng" />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Tải lên TKB mới</h2>
          <ActionForm action={uploadTimetableAction} className="mt-4 space-y-4">
            <div><label className="label">Ngày áp dụng</label><input type="date" name="applyDate" defaultValue={today()} className="input" required /></div>
            <div><label className="label">File Excel (.xlsx)</label>
              <input type="file" name="file" accept=".xlsx" required className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-semibold file:text-brand-700 hover:file:bg-brand-100" /></div>
            <p className="text-xs text-slate-500">Nếu ngày áp dụng đã có TKB, dữ liệu cũ của ngày đó sẽ bị ghi đè.</p>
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
            <a href="/quan-ly/thoi-khoa-bieu/mau" className="btn-outline btn-sm mt-3">Tải file mẫu</a>
          </div>
        </div>
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Các phiên bản TKB</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {versions.map((v) => (
              <li key={v.d} className="flex items-center justify-between py-3">
                <span>Áp dụng từ <b>{fmtDate(v.d)}</b> <span className="text-sm text-slate-500">· {v.n} tiết</span></span>
                <span className="flex gap-2">
                  <a href={`/thoi-khoa-bieu?ngay=${v.d}`} className="btn-ghost btn-sm">Xem</a>
                  <InlineAction action={deleteTimetableAction} fields={{ applyDate: v.d }} className="btn-outline btn-sm text-red-600" confirm={`Xóa TKB áp dụng từ ${fmtDate(v.d)}?`}>Xóa</InlineAction>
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
