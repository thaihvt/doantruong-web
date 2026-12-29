import Link from "next/link";
import { Search } from "lucide-react";
import PostCard from "@/components/PostCard";
import { Empty, PageHeader } from "@/components/ui";
import { publishedPosts } from "@/lib/posts";
import { requireView } from "@/lib/auth";

export const metadata = { title: "Bản tin" };

export default async function PostsPage(props: PageProps<"/bai-viet">) {
  await requireView("/bai-viet");
  const sp = await props.searchParams;
  const q = String(sp.q ?? "").slice(0, 100);
  const page = Math.max(1, Number(sp.trang) || 1);
  const { items, pages, total } = await publishedPosts({ page, size: 12, q });
  const link = (p: number) => `/bai-viet?${new URLSearchParams({ ...(q ? { q } : {}), trang: String(p) })}`;
  return (
    <>
      <PageHeader title="Bản tin Đoàn trường" sub={`${total} bài viết`}>
        <form className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder="Tìm bài viết…" className="input w-64 pl-9" />
        </form>
      </PageHeader>
      <div className="container-x py-8">
        {items.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{items.map((p) => <PostCard key={p.id} p={p} />)}</div>
        ) : <Empty>Không tìm thấy bài viết.</Empty>}
        {pages > 1 && (
          <div className="mt-8 flex justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <Link key={p} href={link(p)} className={`grid h-10 w-10 place-items-center rounded-xl text-sm font-semibold ${p === page ? "bg-brand-600 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"}`}>{p}</Link>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
