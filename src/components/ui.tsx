import Link from "next/link";

export function PageHeader({ title, sub, children, crumbs }: {
  title: string; sub?: React.ReactNode; children?: React.ReactNode; crumbs?: { href: string; label: string }[];
}) {
  return (
    <div className="border-b border-slate-200 bg-white">
      <div className="container-x py-7">
        {crumbs && (
          <nav className="mb-2 flex flex-wrap gap-1 text-xs text-slate-500">
            {crumbs.map((c) => (
              <span key={c.href}><Link href={c.href} className="hover:text-brand-700">{c.label}</Link> /</span>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="page-title">{title}</h1>
            {sub && <p className="page-sub">{sub}</p>}
          </div>
          {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
        </div>
      </div>
    </div>
  );
}

export function Empty({ children = "Chưa có dữ liệu." }: { children?: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-500">{children}</div>;
}

export function RankBadge({ rank }: { rank: number }) {
  const cls =
    rank === 1 ? "bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950" :
    rank === 2 ? "bg-gradient-to-br from-slate-200 to-slate-400 text-slate-900" :
    rank === 3 ? "bg-gradient-to-br from-orange-300 to-orange-500 text-orange-950" : "bg-slate-100 text-slate-600";
  return <span className={`inline-grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${cls}`}>{rank}</span>;
}

export function Tabs({ items, active }: { items: { href: string; label: string; key: string }[]; active: string }) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
      {items.map((t) => (
        <Link key={t.key} href={t.href}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${t.key === active ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
          {t.label}
        </Link>
      ))}
    </div>
  );
}

/** Ô chọn tự gửi form GET khi đổi */
export { default as AutoSubmitSelect } from "./AutoSubmitSelect";
