import { and, asc, desc, eq, lte, max } from "drizzle-orm";
import { viewCampus } from "@/lib/campus";
import CampusTabs from "@/components/CampusTabs";
import { db, schema } from "@/db";
import { Download } from "lucide-react";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { fmtDate, isValidDate, today } from "@/lib/dates";
import { campusList, classAt, classNameMap, groupByGrade, classList, toInt } from "@/lib/queries";
import { requireView } from "@/lib/auth";

export const metadata = { title: "Phân công trực tuần" };

export default async function AssignmentPage(props: PageProps<"/phan-cong">) {
  const { user } = await requireView("/phan-cong", true);
  const sp = await props.searchParams;
  const S = schema;
  const campuses = await campusList();
  const campusId = viewCampus(sp["co-so"], campuses, user);
  const here = classAt(S.redStarAssignments.classId, campusId);
  const dates = (await db.selectDistinct({ d: S.redStarAssignments.fromDate }).from(S.redStarAssignments).where(here).orderBy(desc(S.redStarAssignments.fromDate))).map((r) => r.d);
  const [{ cur }] = await db.select({ cur: max(S.redStarAssignments.fromDate) }).from(S.redStarAssignments).where(and(here, lte(S.redStarAssignments.fromDate, today())));
  const date = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : cur ?? dates[0];
  const [names, classes] = await Promise.all([classNameMap(), classList().then((l) => l.filter((c) => c.campusId === campusId))]);
  const rows = date ? await db.select({ classId: S.redStarAssignments.classId, starClass: S.users.classId, username: S.users.username, fullName: S.users.fullName })
    .from(S.redStarAssignments).innerJoin(S.users, eq(S.redStarAssignments.redStarId, S.users.id))
    .where(and(here, eq(S.redStarAssignments.fromDate, date))).orderBy(asc(S.users.username)) : [];
  // Lọc theo lớp được chấm và tên Sao đỏ (như web cũ)
  const classId = toInt(sp.lop);
  const star = String(sp.saodo ?? "").trim().toLowerCase().slice(0, 50);
  const byClass = new Map<number, typeof rows>();
  for (const r of rows) (byClass.get(r.classId) ?? byClass.set(r.classId, []).get(r.classId)!).push(r);
  for (const [cid, list] of byClass) {
    const hit = (!classId || cid === classId) && (!star || list.some((s) => `${s.username} ${s.fullName}`.toLowerCase().includes(star)));
    if (!hit) byClass.delete(cid);
  }

  return (
    <>
      <PageHeader title="Phân công trực tuần" sub={date ? `Áp dụng từ ngày ${fmtDate(date)}` : "Chưa có phân công"}>
        {date && <a href={`/phan-cong/xuat?ngay=${date}${campusId ? `&co-so=${campusId}` : ""}`} className="btn-outline"><Download className="h-4 w-4" />Tải Excel</a>}
      </PageHeader>
      <div className="container-x py-8">
        <CampusTabs path="/phan-cong" campuses={campuses} value={campusId} />
        {dates.length > 0 && (
          <form className="card card-pad mb-6 flex flex-wrap items-end gap-4">
            {campuses.length > 0 && <input type="hidden" name="co-so" value={campusId ?? 0} />}
            <div>
              <label className="label">Áp dụng từ ngày</label>
              <AutoSubmitSelect name="ngay" defaultValue={date} className="input w-48">
                {dates.map((d) => <option key={d} value={d}>Từ {fmtDate(d)}</option>)}
              </AutoSubmitSelect>
            </div>
            <div>
              <label className="label">Lớp được chấm</label>
              <AutoSubmitSelect name="lop" defaultValue={classId ?? ""} className="input w-40">
                <option value="">Tất cả</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </AutoSubmitSelect>
            </div>
            <div><label className="label">Sao đỏ</label><input name="saodo" defaultValue={star} placeholder="Tên đăng nhập / họ tên" className="input w-56" /></div>
            <button className="btn-primary">Tìm</button>
          </form>
        )}
        {!rows.length || !byClass.size ? <Empty /> : (
          <div className="space-y-8">
            {groupByGrade(classes.filter((c) => byClass.has(c.id))).map(([grade, list]) => (
              <section key={grade}>
                <h2 className="mb-3 text-lg font-bold">Khối {grade}</h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {list.map((c) => (
                    <div key={c.id} className="card p-4">
                      <div className="text-sm text-slate-500">Lớp được chấm</div>
                      <div className="text-xl font-extrabold text-brand-700">{c.name}</div>
                      <ul className="mt-3 space-y-1.5 text-sm">
                        {byClass.get(c.id)!.map((s) => (
                          <li key={s.username} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5">
                            <span className="truncate">{s.fullName || s.username}</span>
                            <span className="badge-red whitespace-nowrap">Sao đỏ {s.starClass ? names.get(s.starClass) : ""}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
