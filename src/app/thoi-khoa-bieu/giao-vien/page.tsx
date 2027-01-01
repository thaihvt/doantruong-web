import { and, asc, eq, or } from "drizzle-orm";
import { db, schema } from "@/db";
import TimetableGrid from "@/components/TimetableGrid";
import SearchSelect from "@/components/SearchSelect";
import { AutoSubmitSelect, Empty, PageHeader, Tabs } from "@/components/ui";
import { fmtDate, isValidDate } from "@/lib/dates";
import { MAIN_CAMPUS, campusList, classNameMap, toInt } from "@/lib/queries";
import { applyDateAsOf, applyDates, currentApplyDate, inCampus } from "@/lib/services/timetable";
import { requireView } from "@/lib/auth";

export const metadata = { title: "Thời khóa biểu giáo viên" };

export default async function TeacherTimetable(props: PageProps<"/thoi-khoa-bieu/giao-vien">) {
  await requireView("/thoi-khoa-bieu/giao-vien");
  const sp = await props.searchParams;
  const [teachers, dates, campuses, names] = await Promise.all([
    db.select().from(schema.teachers).where(eq(schema.teachers.isActive, true)).orderBy(asc(schema.teachers.identifier)),
    applyDates(), campusList(), classNameMap(),
  ]);
  // Mỗi phân hiệu có đợt áp dụng riêng: lấy đợt có hiệu lực vào ngày đang xem ở từng nơi
  const chosen = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : null;
  const current = await Promise.all([null, ...campuses].map(async (c) => ({
    campusId: c?.id ?? null, name: c?.name ?? MAIN_CAMPUS, date: chosen ? await applyDateAsOf(c?.id ?? null, chosen) : await currentApplyDate(c?.id ?? null),
  })));
  const live = current.filter((c) => c.date !== null);
  const apply = chosen ?? live.map((c) => c.date!).sort().at(-1) ?? null;
  const tid = toInt(sp.gv);
  const teacher = teachers.find((t) => t.id === tid);
  const entries = teacher && live.length
    ? (await db.select().from(schema.timetables)
      .where(and(eq(schema.timetables.teacherId, teacher.id), or(...live.map((c) => and(inCampus(c.campusId), eq(schema.timetables.applyFromDate, c.date!)))))))
      .map((t) => ({ ...t, label: `Lớp ${names.get(t.classId) ?? ""}`, extra: t.isAdditional }))
    : [];
  return (
    <>
      <PageHeader title="Thời khóa biểu" sub={!live.length ? "Chưa có thời khóa biểu" : campuses.length ? live.map((c) => `${c.name}: từ ${fmtDate(c.date!)}`).join(" · ") : `Áp dụng từ ngày ${fmtDate(live[0].date!)}`}>
        <Tabs active="gv" items={[{ key: "lop", href: "/thoi-khoa-bieu", label: "Theo lớp" }, { key: "gv", href: "/thoi-khoa-bieu/giao-vien", label: "Theo giáo viên" }]} />
      </PageHeader>
      <div className="container-x py-8">
        <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
          <div className="min-w-64 flex-1">
            <label className="label">Giáo viên</label>
            <SearchSelect key={teacher?.id ?? 0} name="gv" defaultValue={teacher ? String(teacher.id) : ""} placeholder="Gõ tên giáo viên, có dấu hoặc không dấu…"
              emptyText="Không tìm thấy giáo viên phù hợp."
              options={teachers.map((t) => ({ value: String(t.id), label: t.fullName || t.identifier, hint: t.fullName ? t.identifier : undefined }))} />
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
