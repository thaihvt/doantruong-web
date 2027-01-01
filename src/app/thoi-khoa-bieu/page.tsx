import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import TimetableGrid from "@/components/TimetableGrid";
import { AutoSubmitSelect, Empty, PageHeader, Tabs } from "@/components/ui";
import { fmtDate, isValidDate } from "@/lib/dates";
import { classGroups, classList, toInt } from "@/lib/queries";
import { applyDates, currentApplyDate } from "@/lib/services/timetable";
import { requireView } from "@/lib/auth";

export const metadata = { title: "Thời khóa biểu lớp" };

export default async function ClassTimetable(props: PageProps<"/thoi-khoa-bieu">) {
  await requireView("/thoi-khoa-bieu");
  const sp = await props.searchParams;
  const classes = await classList();
  const classId = toInt(sp.lop);
  const cls = classes.find((c) => c.id === classId);
  const campusId = cls?.campusId ?? null;
  const [dates, cur] = await Promise.all([applyDates(campusId), currentApplyDate(campusId)]);
  const apply = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : cur;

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
            <label className="label">Lớp</label>
            <AutoSubmitSelect name="lop" defaultValue={cls?.id ?? ""} className="input w-72 max-w-full">
              <option value="">— Chọn lớp —</option>
              {classGroups(classes).map(({ label, items }) => (
                <optgroup key={label} label={label}>
                  {items.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </optgroup>
              ))}
            </AutoSubmitSelect>
          </div>
          <div>
            <label className="label">Ngày áp dụng</label>
            <AutoSubmitSelect name="ngay" defaultValue={apply ?? ""} className="input w-48">
              {dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </AutoSubmitSelect>
          </div>
          <noscript><button className="btn-primary">Xem</button></noscript>
        </form>

        {!cls ? <Empty>Chọn một lớp để xem thời khóa biểu.</Empty>
          : entries.length ? (<><h2 className="mb-4 text-xl font-bold">Lớp {cls.name}</h2><TimetableGrid entries={entries} /></>)
          : <Empty>Lớp {cls.name} chưa có thời khóa biểu cho ngày áp dụng này.</Empty>}
      </div>
    </>
  );
}
