import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { Empty, PageHeader } from "@/components/ui";
import { addEnteringTimeAction, deleteEnteringTimeAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";
import { DAY_NAMES, ROLE_NAMES, Role } from "@/lib/constants";

export const metadata = { title: "Thời gian chấm điểm" };

export default async function EnteringTimesPage() {
  await requireAdmin();
  const rows = await db.select().from(schema.enteringTimes).orderBy(asc(schema.enteringTimes.role), asc(schema.enteringTimes.day), asc(schema.enteringTimes.startTime));
  return (
    <>
      <PageHeader title="Thời gian chấm điểm" sub="Sao đỏ và Nhóm tổng hợp điểm chỉ nhập được vi phạm trong các khung giờ này. Quản trị viên không bị giới hạn." />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-[1fr_340px]">
        {rows.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Chức vụ</th><th>Ngày</th><th>Thời gian</th><th /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="font-semibold">{ROLE_NAMES[r.role]}</td><td>{DAY_NAMES[r.day]}</td>
                    <td className="tabular-nums">{r.startTime.slice(0, 5)} – {r.endTime.slice(0, 5)}</td>
                    <td className="text-right"><InlineAction action={deleteEnteringTimeAction} fields={{ id: r.id }} confirm="Xóa khung giờ này?">Xóa</InlineAction></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty />}
        <aside>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm khung giờ</h2>
            <ActionForm action={addEnteringTimeAction} className="mt-4 space-y-3">
              <div><label className="label">Chức vụ</label>
                <select name="role" className="input">
                  <option value={Role.RED_STAR}>{ROLE_NAMES[Role.RED_STAR]}</option>
                  <option value={Role.SUMMARY_GROUP}>{ROLE_NAMES[Role.SUMMARY_GROUP]}</option>
                </select></div>
              <div><span className="label">Ngày trong tuần</span>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(DAY_NAMES).map(([d, n]) => (
                    <label key={d} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
                      <input type="checkbox" name="day" value={d} className="accent-brand-600" />{n}
                    </label>
                  ))}
                </div></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">Từ</label><input type="time" name="startTime" className="input" required /></div>
                <div><label className="label">Đến</label><input type="time" name="endTime" className="input" required /></div>
              </div>
              <SubmitButton className="btn-primary w-full">Thêm</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
