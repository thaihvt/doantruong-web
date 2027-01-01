import { asc, eq } from "drizzle-orm";
import { Download } from "lucide-react";
import { db, schema } from "@/db";
import EditViolationDialog from "@/components/EditViolationDialog";
import { requireView } from "@/lib/auth";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { addDays, fmtDate, isValidDate, isoWeekday, mondayOf, today } from "@/lib/dates";
import { inScope, isAdminRole } from "@/lib/campus";
import { DAY_NAMES } from "@/lib/constants";
import { MAIN_CAMPUS, campusList, classList, toInt } from "@/lib/queries";
import { violationRows } from "@/lib/violations";
import { gradesOf } from "@/lib/tenant";
import { historyText } from "@/lib/history";
import { r2 } from "@/lib/services/emulation";

export const metadata = { title: "Vi phạm theo ngày" };

export default async function ViolationsPage(props: PageProps<"/vi-pham">) {
  const { school, user: me } = await requireView("/vi-pham", true);
  const grades = gradesOf(school);
  const sp = await props.searchParams;
  const t = today();
  const from = isValidDate(sp.tu) ? sp.tu : mondayOf(t);
  const to = isValidDate(sp.den) && sp.den >= from ? (sp.den < addDays(from, 92) ? sp.den : addDays(from, 92)) : t;
  const classId = toInt(sp.lop);
  const grade = grades.includes(Number(sp.khoi)) ? Number(sp.khoi) : null;
  const giftedId = toInt(sp.he);
  const [classes, allClasses, campuses, allRows] = await Promise.all([classList(), classList(false), campusList(), violationRows({ from, to, classId })]);
  // Quản trị viên được sửa vi phạm ngay trên trang này
  const isAdmin = isAdminRole(me);
  // Trường có phân hiệu: "" là mọi nơi, "0" là cơ sở chính
  const place = campuses.length && sp["co-so"] ? toInt(sp["co-so"]) ?? 0 : "";
  const vioOptions = isAdmin
    ? await db.select({ id: schema.violations.id, description: schema.violations.description, subtract: schema.violations.subtractGrade, typeName: schema.violationTypes.name })
      .from(schema.violations).innerJoin(schema.violationTypes, eq(schema.violations.typeId, schema.violationTypes.id))
      .where(eq(schema.violations.isActive, true)).orderBy(asc(schema.violationTypes.id), asc(schema.violations.id))
    : [];
  const vioGroups = [...new Set(vioOptions.map((v) => v.typeName))].map((t) => [t, vioOptions.filter((v) => v.typeName === t)] as const);
  const name = new Map(allClasses.map((c) => [c.id, c.name]));
  // Lọc theo khối và hệ chuyên (web cũ có ở trang "Xem lịch sử vi phạm")
  const info = new Map(allClasses.map((c) => [c.id, c]));
  const rows = allRows.filter((r) => (place === "" || (info.get(r.classId)?.campusId ?? 0) === place) && (!grade || info.get(r.classId)?.grade === grade) && (!giftedId || info.get(r.classId)?.giftedClassId === giftedId));
  const gifted = [...new Map(allClasses.map((c) => [c.giftedClassId, c.gifted])).entries()].sort((a, b) => a[1].localeCompare(b[1], "vi"));
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) (byDate.get(r.date) ?? byDate.set(r.date, []).get(r.date)!).push(r);
  const qs = new URLSearchParams({ tu: from, den: to, ...(classId ? { lop: String(classId) } : {}), ...(grade ? { khoi: String(grade) } : {}), ...(giftedId ? { he: String(giftedId) } : {}), ...(place !== "" ? { "co-so": String(place) } : {}) });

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
          {campuses.length > 0 && (
            <div>
              <label className="label">Cơ sở</label>
              <AutoSubmitSelect name="co-so" defaultValue={place} className="input w-48">
                <option value="">Tất cả</option>
                {[{ id: 0, name: MAIN_CAMPUS }, ...campuses].map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </AutoSubmitSelect>
            </div>
          )}
          <div>
            <label className="label">Khối</label>
            <AutoSubmitSelect name="khoi" defaultValue={grade ?? ""} className="input w-28">
              <option value="">Tất cả</option>
              {grades.map((g) => <option key={g} value={g}>{g}</option>)}
            </AutoSubmitSelect>
          </div>
          <div>
            <label className="label">{school.groupLabel}</label>
            <AutoSubmitSelect name="he" defaultValue={giftedId ?? ""} className="input w-40">
              <option value="">Tất cả</option>
              {gifted.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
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
                    <thead><tr><th>Lớp</th><th>Nội quy</th><th>Lỗi vi phạm</th><th className="text-right">Số lần</th><th className="text-right">Điểm trừ</th><th>Ghi chú</th><th>Người chấm</th><th>Lịch sử sửa</th>{isAdmin && <th className="text-right">Sửa</th>}</tr></thead>
                    <tbody>
                      {list.map((r) => (
                        <tr key={r.id}>
                          <td className="whitespace-nowrap font-semibold">{name.get(r.classId)}</td>
                          <td className="text-slate-500">{r.typeName}</td>
                          <td>{r.description}</td>
                          <td className="text-right tabular-nums">{r.quantity}</td>
                          <td className="text-right font-semibold tabular-nums text-flag-600">−{r2(r.quantity * r.subtract)}</td>
                          <td className="text-slate-500">{r.note}</td>
                          <td className="whitespace-nowrap text-slate-500">{r.createdBy}</td>
                          <td className="text-xs text-slate-500">
                            {historyText(r.history) && (
                              <details><summary className="cursor-pointer text-brand-700">Xem</summary>
                                <div className="mt-1 whitespace-pre-line">{historyText(r.history)}</div></details>
                            )}
                          </td>
                          {isAdmin && (
                            <td className="text-right">
                              {!me || !inScope(me, info.get(r.classId)?.campusId ?? null) ? null : r.weekId ? <span className="text-xs text-slate-400" title="Ngày này đã được xếp hạng tuần">Đã xếp hạng</span>
                                : <EditViolationDialog record={r} title={`${name.get(r.classId)} · ${fmtDate(r.date)}`} groups={vioGroups} />}
                            </td>
                          )}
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
