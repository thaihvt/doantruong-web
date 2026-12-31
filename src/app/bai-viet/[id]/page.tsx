import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, ne } from "drizzle-orm";
import { ArrowLeft, CalendarDays, UserRound } from "lucide-react";
import { db, schema } from "@/db";
import { coverOf } from "@/lib/tenant";
import { requireView } from "@/lib/auth";
import { PostStatus, Role } from "@/lib/constants";
import { fmtDate } from "@/lib/dates";
import { cleanHtml } from "@/lib/sanitize";
import { toInt } from "@/lib/queries";

async function load(id: number) {
  const [row] = await db.select({ p: schema.posts, author: schema.users.fullName, username: schema.users.username })
    .from(schema.posts).innerJoin(schema.users, eq(schema.posts.authorId, schema.users.id)).where(eq(schema.posts.id, id));
  return row;
}

export async function generateMetadata(props: PageProps<"/bai-viet/[id]">) {
  await requireView();
  const id = toInt((await props.params).id);
  const row = id ? await load(id) : null;
  return { title: row?.p.status === PostStatus.PUBLISHED ? row.p.title : "Bài viết" };
}

export default async function PostDetail(props: PageProps<"/bai-viet/[id]">) {
  const id = toInt((await props.params).id);
  const { user: me, school } = await requireView(id ? `/bai-viet/${id}` : "/bai-viet");
  if (!id) notFound();
  const row = await load(id);
  if (!row) notFound();
  const canSee = row.p.status === PostStatus.PUBLISHED || me?.role === Role.ADMIN || me?.id === row.p.authorId;
  if (!canSee) notFound();
  const others = await db.select({ id: schema.posts.id, title: schema.posts.title, createdAt: schema.posts.createdAt, coverImage: schema.posts.coverImage })
    .from(schema.posts).where(and(eq(schema.posts.status, PostStatus.PUBLISHED), ne(schema.posts.id, id)))
    .orderBy(desc(schema.posts.createdAt)).limit(5);
  const p = row.p;

  return (
    <div className="container-x grid gap-10 py-10 lg:grid-cols-[1fr_320px]">
      <article className="min-w-0">
        <Link href="/bai-viet" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Bản tin</Link>
        {p.status !== PostStatus.PUBLISHED && <div className="alert-info mt-4">Bài viết này chưa được đăng công khai.</div>}
        <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl">{p.title}</h1>
        <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
          <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />{fmtDate(p.createdAt)}</span>
          <span className="flex items-center gap-1.5"><UserRound className="h-4 w-4" />{row.author || row.username}</span>
        </div>
        {p.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.coverImage} alt="" className="mt-6 w-full rounded-2xl object-cover shadow-sm" />
        )}
        <div className="prose-post mt-8" dangerouslySetInnerHTML={{ __html: cleanHtml(p.content) }} />
        {(me?.role === Role.ADMIN || me?.id === p.authorId) && (
          <Link href={`/quan-ly/bai-viet/${p.id}`} className="btn-outline mt-8">Sửa bài viết</Link>
        )}
      </article>
      <aside>
        <div className="card card-pad lg:sticky lg:top-24">
          <h2 className="font-bold">Bài viết khác</h2>
          <ul className="mt-4 space-y-4">
            {others.map((o) => (
              <li key={o.id}>
                <Link href={`/bai-viet/${o.id}`} className="group flex gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverOf(school, o.coverImage)} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                  <span>
                    <span className="line-clamp-2 text-sm font-semibold group-hover:text-brand-700">{o.title}</span>
                    <span className="text-xs text-slate-500">{fmtDate(o.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
            {!others.length && <li className="text-sm text-slate-500">Chưa có bài viết khác.</li>}
          </ul>
        </div>
      </aside>
    </div>
  );
}
