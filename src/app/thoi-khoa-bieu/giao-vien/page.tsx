import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import TimetableGrid from "@/components/TimetableGrid";
import { AutoSubmitSelect, Empty, PageHeader, Tabs } from "@/components/ui";
import { fmtDate, isValidDate } from "@/lib/dates";
import { classNameMap, toInt } from "@/lib/queries";
import { applyDates, currentApplyDate } from "@/lib/services/timetable";

export const metadata = { title: "Thời khóa biểu giáo viên" };

export default async function TeacherTimetable(props: PageProps<"/thoi-khoa-bieu/giao-vien">) {
  const sp = await props.searchParams;
  const [teachers, dates, cur, names] = await Promise.all([
    db.select().from(schema.teachers).where(eq(schema.teachers.isActive, true)).orderBy(asc(schema.teachers.identifier)),
    applyDates(), currentApplyDate(), classNameMap(),
  ]);
  const apply = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : cur;
  const tid = toInt(sp.gv);
  const teacher = teachers.find((t) => t.id === tid);
  const entries = teacher && apply
    ? (await db.select().from(schema.timetables)
      .where(and(eq(schema.timetables.teacherId, teacher.id), eq(schema.timetables.applyFromDate, apply))))
      .map((t) => ({ ...t, label: `Lớp ${names.get(t.classId) ?? ""}`, extra: t.isAdditional }))
    : [];
  return (
    <>
      <PageHeader title="Thời khóa biểu" sub={apply ? `Áp dụng từ ngày ${fmtDate(apply)}` : "Chưa có thời khóa biểu"}>
        <Tabs active="gv" items={[{ key: "lop", href: "/thoi-khoa-bieu", label: "Theo lớp" }, { key: "gv", href: "/thoi-khoa-bieu/giao-vien", label: "Theo giáo viên" }]} />
      </PageHeader>
      <div className="container-x py-8">
        <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
          <div className="min-w-64 flex-1">
            <label className="label">Giáo viên</label>
            <AutoSubmitSelect name="gv" defaultValue={teacher?.id ?? ""} className="input">
              <option value="">— Chọn giáo viên —</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName ? `${t.fullName} (${t.identifier})` : t.identifier}</option>)}
            </AutoSubmitSelect>
          </div>
          <div>
            <label className="label">Ngày áp dụng</label>
            <AutoSubmitSelect name="ngay" defaultValue={apply ?? ""} className="input w-48">
              {dates.map((d) => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </AutoSubmitSelect>
          </div>
        </form>
        {!teacher ? <Empty>Chọn giáo viên để xem lịch dạy.</Empty>
          : entries.length ? (<><h2 className="mb-4 text-xl font-bold">{teacher.fullName || teacher.identifier}</h2><TimetableGrid entries={entries} /></>)
          : <Empty>Không có tiết dạy trong thời khóa biểu này.</Empty>}
      </div>
    </>
  );
}
