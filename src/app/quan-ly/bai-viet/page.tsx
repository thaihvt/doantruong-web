import Link from "next/link";
import { and, desc, eq, ilike, sql } from "drizzle-orm";
import { Pin, Plus } from "lucide-react";
import { db, schema } from "@/db";
import { coverOf, requireSchool } from "@/lib/tenant";
import { InlineAction } from "@/components/ActionForm";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { deletePostAction, pinPostAction, setPostStatusAction } from "@/app/actions/manage";
import { requireUser } from "@/lib/auth";
import { POST_STATUS_NAMES, PostStatus, Role } from "@/lib/constants";
import { fmtDate, isValidDate } from "@/lib/dates";

export const metadata = { title: "Quản lý bài viết" };
const S = schema;

export default async function ManagePosts(props: PageProps<"/quan-ly/bai-viet">) {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER);
  const sp = await props.searchParams;
  const isAdmin = me.role === Role.ADMIN;
  const st = ["0", "1", "2"].includes(String(sp.tt)) ? Number(sp.tt) : null;
  // Bộ lọc như web cũ: ngày đăng, người viết (thêm tìm theo tiêu đề)
  const day = isValidDate(sp.ngay) ? sp.ngay : null;
  const clean = (v: unknown) => String(v ?? "").trim().slice(0, 100).replace(/[%_\\]/g, "");
  const author = isAdmin ? clean(sp.nguoi) : "";
  const q = clean(sp.q);
  const school = await requireSchool();
  const posts = await db.select({ p: S.posts, author: S.users.username }).from(S.posts).innerJoin(S.users, eq(S.posts.authorId, S.users.id))
    .where(and(st != null ? eq(S.posts.status, st) : undefined, isAdmin ? undefined : eq(S.posts.authorId, me.id),
      day ? sql`(${S.posts.createdAt} at time zone 'Asia/Ho_Chi_Minh')::date = ${day}` : undefined,
      author ? ilike(S.users.username, `%${author}%`) : undefined, q ? ilike(S.posts.title, `%${q}%`) : undefined))
    .orderBy(desc(S.posts.createdAt)).limit(200);
  const badge = (s: number) => <span className={s === 0 ? "badge-green" : s === 2 ? "badge-amber" : "badge-gray"}>{POST_STATUS_NAMES[s]}</span>;
  return (
    <>
      <PageHeader title={isAdmin ? "Quản lý bài viết" : "Bài viết của tôi"} sub={isAdmin ? "Duyệt, ghim, ẩn bài viết" : "Bài gửi sẽ được quản trị viên duyệt trước khi đăng"}>
        <form className="flex flex-wrap items-center gap-2">
          <AutoSubmitSelect name="tt" defaultValue={st ?? ""} className="input w-36">
            <option value="">Tất cả</option><option value="2">Chờ duyệt</option><option value="0">Đã đăng</option><option value="1">Đã ẩn</option>
          </AutoSubmitSelect>
          <input type="date" name="ngay" defaultValue={day ?? ""} className="input w-40" aria-label="Ngày đăng" />
          {isAdmin && <input name="nguoi" defaultValue={author} placeholder="Người viết" className="input w-36" />}
          <input name="q" defaultValue={q} placeholder="Tiêu đề" className="input w-40" />
          <button className="btn-outline">Lọc</button>
        </form>
        <Link href="/quan-ly/bai-viet/moi" className="btn-primary"><Plus className="h-4 w-4" />Viết bài</Link>
      </PageHeader>
      <div className="container-x py-8">
        {sp.luu && <p className="alert-success mb-4">Đã lưu bài viết.</p>}
        {posts.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Bài viết</th><th>Người viết</th><th>Ngày</th><th>Trạng thái</th><th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {posts.map(({ p, author }) => {
                  const canEdit = isAdmin || p.status !== PostStatus.PUBLISHED;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={coverOf(school, p.coverImage)} alt="" className="h-12 w-20 shrink-0 rounded-lg object-cover" />
                          <div>
                            <Link href={`/bai-viet/${p.id}`} className="line-clamp-2 font-semibold hover:text-brand-700">{p.title}</Link>
                            {p.isPinned && <span className="badge-red mt-1"><Pin className="h-3 w-3" />Đang ghim</span>}
                          </div>
                        </div>
                      </td>
                      <td>{author}</td>
                      <td className="whitespace-nowrap">{fmtDate(p.createdAt)}</td>
                      <td>{badge(p.status)}</td>
                      <td className="whitespace-nowrap text-right">
                        <div className="flex flex-wrap justify-end gap-1">
                          {canEdit && <Link href={`/quan-ly/bai-viet/${p.id}`} className="btn-outline btn-sm">Sửa</Link>}
                          {isAdmin && p.status !== PostStatus.PUBLISHED && <InlineAction action={setPostStatusAction} fields={{ id: p.id, status: 0 }} className="btn-primary btn-sm">Đăng</InlineAction>}
                          {isAdmin && p.status === PostStatus.PUBLISHED && <InlineAction action={setPostStatusAction} fields={{ id: p.id, status: 1 }}>Ẩn</InlineAction>}
                          {isAdmin && <InlineAction action={pinPostAction} fields={{ id: p.id }}>{p.isPinned ? "Bỏ ghim" : "Ghim"}</InlineAction>}
                          {canEdit && <InlineAction action={deletePostAction} fields={{ id: p.id }} className="btn-outline btn-sm text-red-600" confirm="Xóa vĩnh viễn bài viết này?">Xóa</InlineAction>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty>Danh sách bài viết trống.</Empty>}
      </div>
    </>
  );
}
