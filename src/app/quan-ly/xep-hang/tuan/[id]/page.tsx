import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { PageHeader, RankBadge } from "@/components/ui";
import { saveRankWeekAction, updateWeekScoresAction } from "@/app/actions/manage";
import { requireAnyAdmin } from "@/lib/auth";
import { inScope } from "@/lib/campus";
import { DAY_NAMES } from "@/lib/constants";
import { fmtDate, isoWeekday } from "@/lib/dates";
import { classNameMap, toInt } from "@/lib/queries";
import { requireSchool } from "@/lib/tenant";
import { unrankedDates } from "@/lib/services/emulation";

export const metadata = { title: "Xếp hạng tuần" };
const S = schema;

export default async function WeekAdmin(props: PageProps<"/quan-ly/xep-hang/tuan/[id]">) {
  const me = await requireAnyAdmin();
  const school = await requireSchool();
  const id = toInt((await props.params).id);
  const week = id ? await db.query.weeks.findFirst({ where: eq(S.weeks.id, id) }) : null;
  if (!week || !inScope(me, week.campusId)) notFound();
  const campus = week.campusId ? await db.query.campuses.findFirst({ where: eq(S.campuses.id, week.campusId) }) : null;
  const [rows, names, own, free] = await Promise.all([
    db.select().from(S.rankWeeks).where(eq(S.rankWeeks.weekId, week.id)).orderBy(asc(S.rankWeeks.rank)),
    classNameMap(),
    db.selectDistinct({ d: S.violationRecords.date }).from(S.violationRecords).where(eq(S.violationRecords.weekId, week.id)),
    unrankedDates(week.campusId),
  ]);
  const ownDates = own.map((o) => o.d);
  const allDates = [...new Set([...ownDates, ...free])].sort();
  const locked = !!week.monthId;

  return (
    <>
      <PageHeader title={`Xếp hạng tuần ${week.week}${campus ? ` ${campus.name}` : ""}`} crumbs={[{ href: `/quan-ly/xep-hang${campus ? `?co-so=${campus.id}` : ""}`, label: "Quản lý xếp hạng" }]}
        sub={locked ? "Tuần đã được gộp vào xếp hạng tháng nên không thể sửa." : "Sửa điểm học tập, phong trào, lao động rồi bấm Lưu để xếp hạng lại."}>
        <Link href={`/xep-hang?loai=tuan&nam=${week.yearId}&id=${week.id}${campus ? `&co-so=${campus.id}` : ""}`} className="btn-outline">Xem bảng xếp hạng</Link>
      </PageHeader>
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_320px]">
        <ActionForm action={updateWeekScoresAction}>
          <input type="hidden" name="weekId" value={week.id} />
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Hạng</th><th>Lớp</th><th className="text-right">Nề nếp</th>
                <th>Học tập (≤{school.maxLearning})</th><th>Phong trào (≤{school.maxMovement})</th><th>Lao động (≤{school.maxLabor})</th><th className="text-right">Tổng</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td><RankBadge rank={r.rank} /></td>
                    <td className="font-semibold">{names.get(r.classId)}</td>
                    <td className="text-right tabular-nums">{r.emulationGrade.toFixed(2)}</td>
                    {(["l", "m", "b"] as const).map((k) => (
                      <td key={k}><input name={`${k}_${r.classId}`} defaultValue={k === "l" ? r.learningGrade : k === "m" ? r.movementGrade : r.laborGrade}
                        className="input-sm w-24" inputMode="decimal" disabled={locked} /></td>
                    ))}
                    <td className="text-right font-bold tabular-nums text-brand-700">{r.totalGrade.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!locked && <div className="sticky bottom-4 mt-4 flex justify-end"><SubmitButton className="btn-primary shadow-lg">Lưu điểm và xếp hạng lại</SubmitButton></div>}
        </ActionForm>
        <aside className="space-y-6">
          {!locked && (
            <div className="card card-pad">
              <h2 className="font-bold">Ngày thuộc tuần</h2>
              <p className="mt-1 text-xs text-slate-500">Thay đổi ngày sẽ tính lại điểm nề nếp (giữ nguyên điểm đã nhập tay).</p>
              <ActionForm action={saveRankWeekAction} className="mt-3 space-y-3">
                <input type="hidden" name="weekId" value={week.id} /><input type="hidden" name="yearId" value={week.yearId} /><input type="hidden" name="campusId" value={week.campusId ?? ""} />
                <div><label className="label">Tuần số</label><input name="week" type="number" min={1} defaultValue={week.week} className="input-sm w-24" /></div>
                <div className="space-y-1.5">
                  {allDates.map((d) => (
                    <label key={d} className="flex items-center gap-2 text-sm"><input type="checkbox" name="dates" value={d} defaultChecked={ownDates.includes(d)} className="h-4 w-4 accent-brand-600" />{DAY_NAMES[isoWeekday(d)]} {fmtDate(d)}</label>
                  ))}
                  {!allDates.length && <p className="text-sm text-slate-500">Tuần này không có ngày chấm điểm nào.</p>}
                </div>
                <SubmitButton className="btn-outline btn-sm">Tính lại tuần</SubmitButton>
              </ActionForm>
            </div>
          )}
          {week.history && <div className="card card-pad"><h2 className="font-bold">Lịch sử</h2><pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-slate-600">{week.history}</pre></div>}
        </aside>
      </div>
    </>
  );
}
