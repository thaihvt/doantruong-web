import { Download } from "lucide-react";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { addDays, fmtDate, isValidDate, isoWeekday, mondayOf, today } from "@/lib/dates";
import { DAY_NAMES } from "@/lib/constants";
import { classList, toInt } from "@/lib/queries";
import { violationRows } from "@/lib/violations";
import { r2 } from "@/lib/services/emulation";

export const metadata = { title: "Vi phạm theo ngày" };

export default async function ViolationsPage(props: PageProps<"/vi-pham">) {
  const sp = await props.searchParams;
  const t = today();
  const from = isValidDate(sp.tu) ? sp.tu : mondayOf(t);
  const to = isValidDate(sp.den) && sp.den >= from ? (sp.den < addDays(from, 92) ? sp.den : addDays(from, 92)) : t;
  const classId = toInt(sp.lop);
  const [classes, rows] = await Promise.all([classList(), violationRows({ from, to, classId })]);
  const name = new Map(classes.map((c) => [c.id, c.name]));
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r);
  const qs = new URLSearchParams({ tu: from, den: to, ...(classId ? { lop: String(classId) } : {}) });

  return (
    <>
      <PageHeader title="Danh sách vi phạm" sub={`Từ ${fmtDate(from)} đến ${fmtDate(to)}`} />
      <div className="container-x py-8">
        <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
          <div><label className="label">Từ ngày</label><input type="date" name="tu" defaultValue={from} className="input" /></div>
          <div><label className="label">Đến ngày</label><input type="date" name="den" defaultValue={to} className="input" /></div>
          <div>
            <label className="label">Lớp</label>
            <AutoSubmitSelect name="lop" defaultValue={classId ?? ""} className="input w-40">
              <option value="">Tất cả</option>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </AutoSubmitSelect>
          </div>
          <button className="btn-primary">Xem</button>
          {rows.length > 0 && <a href={`/vi-pham/xuat?${qs}`} className="btn-outline ml-auto"><Download className="h-4 w-4" />Xuất Excel</a>}
        </form>
        {!rows.length ? <Empty>Không có vi phạm nào trong khoảng thời gian này. 🎉</Empty> : (
          <div className="space-y-6">
            {[...byDate.entries()].map(([d, list]) => (
              <section key={d}>
                <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">{DAY_NAMES[isoWeekday(d)]}, {fmtDate(d)}
                  <span className="badge-gray">{list.length} lỗi</span></h2>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Lớp</th><th>Nội quy</th><th>Lỗi vi phạm</th><th className="text-right">Số lần</th><th className="text-right">Điểm trừ</th><th>Ghi chú</th></tr></thead>
                    <tbody>
                      {list.map((r) => (
                        <tr key={r.id}>
                          <td className="whitespace-nowrap font-semibold">{name.get(r.classId)}</td>
                          <td className="text-slate-500">{r.typeName}</td>
                          <td>{r.description}</td>
                          <td className="text-right tabular-nums">{r.quantity}</td>
                          <td className="text-right font-semibold tabular-nums text-flag-600">−{r2(r.quantity * r.subtract)}</td>
                          <td className="text-slate-500">{r.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
