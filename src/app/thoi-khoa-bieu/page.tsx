import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import TimetableGrid from "@/components/TimetableGrid";
import { AutoSubmitSelect, Empty, PageHeader, Tabs } from "@/components/ui";
import { fmtDate, isValidDate } from "@/lib/dates";
import { classList, groupByGrade, toInt } from "@/lib/queries";
import { applyDates, currentApplyDate } from "@/lib/services/timetable";

export const metadata = { title: "Thời khóa biểu lớp" };

export default async function ClassTimetable(props: PageProps<"/thoi-khoa-bieu">) {
  const sp = await props.searchParams;
  const [classes, dates, cur] = await Promise.all([classList(), applyDates(), currentApplyDate()]);
  const apply = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : cur;
  const classId = toInt(sp.lop);
  const cls = classes.find((c) => c.id === classId);

  const entries = cls && apply
    ? (await db.select({ t: schema.timetables, teacher: schema.teachers.fullName, tid: schema.teachers.identifier })
      .from(schema.timetables).leftJoin(schema.teachers, eq(schema.timetables.teacherId, schema.teachers.id))
      .where(and(eq(schema.timetables.classId, cls.id), eq(schema.timetables.applyFromDate, apply))))
      .map(({ t, teacher, tid }) => ({ ...t, label: teacher || tid || "", extra: t.isAdditional }))
    : [];

  return (
    <>
      <PageHeader title="Thời khóa biểu" sub={apply ? `Áp dụng từ ngày ${fmtDate(apply)}` : "Chưa có thời khóa biểu"}>
        <Tabs active="lop" items={[{ key: "lop", href: "/thoi-khoa-bieu", label: "Theo lớp" }, { key: "gv", href: "/thoi-khoa-bieu/giao-vien", label: "Theo giáo viên" }]} />
      </PageHeader>
      <div className="container-x py-8">
        <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
          <div>
            <label className="label">Ngày áp dụng</label>
            <AutoSubmitSelect name="ngay" defaultValue={apply ?? ""} className="input w-48">
              {dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </AutoSubmitSelect>
          </div>
          {cls && <input type="hidden" name="lop" value={cls.id} />}
        </form>

        <div className="mb-6 space-y-3">
          {groupByGrade(classes).map(([grade, list]) => (
            <div key={grade} className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-sm font-bold text-slate-500">Khối {grade}</span>
              {list.map((c) => (
                <Link key={c.id} href={`/thoi-khoa-bieu?${new URLSearchParams({ lop: String(c.id), ...(apply ? { ngay: apply } : {}) })}`}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ring-1 transition ${c.id === cls?.id ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-slate-700 ring-slate-200 hover:ring-brand-300"}`}>
                  {c.name}
                </Link>
              ))}
            </div>
          ))}
        </div>

        {!cls ? <Empty>Chọn một lớp để xem thời khóa biểu.</Empty>
          : entries.length ? (<><h2 className="mb-4 text-xl font-bold">Lớp {cls.name}</h2><TimetableGrid entries={entries} /></>)
          : <Empty>Lớp {cls.name} chưa có thời khóa biểu cho ngày áp dụng này.</Empty>}
      </div>
    </>
  );
}
