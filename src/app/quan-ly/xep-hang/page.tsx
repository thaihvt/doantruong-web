import Link from "next/link";
import { and, asc, eq, max } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { SchoolYearPicker } from "@/components/SchoolYearPicker";
import { deleteRankAction, saveRankMonthAction, saveRankSemesterAction, saveRankWeekAction, saveRankYearAction } from "@/app/actions/manage";
import { requireAnyAdmin } from "@/lib/auth";
import { viewCampus } from "@/lib/campus";
import CampusTabs from "@/components/CampusTabs";
import { DAY_NAMES } from "@/lib/constants";
import { fmtDate, isoWeekday, today } from "@/lib/dates";
import { campusIs, campusList, toInt, yearList } from "@/lib/queries";
import { unrankedDates } from "@/lib/services/emulation";
import { unrankedMonths, unrankedWeeks } from "@/lib/services/ranking";

export const metadata = { title: "Quản lý xếp hạng" };
const S = schema;

function Section({ title, step, children }: { title: string; step: number; children: React.ReactNode }) {
  return (
    <section className="card card-pad">
      <h2 className="flex items-center gap-3 text-lg font-bold"><span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-sm text-white">{step}</span>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}
const Check = ({ name, value, label, checked }: { name: string; value: string | number; label: React.ReactNode; checked?: boolean }) => (
  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm has-checked:border-brand-500 has-checked:bg-brand-50">
    <input type="checkbox" name={name} value={value} defaultChecked={checked} className="h-4 w-4 accent-brand-600" />{label}
  </label>
);

export default async function RankAdmin(props: PageProps<"/quan-ly/xep-hang">) {
  const me = await requireAnyAdmin();
  const sp = await props.searchParams;
  const years = await yearList();
  const t = today();
  const year = years.find((y) => y.id === toInt(sp.nam)) ?? years.find((y) => y.fromDate <= t && y.toDate >= t) ?? years[0];
  if (!year) return <div className="container-x py-12"><p className="alert-info">Hãy tạo năm học trước trong mục <Link className="underline" href="/quan-ly/nam-hoc">Năm học</Link>.</p></div>;

  const campuses = await campusList();
  const campusId = me.campusId ?? viewCampus(sp["co-so"], campuses, me);
  const campus = campuses.find((c) => c.id === campusId);
  const coSo = campuses.length ? `&co-so=${campusId ?? 0}` : "";
  const campusInput = <input type="hidden" name="campusId" value={campusId ?? ""} />;
  const [dates, freeWeeks, freeMonths, weeks, months, semesters, [{ mw }], [{ mm }], [{ ms }]] = await Promise.all([
    unrankedDates(campusId), unrankedWeeks(year.id, campusId), unrankedMonths(year.id, campusId),
    db.select().from(S.weeks).where(and(eq(S.weeks.yearId, year.id), campusIs(S.weeks.campusId, campusId))).orderBy(asc(S.weeks.week)),
    db.select().from(S.months).where(and(eq(S.months.yearId, year.id), campusIs(S.months.campusId, campusId))).orderBy(asc(S.months.createdAt)),
    db.select().from(S.semesters).where(and(eq(S.semesters.yearId, year.id), campusIs(S.semesters.campusId, campusId))).orderBy(asc(S.semesters.semester)),
    db.select({ mw: max(S.weeks.week) }).from(S.weeks).where(and(eq(S.weeks.yearId, year.id), campusIs(S.weeks.campusId, campusId))),
    db.select({ mm: max(S.months.month) }).from(S.months).where(and(eq(S.months.yearId, year.id), campusIs(S.months.campusId, campusId))),
    db.select({ ms: max(S.semesters.semester) }).from(S.semesters).where(and(eq(S.semesters.yearId, year.id), campusIs(S.semesters.campusId, campusId))),
  ]);
  const yearDates = dates.filter((d) => d >= year.fromDate && d <= year.toDate);
  const del = (level: string, id: number) => <InlineAction action={deleteRankAction} fields={{ level, id }} className="text-xs text-red-600 hover:underline" confirm="Xóa xếp hạng này?">Xóa</InlineAction>;

  return (
    <>
      <PageHeader title={campus ? `Xếp hạng thi đua ${campus.name}` : "Quản lý xếp hạng thi đua"} sub="Tuần gom các ngày chấm điểm, tháng gom các tuần, học kỳ gom các tháng, năm gom các học kỳ">
        <form>{campuses.length > 0 && <input type="hidden" name="co-so" value={campusId ?? 0} />}<SchoolYearPicker years={years} value={year.id} /></form>
      </PageHeader>
      <div className="container-x py-8">
      <CampusTabs path="/quan-ly/xep-hang" campuses={campuses} value={campusId} params={{ nam: String(year.id) }} fixed={!!me.campusId} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Section step={1} title="Xếp hạng tuần">
          <ActionForm action={saveRankWeekAction} className="space-y-3">
            <input type="hidden" name="yearId" value={year.id} />{campusInput}
            <div><label className="label">Tuần số</label><input name="week" type="number" min={1} defaultValue={(mw ?? 0) + 1} className="input w-32" /></div>
            <div>
              <span className="label">Chọn các ngày chấm điểm chưa xếp hạng</span>
              {yearDates.length ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{yearDates.map((d) => <Check key={d} name="dates" value={d} checked label={<>{DAY_NAMES[isoWeekday(d)]} {fmtDate(d)}</>} />)}</div>
                : <p className="text-sm text-slate-500">Không có ngày chưa được xếp hạng.</p>}
            </div>
            <SubmitButton>Tạo xếp hạng tuần</SubmitButton>
          </ActionForm>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {weeks.map((w) => (
              <span key={w.id} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm">
                <Link href={`/quan-ly/xep-hang/tuan/${w.id}`} className="font-semibold hover:text-brand-700">Tuần {w.week}</Link>
                {w.monthId ? <span className="text-xs text-slate-400">đã vào tháng</span> : del("week", w.id)}
              </span>
            ))}
          </div>
        </Section>

        <Section step={2} title="Xếp hạng tháng">
          <ActionForm action={saveRankMonthAction} className="space-y-3" resetOnSuccess>
            <input type="hidden" name="yearId" value={year.id} />{campusInput}
            <div><label className="label">Tháng</label><input name="month" type="number" min={1} max={12} defaultValue={mm ? (mm % 12) + 1 : Number(t.slice(5, 7))} className="input w-32" /></div>
            <div><span className="label">Chọn các tuần</span>
              {freeWeeks.length ? <div className="flex flex-wrap gap-2">{freeWeeks.map((w) => <Check key={w.id} name="ids" value={w.id} label={`Tuần ${w.week}`} />)}</div>
                : <p className="text-sm text-slate-500">Không có tuần chưa được xếp hạng tháng.</p>}</div>
            <SubmitButton>Tạo xếp hạng tháng</SubmitButton>
          </ActionForm>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {months.map((m) => (
              <span key={m.id} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm">
                <Link href={`/xep-hang?loai=thang&nam=${year.id}&id=${m.id}${coSo}`} className="font-semibold hover:text-brand-700">Tháng {m.month}</Link>
                {m.semesterId ? <span className="text-xs text-slate-400">đã vào học kỳ</span> : del("month", m.id)}
              </span>
            ))}
          </div>
        </Section>

        <Section step={3} title="Xếp hạng học kỳ">
          <ActionForm action={saveRankSemesterAction} className="space-y-3" resetOnSuccess>
            <input type="hidden" name="yearId" value={year.id} />{campusInput}
            <div><label className="label">Học kỳ</label><input name="semester" type="number" min={1} max={3} defaultValue={(ms ?? 0) + 1} className="input w-32" /></div>
            <div><span className="label">Chọn các tháng</span>
              {freeMonths.length ? <div className="flex flex-wrap gap-2">{freeMonths.map((m) => <Check key={m.id} name="ids" value={m.id} label={`Tháng ${m.month}`} />)}</div>
                : <p className="text-sm text-slate-500">Không có tháng chưa được xếp hạng học kỳ.</p>}</div>
            <SubmitButton>Tạo xếp hạng học kỳ</SubmitButton>
          </ActionForm>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {semesters.map((s) => (
              <span key={s.id} className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-sm">
                <Link href={`/xep-hang?loai=hoc-ky&nam=${year.id}&id=${s.id}${coSo}`} className="font-semibold hover:text-brand-700">Học kỳ {s.semester}</Link>
                {s.rankedInYear ? <span className="text-xs text-slate-400">đã vào năm</span> : del("semester", s.id)}
              </span>
            ))}
          </div>
        </Section>

        <Section step={4} title="Xếp hạng năm học">
          <ActionForm action={saveRankYearAction} className="space-y-3">
            <input type="hidden" name="yearId" value={year.id} />{campusInput}
            <div><span className="label">Chọn các học kỳ</span>
              {semesters.length ? <div className="flex flex-wrap gap-2">{semesters.map((s) => <Check key={s.id} name="ids" value={s.id} checked label={`Học kỳ ${s.semester}`} />)}</div>
                : <p className="text-sm text-slate-500">Chưa có học kỳ nào.</p>}</div>
            {!campusId && year.rankedAt && <p className="text-sm text-slate-500">Đã xếp hạng năm ngày {fmtDate(year.rankedAt)}. Lưu lại sẽ tính lại.</p>}
            <SubmitButton>Xếp hạng năm học {year.fromYear}-{year.toYear}</SubmitButton>
          </ActionForm>
        </Section>
      </div>
      </div>
    </>
  );
}
