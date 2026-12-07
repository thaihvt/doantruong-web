import Link from "next/link";
import { CalendarDays, Pin } from "lucide-react";
import { fmtDate } from "@/lib/dates";

export type PostCardData = { id: number; title: string; summary: string; coverImage: string; createdAt: Date; isPinned: boolean; author?: string };

export default function PostCard({ p, large = false }: { p: PostCardData; large?: boolean }) {
  return (
    <Link href={`/bai-viet/${p.id}`} className={`card group flex overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg ${large ? "flex-col md:flex-row" : "flex-col"}`}>
      <div className={`relative overflow-hidden bg-slate-100 ${large ? "aspect-[16/9] md:aspect-auto md:w-3/5" : "aspect-[16/9]"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.coverImage || "/img/cover-default.jpg"} alt="" loading="lazy"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        {p.isPinned && <span className="badge absolute left-3 top-3 bg-flag-600 text-white shadow"><Pin className="h-3 w-3" />Tin nổi bật</span>}
      </div>
      <div className={`flex flex-1 flex-col p-5 ${large ? "md:p-8" : ""}`}>
        <div className="flex items-center gap-1.5 text-xs text-slate-500"><CalendarDays className="h-3.5 w-3.5" />{fmtDate(p.createdAt)}{p.author && <> · {p.author}</>}</div>
        <h3 className={`mt-2 font-bold leading-snug text-slate-900 group-hover:text-brand-700 ${large ? "text-2xl md:text-3xl" : "line-clamp-2 text-lg"}`}>{p.title}</h3>
        {p.summary && <p className={`mt-2 text-sm text-slate-600 ${large ? "line-clamp-4 md:text-base" : "line-clamp-3"}`}>{p.summary}</p>}
        <span className="mt-auto pt-4 text-sm font-semibold text-brand-700">Đọc tiếp →</span>
      </div>
    </Link>
  );
}
