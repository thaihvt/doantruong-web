import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { Empty, PageHeader } from "@/components/ui";
import { deleteYearAction, saveYearAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { fmtDate, today } from "@/lib/dates";
import { yearList } from "@/lib/queries";

export const metadata = { title: "Quản lý năm học" };

export default async function YearsPage() {
  await requireAdmin();
  const years = await yearList();
  const t = today();
  return (
    <>
      <PageHeader title="Năm học" sub="Năm học dùng để gom vi phạm và xếp hạng thi đua" />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-[1fr_340px]">
        {years.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Năm học</th><th>Bắt đầu</th><th>Kết thúc</th><th /><th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.id}>
                    <td className="font-semibold">{y.fromYear} - {y.toYear}</td>
                    <td>{fmtDate(y.fromDate)}</td><td>{fmtDate(y.toDate)}</td>
                    <td>{y.fromDate <= t && y.toDate >= t && <span className="badge-green">Hiện tại</span>}</td>
                    <td className="whitespace-nowrap text-right">
                      <details className="relative inline-block text-left">
                        <summary className="btn-outline btn-sm cursor-pointer list-none">Sửa</summary>
                        <div className="absolute right-0 z-20 mt-2 w-72 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                          <ActionForm action={saveYearAction} className="space-y-3">
                            <input type="hidden" name="id" value={y.id} />
                            <div><label className="label">Ngày bắt đầu</label><input type="date" name="fromDate" defaultValue={y.fromDate} className="input-sm" /></div>
                            <div><label className="label">Ngày kết thúc</label><input type="date" name="toDate" defaultValue={y.toDate} className="input-sm" /></div>
                            <SubmitButton className="btn-primary btn-sm w-full">Lưu</SubmitButton>
                          </ActionForm>
                        </div>
                      </details>{" "}
                      <InlineAction action={deleteYearAction} fields={{ id: y.id }} className="btn-outline btn-sm text-red-600" confirm="Xóa năm học này?">Xóa</InlineAction>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>Danh sách năm học trống.</Empty>}
        <aside>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm năm học mới</h2>
            <ActionForm action={saveYearAction} className="mt-4 space-y-3" resetOnSuccess>
              <div><label className="label">Ngày bắt đầu</label><input type="date" name="fromDate" className="input" required /></div>
              <div><label className="label">Ngày kết thúc</label><input type="date" name="toDate" className="input" required /></div>
              <SubmitButton className="btn-primary w-full">Thêm năm học</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
