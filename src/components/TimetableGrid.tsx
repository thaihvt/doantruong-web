import { DAY_NAMES } from "@/lib/constants";
import { buildGrid, type TTEntry } from "@/lib/services/timetable";

function Cell({ items }: { items: TTEntry[] }) {
  if (!items.length) return <td className="border border-slate-200 px-2 py-2 text-center text-slate-300">·</td>;
  return (
    <td className="border border-slate-200 px-2 py-2 text-center align-middle">
      {items.map((e, i) => (
        <div key={i} className={i ? "mt-1 border-t border-dashed border-slate-200 pt-1" : ""}>
          <div className="font-semibold text-slate-800">{e.subject}</div>
          {e.label && <div className="text-xs text-slate-500">{e.label}</div>}
          {e.extra > 0 && <span className="badge-amber mt-0.5">Tăng cường</span>}
        </div>
      ))}
    </td>
  );
}

export default function TimetableGrid({ entries }: { entries: TTEntry[] }) {
  const g = buildGrid(entries);
  const hasAfternoon = g.afternoon.some((r) => r.some((c) => c.length));
  const head = (
    <thead>
      <tr>
        <th className="w-20 border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-500">Tiết</th>
        {[1, 2, 3, 4, 5, 6].map((d) => (
          <th key={d} className="border border-slate-200 bg-brand-50 px-2 py-2 text-sm font-semibold text-brand-800">{DAY_NAMES[d]}</th>
        ))}
      </tr>
    </thead>
  );
  return (
    <div className="space-y-6">
      <div className="card overflow-hidden">
        <div className="bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-2.5 font-semibold text-white">Buổi sáng</div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
            {head}
            <tbody>
              {g.morning.map((row, i) => (
                <tr key={i}>
                  <th className="border border-slate-200 bg-slate-50 px-2 py-2 text-sm font-semibold text-slate-600">{i + 1}</th>
                  {row.map((c, d) => <Cell key={d} items={c} />)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {hasAfternoon && (
        <div className="card overflow-hidden">
          <div className="bg-gradient-to-r from-brand-600 to-indigo-600 px-5 py-2.5 font-semibold text-white">Buổi chiều</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
              {head}
              <tbody>
                {g.afternoon.map((row, i) => (
                  <tr key={i}>
                    <th className="border border-slate-200 bg-slate-50 px-2 py-2 text-xs font-semibold text-slate-600">
                      Tiết {(i % 2) + 1}<div className="font-normal text-slate-400">{i < 2 ? "Tuần chẵn" : "Tuần lẻ"}</div>
                    </th>
                    {row.map((c, d) => <Cell key={d} items={c} />)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
