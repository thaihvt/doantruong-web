import { asc, eq } from "drizzle-orm";
import { Clock } from "lucide-react";
import { db, schema } from "@/db";
import { Empty, PageHeader } from "@/components/ui";
import { DAY_NAMES, ROLE_NAMES } from "@/lib/constants";
import { requireView } from "@/lib/auth";

export const metadata = { title: "Nội quy" };

export default async function RulesPage() {
  await requireView("/noi-quy", true);
  const [types, vios, times] = await Promise.all([
    db.select().from(schema.violationTypes).where(eq(schema.violationTypes.isActive, true)).orderBy(asc(schema.violationTypes.id)),
    db.select().from(schema.violations).where(eq(schema.violations.isActive, true)).orderBy(asc(schema.violations.id)),
    db.select().from(schema.enteringTimes).orderBy(asc(schema.enteringTimes.role), asc(schema.enteringTimes.day)),
  ]);
  const total = types.reduce((s, t) => s + t.totalGrade, 0);
  return (
    <>
      <PageHeader title="Nội quy và cách tính điểm" sub={`Điểm nề nếp tối đa mỗi tuần: ${total} điểm, trừ theo từng lỗi vi phạm.`} />
      <div className="container-x grid gap-8 py-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {types.map((t, i) => (
            <section key={t.id} className="card overflow-hidden">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <h2 className="flex items-center gap-3 text-lg font-bold">
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm text-white">{i + 1}</span>{t.name}
                </h2>
                <span className="badge-blue whitespace-nowrap">Tối đa {t.totalGrade} điểm</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {vios.filter((v) => v.typeId === t.id).map((v) => (
                  <li key={v.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <span className="text-slate-700">{v.description}</span>
                    <span className="badge-red whitespace-nowrap">−{v.subtractGrade}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!types.length && <Empty />}
        </div>
        <aside className="space-y-6">
          <div className="card card-pad">
            <h2 className="flex items-center gap-2 font-bold"><Clock className="h-4 w-4 text-brand-600" />Thời gian chấm điểm</h2>
            <p className="mt-1 text-sm text-slate-500">Khung giờ được phép nhập vi phạm.</p>
            <ul className="mt-4 space-y-2 text-sm">
              {times.map((t) => (
                <li key={t.id} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                  <span><b>{ROLE_NAMES[t.role]}</b> · {DAY_NAMES[t.day]}</span>
                  <span className="tabular-nums text-slate-600">{t.startTime.slice(0, 5)}–{t.endTime.slice(0, 5)}</span>
                </li>
              ))}
              {!times.length && <li className="text-slate-500">Chưa cấu hình.</li>}
            </ul>
          </div>
          <div className="card card-pad text-sm text-slate-600">
            <h2 className="font-bold text-slate-900">Cách tính điểm tuần</h2>
            <p className="mt-2">Tổng điểm = Nề nếp (điểm tối đa trừ điểm vi phạm) + Học tập + Phong trào + Lao động.</p>
            <p className="mt-2">Xếp hạng tháng, học kỳ, năm được tính bằng tổng điểm của các tuần, tháng, học kỳ tương ứng.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
