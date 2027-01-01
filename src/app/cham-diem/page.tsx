import { and, asc, eq } from "drizzle-orm";
import { AlertTriangle, History } from "lucide-react";
import { db, schema } from "@/db";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { AutoSubmitSelect, PageHeader } from "@/components/ui";
import { addViolationsAction, updateRecordAction } from "@/app/actions/emulation";
import { requireUser } from "@/lib/auth";
import { inScope, isAdminRole } from "@/lib/campus";
import { DAY_NAMES, Role } from "@/lib/constants";
import { historyText } from "@/lib/history";
import { fmtDate, isValidDate, isoWeekday, today } from "@/lib/dates";
import { classList, toInt } from "@/lib/queries";
import { checkCanGrade, r2, redStarClassOn } from "@/lib/services/emulation";

export const metadata = { title: "Chấm điểm thi đua" };

export default async function GradingPage(props: PageProps<"/cham-diem">) {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.RED_STAR, Role.SUMMARY_GROUP);
  const sp = await props.searchParams;
  const t = today();
  const date = me.role === Role.RED_STAR ? t : isValidDate(sp.ngay) && sp.ngay <= t ? sp.ngay : t;
  const classes = (await classList()).filter((c) => inScope(me, c.campusId));
  let classId = toInt(sp.lop);
  let assigned: number | null = null;
  if (me.role === Role.RED_STAR) {
    assigned = await redStarClassOn(me.id, date);
    classId = assigned;
  }
  const cls = classes.find((c) => c.id === classId);
  const deny = cls ? await checkCanGrade(me, cls.id, date) : null;

  const [types, vios, records] = await Promise.all([
    db.select().from(schema.violationTypes).where(eq(schema.violationTypes.isActive, true)).orderBy(asc(schema.violationTypes.id)),
    db.select().from(schema.violations).where(eq(schema.violations.isActive, true)).orderBy(asc(schema.violations.id)),
    cls ? db.select({ r: schema.violationRecords, description: schema.violations.description, subtract: schema.violations.subtractGrade })
      .from(schema.violationRecords).innerJoin(schema.violations, eq(schema.violationRecords.violationId, schema.violations.id))
      .where(and(eq(schema.violationRecords.classId, cls.id), eq(schema.violationRecords.date, date), eq(schema.violationRecords.isActive, true)))
      .orderBy(asc(schema.violations.typeId)) : Promise.resolve([]),
  ]);
  // Web cũ cho xem khung giờ được phép chấm; hiện cho Sao đỏ / Nhóm tổng hợp biết trước
  const myTimes = isAdminRole(me) ? [] : await db.select().from(schema.enteringTimes)
    .where(eq(schema.enteringTimes.role, me.role)).orderBy(asc(schema.enteringTimes.day), asc(schema.enteringTimes.startTime));
  const totalSub = r2(records.reduce((s, x) => s + x.r.quantity * x.subtract, 0));

  return (
    <>
      <PageHeader title="Chấm điểm thi đua" sub={`${DAY_NAMES[isoWeekday(date)]}, ngày ${fmtDate(date)}`} />
      <div className="container-x py-8">
        {me.role === Role.RED_STAR ? (
          <div className="card card-pad mb-6">
            {cls ? <p>Hôm nay bạn được phân công chấm lớp <b className="text-brand-700">{cls.name}</b>.</p>
              : <p className="text-slate-600">Bạn chưa được phân công chấm lớp nào cho hôm nay.</p>}
          </div>
        ) : (
          <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
            <div><label className="label">Ngày chấm</label><input type="date" name="ngay" max={t} defaultValue={date} className="input" /></div>
            <div>
              <label className="label">Lớp</label>
              <AutoSubmitSelect name="lop" defaultValue={cls?.id ?? ""} className="input w-44">
                <option value="">— Chọn lớp —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </AutoSubmitSelect>
            </div>
            <button className="btn-primary">Mở</button>
          </form>
        )}

        {myTimes.length > 0 && (
          <details className="card card-pad mb-6 text-sm">
            <summary className="cursor-pointer font-semibold text-slate-700">Khung giờ bạn được phép chấm điểm</summary>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {myTimes.map((x) => <li key={x.id}>{DAY_NAMES[x.day]}: <span className="tabular-nums">{x.startTime.slice(0, 5)} – {x.endTime.slice(0, 5)}</span></li>)}
            </ul>
          </details>
        )}

        {cls && (
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div>
              {deny && <div className="alert-error mb-4 flex items-center gap-2"><AlertTriangle className="h-4 w-4" />{deny}</div>}
              <ActionForm action={addViolationsAction} resetOnSuccess className="space-y-4">
                <input type="hidden" name="date" value={date} />
                <input type="hidden" name="classId" value={cls.id} />
                {types.map((tp) => (
                  <section key={tp.id} className="card overflow-hidden">
                    <div className="border-b border-slate-100 bg-slate-50 px-5 py-3 font-semibold">{tp.name} <span className="text-sm font-normal text-slate-500">(tối đa {tp.totalGrade} điểm)</span></div>
                    <ul className="divide-y divide-slate-100">
                      {vios.filter((v) => v.typeId === tp.id).map((v) => (
                        <li key={v.id} className="grid gap-2 px-5 py-3 sm:grid-cols-[1fr_90px_180px] sm:items-center">
                          <label htmlFor={`q_${v.id}`} className="text-sm">{v.description} <span className="badge-red ml-1">−{v.subtractGrade}</span></label>
                          <input id={`q_${v.id}`} name={`q_${v.id}`} type="number" min={0} max={100} placeholder="0" className="input-sm text-center" disabled={!!deny} />
                          <input name={`n_${v.id}`} placeholder="Ghi chú (học sinh, vị trí…)" className="input-sm" disabled={!!deny} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
                {!deny && <div className="sticky bottom-4 flex justify-end"><SubmitButton className="btn-primary shadow-lg">Lưu vi phạm</SubmitButton></div>}
              </ActionForm>
            </div>

            <aside>
              <div className="card lg:sticky lg:top-24">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                  <h2 className="font-bold">Đã ghi cho lớp {cls.name}</h2>
                  <span className="badge-red">−{totalSub}</span>
                </div>
                {records.length ? (
                  <ul className="divide-y divide-slate-100">
                    {records.map(({ r, description, subtract }) => (
                      <li key={r.id} className="px-5 py-3">
                        <div className="text-sm">{description}</div>
                        <div className="mt-1 text-xs text-slate-500">−{r2(subtract * r.quantity)} điểm · {r.createdBy}{r.note && ` · ${r.note}`}</div>
                        {r.history && (
                          <details className="mt-1 text-xs text-slate-500"><summary className="flex cursor-pointer items-center gap-1"><History className="h-3 w-3" />Lịch sử</summary>
                            <pre className="mt-1 whitespace-pre-wrap font-sans">{historyText(r.history)}</pre></details>
                        )}
                        {!deny && !r.weekId && (
                          <ActionForm action={updateRecordAction} className="mt-2 flex flex-wrap items-center gap-2">
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="note" value={r.note} />
                            <input name="quantity" type="number" min={0} max={100} defaultValue={r.quantity} className="input-sm w-20" aria-label="Số lần" />
                            <SubmitButton className="btn-outline btn-sm">Cập nhật</SubmitButton>
                            <span className="text-xs text-slate-400">Nhập 0 để xóa</span>
                          </ActionForm>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : <p className="px-5 py-6 text-sm text-slate-500">Chưa có lỗi nào trong ngày.</p>}
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
