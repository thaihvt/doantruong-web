import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, BookOpenCheck, CalendarClock, ClipboardList, Trophy, ShieldCheck } from "lucide-react";
import { db, schema } from "@/db";
import PostCard from "@/components/PostCard";
import { RankBadge } from "@/components/ui";
import { publishedPosts } from "@/lib/posts";
import { MAIN_CAMPUS, campusIs, campusList, classNameMap } from "@/lib/queries";
import { requireView } from "@/lib/auth";

const QUICK = [
  { href: "/thoi-khoa-bieu", label: "Thời khóa biểu", desc: "Xem lịch học của lớp", icon: CalendarClock, color: "from-sky-500 to-brand-600" },
  { href: "/xep-hang", label: "Xếp hạng thi đua", desc: "Tuần, tháng, học kỳ, năm", icon: Trophy, color: "from-amber-400 to-orange-500" },
  { href: "/vi-pham", label: "Vi phạm theo ngày", desc: "Kết quả trực tuần", details: true, icon: ClipboardList, color: "from-rose-500 to-flag-600" },
  { href: "/noi-quy", label: "Nội quy", desc: "Các lỗi và điểm trừ", details: true, icon: BookOpenCheck, color: "from-emerald-500 to-teal-600" },
];

export default async function Home() {
  const { school, user } = await requireView();
  const [{ items }, campuses, names] = await Promise.all([
    publishedPosts({ size: 7 }),
    campusList(),
    classNameMap(),
  ]);
  // Mỗi phân hiệu xếp hạng riêng nên mỗi nơi một bảng
  const boards = await Promise.all([null, ...campuses].map(async (campus) => {
    const lastWeek = await db.query.weeks.findFirst({ where: campusIs(schema.weeks.campusId, campus?.id ?? null), orderBy: [desc(schema.weeks.yearId), desc(schema.weeks.week)] });
    const top = lastWeek
      ? await db.select().from(schema.rankWeeks).where(eq(schema.rankWeeks.weekId, lastWeek.id)).orderBy(schema.rankWeeks.rank).limit(5)
      : [];
    return { campus, lastWeek, top };
  }));
  const [featured, ...rest] = items;

  return (
    <>
      <section className="relative isolate overflow-hidden bg-brand-950">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {school.heroImage && <img src={school.heroImage} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-40" />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-950 via-brand-900/85 to-brand-700/40" />
        <div className="container-x py-16 sm:py-24">
          <span className="badge bg-white/10 text-brand-100 ring-1 ring-white/20 backdrop-blur"><ShieldCheck className="h-3.5 w-3.5" /> Đoàn TNCS Hồ Chí Minh</span>
          <h1 className="mt-4 max-w-3xl text-3xl font-extrabold leading-tight text-white sm:text-5xl">{school.name}</h1>
          <p className="mt-4 max-w-2xl text-lg text-brand-100">Tin tức phong trào, thời khóa biểu, kết quả trực tuần và bảng xếp hạng thi đua của các chi đoàn.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/bai-viet" className="btn bg-white text-brand-800 hover:bg-brand-50">Đọc bản tin <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/xep-hang" className="btn border border-white/30 text-white hover:bg-white/10">Xem xếp hạng</Link>
          </div>
        </div>
      </section>

      <section className="container-x relative z-10 -mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {QUICK.filter((q) => user || school.publicDetails || !q.details).map((q) => (
          <Link key={q.href} href={q.href} className="card group flex items-center gap-3 p-4 transition hover:-translate-y-0.5 hover:shadow-lg sm:p-5">
            <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white shadow ${q.color}`}><q.icon className="h-5 w-5" /></span>
            <span>
              <span className="block font-semibold text-slate-900 group-hover:text-brand-700">{q.label}</span>
              <span className="hidden text-xs text-slate-500 sm:block">{q.desc}</span>
            </span>
          </Link>
        ))}
      </section>

      <section className="container-x mt-12 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-2xl font-bold">Bản tin Đoàn trường</h2>
            <Link href="/bai-viet" className="text-sm font-semibold text-brand-700 hover:underline">Xem tất cả →</Link>
          </div>
          {featured ? (
            <div className="space-y-6">
              <PostCard p={featured} large />
              <div className="grid gap-6 sm:grid-cols-2">{rest.slice(0, 6).map((p) => <PostCard key={p.id} p={p} />)}</div>
            </div>
          ) : (
            <div className="card card-pad text-slate-500">Chưa có bài viết nào. Quản trị viên hoặc Chủ nhiệm CLB có thể đăng bài trong mục Quản lý.</div>
          )}
        </div>

        <aside className="space-y-6">
          {boards.map(({ campus, lastWeek, top }) => (
          <div key={campus?.id ?? 0} className="card overflow-hidden">
            <div className="bg-gradient-to-r from-brand-700 to-brand-500 px-5 py-4 text-white">
              <div className="flex items-center gap-2 text-sm font-semibold"><Trophy className="h-4 w-4" /> Xếp hạng tuần gần nhất</div>
              {(lastWeek || campuses.length > 0) && <div className="text-xs text-brand-100">{campuses.length > 0 && (campus?.name ?? MAIN_CAMPUS)}{campuses.length > 0 && lastWeek && " · "}{lastWeek && <>Tuần {lastWeek.week}</>}</div>}
            </div>
            {top.length ? (
              <ul className="divide-y divide-slate-100">
                {top.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-3">
                    <RankBadge rank={r.rank} />
                    <span className="flex-1 font-semibold">{names.get(r.classId)}</span>
                    <span className="text-sm font-bold text-brand-700">{r.totalGrade.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-5 py-6 text-sm text-slate-500">Chưa có xếp hạng.</p>
            )}
            <Link href={campuses.length ? `/xep-hang?co-so=${campus?.id ?? 0}` : "/xep-hang"} className="block border-t border-slate-100 px-5 py-3 text-center text-sm font-semibold text-brand-700 hover:bg-slate-50">Bảng xếp hạng đầy đủ</Link>
          </div>
          ))}
          <div className="card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {school.photo && <img src={school.photo} alt={school.name} className="aspect-video w-full object-cover" />}
            <div className="p-5 text-sm text-slate-600">
              <div className="font-semibold text-slate-900">Học vì ngày mai lập nghiệp</div>
              <p className="mt-1">{school.address}</p>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}
