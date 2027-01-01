import Link from "next/link";
import { Download, Trophy } from "lucide-react";
import { AutoSubmitSelect, Empty, PageHeader, RankBadge, Tabs } from "@/components/ui";
import { SchoolYearPicker } from "@/components/SchoolYearPicker";
import { LEVELS, periodHistory, periodsOf, rankTable, type Level } from "@/lib/rankings";
import { historyText } from "@/lib/history";
import { campusList, toInt, yearList } from "@/lib/queries";
import { today } from "@/lib/dates";
import { requireView } from "@/lib/auth";
import { viewCampus } from "@/lib/campus";
import CampusTabs from "@/components/CampusTabs";

export const metadata = { title: "Xếp hạng thi đua" };

export default async function RankingPage(props: PageProps<"/xep-hang">) {
  const { user } = await requireView("/xep-hang");
  const sp = await props.searchParams;
  const level = (LEVELS.find((l) => l.key === sp.loai)?.key ?? "tuan") as Level;
  const years = await yearList();
  const t = today();
  const defYear = years.find((y) => y.fromDate <= t && y.toDate >= t) ?? years[0];
  const year = years.find((y) => y.id === toInt(sp.nam)) ?? defYear;
  const campuses = await campusList();
  const campusId = viewCampus(sp["co-so"], campuses, user);
  const coSo: Record<string, string> = campuses.length ? { "co-so": String(campusId ?? 0) } : {};
  const periods = year ? await periodsOf(level, year.id, campusId) : [];
  const period = periods.find((p) => p.id === toInt(sp.id)) ?? periods[0];
  const [data, history] = period ? await Promise.all([rankTable(level, period.id, campusId), periodHistory(level, period.id)]) : [null, ""];
  const classId = toInt(sp.lop);
  const shown = data ? (classId ? data.rows.filter((r) => r.classId === classId) : data.rows) : [];
  const classOptions = data ? [...data.rows].sort((a, b) => a.className.localeCompare(b.className, "vi", { numeric: true })) : [];
  const podium = data?.rows.slice(0, 3) ?? [];
  const q = (l: string) => `/xep-hang?${new URLSearchParams({ loai: l, ...(year ? { nam: String(year.id) } : {}), ...coSo })}`;

  return (
    <>
      <PageHeader title="Xếp hạng thi đua" sub="Kết quả thi đua nề nếp, học tập, phong trào, lao động của các chi đoàn">
        <Tabs active={level} items={LEVELS.map((l) => ({ key: l.key, label: l.label, href: q(l.key) }))} />
      </PageHeader>
      <div className="container-x py-8">
        <CampusTabs path="/xep-hang" campuses={campuses} value={campusId} params={{ loai: level, ...(year ? { nam: String(year.id) } : {}) }} />
        <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
          <input type="hidden" name="loai" value={level} />
          {campuses.length > 0 && <input type="hidden" name="co-so" value={campusId ?? 0} />}
          <SchoolYearPicker years={years} value={year?.id} />
          {level !== "nam" && (
            <div>
              <label className="label">{LEVELS.find((l) => l.key === level)!.label}</label>
              <AutoSubmitSelect name="id" defaultValue={period?.id ?? ""} className="input w-44">
                {periods.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
              </AutoSubmitSelect>
            </div>
          )}
          {data?.rows.length ? (
            <div>
              <label className="label">Lớp</label>
              <AutoSubmitSelect name="lop" defaultValue={classId ?? ""} className="input w-40">
                <option value="">Tất cả</option>
                {classOptions.map((r) => <option key={r.classId} value={r.classId}>{r.className}</option>)}
              </AutoSubmitSelect>
            </div>
          ) : null}
          {data?.rows.length ? (
            <a href={`/xep-hang/xuat?loai=${level}&id=${period!.id}${campusId ? `&co-so=${campusId}` : ""}`} className="btn-outline ml-auto"><Download className="h-4 w-4" />Xuất Excel</a>
          ) : null}
        </form>

        {!data?.rows.length ? <Empty>Chưa có xếp hạng cho mục đã chọn.</Empty> : (
          <>
            <div className="mb-8 grid gap-4 sm:grid-cols-3">
              {podium.map((r, i) => (
                <div key={r.classId} className={`card relative overflow-hidden p-6 text-center ${i === 0 ? "sm:order-2 sm:-mt-4 ring-2 ring-amber-300" : i === 1 ? "sm:order-1" : "sm:order-3"}`}>
                  <Trophy className={`mx-auto h-10 w-10 ${i === 0 ? "text-amber-500" : i === 1 ? "text-slate-400" : "text-orange-500"}`} />
                  <div className="mt-2 text-sm font-semibold text-slate-500">Hạng {r.rank}</div>
                  <div className="text-2xl font-extrabold text-slate-900">{r.className}</div>
                  <div className="mt-1 text-lg font-bold text-brand-700">{r.total.toFixed(2)} điểm</div>
                </div>
              ))}
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th className="w-20">Hạng</th><th>Lớp</th>{data.headers.map((h) => <th key={h} className="text-right">{h}</th>)}<th className="text-right">Tổng điểm</th></tr></thead>
                <tbody>
                  {shown.map((r) => (
                    <tr key={r.classId}>
                      <td><RankBadge rank={r.rank} /></td>
                      <td className="font-semibold"><Link href={`/vi-pham?lop=${r.classId}`} className="hover:text-brand-700">{r.className}</Link></td>
                      {r.cols.map((c, i) => <td key={i} className="text-right tabular-nums">{Number.isInteger(c) && level !== "tuan" ? c : c.toFixed(2)}</td>)}
                      <td className="text-right font-bold tabular-nums text-brand-700">{r.total.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {historyText(history) && (
              <details className="card card-pad mt-6">
                <summary className="cursor-pointer font-semibold text-slate-700">Lịch sử chỉnh sửa</summary>
                <div className="mt-2 whitespace-pre-line text-sm text-slate-600">{historyText(history)}</div>
              </details>
            )}
          </>
        )}
      </div>
    </>
  );
}
