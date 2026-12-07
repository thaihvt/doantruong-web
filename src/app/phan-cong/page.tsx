import { and, asc, desc, eq, lte, max } from "drizzle-orm";
import { db, schema } from "@/db";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { fmtDate, isValidDate, today } from "@/lib/dates";
import { classNameMap, groupByGrade, classList } from "@/lib/queries";

export const metadata = { title: "Phân công trực tuần" };

export default async function AssignmentPage(props: PageProps<"/phan-cong">) {
  const sp = await props.searchParams;
  const S = schema;
  const dates = (await db.selectDistinct({ d: S.redStarAssignments.fromDate }).from(S.redStarAssignments).orderBy(desc(S.redStarAssignments.fromDate))).map((r) => r.d);
  const [{ cur }] = await db.select({ cur: max(S.redStarAssignments.fromDate) }).from(S.redStarAssignments).where(lte(S.redStarAssignments.fromDate, today()));
  const date = isValidDate(sp.ngay) && dates.includes(sp.ngay) ? sp.ngay : cur ?? dates[0];
  const [names, classes] = await Promise.all([classNameMap(), classList()]);
  const rows = date ? await db.select({ classId: S.redStarAssignments.classId, starClass: S.users.classId, username: S.users.username, fullName: S.users.fullName })
    .from(S.redStarAssignments).innerJoin(S.users, eq(S.redStarAssignments.redStarId, S.users.id))
    .where(and(eq(S.redStarAssignments.fromDate, date))).orderBy(asc(S.users.username)) : [];
  const byClass = new Map<number, typeof rows>();
  for (const r of rows) (byClass.get(r.classId) ?? byClass.set(r.classId, []).get(r.classId)!).push(r);

  return (
    <>
      <PageHeader title="Phân công trực tuần" sub={date ? `Áp dụng từ ngày ${fmtDate(date)}` : "Chưa có phân công"}>
        {dates.length > 0 && (
          <form><AutoSubmitSelect name="ngay" defaultValue={date} className="input w-48">
            {dates.map((d) => <option key={d} value={d}>Từ {fmtDate(d)}</option>)}
          </AutoSubmitSelect></form>
        )}
      </PageHeader>
      <div className="container-x py-8">
        {!rows.length ? <Empty /> : (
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
