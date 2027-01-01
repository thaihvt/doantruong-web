import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import PostEditor from "@/components/PostEditor";
import { PageHeader } from "@/components/ui";
import { savePostAction } from "@/app/actions/manage";
import { requireUser } from "@/lib/auth";
import { PostStatus, Role } from "@/lib/constants";
import { toInt } from "@/lib/queries";

export const metadata = { title: "Sửa bài viết" };

export default async function EditPost(props: PageProps<"/quan-ly/bai-viet/[id]">) {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER);
  const id = toInt((await props.params).id);
  const post = id ? await db.query.posts.findFirst({ where: eq(schema.posts.id, id) }) : null;
  if (!post) notFound();
  const isAdmin = me.role === Role.ADMIN;
  if (!isAdmin && (post.authorId !== me.id || post.status === PostStatus.PUBLISHED)) notFound();
  return (
    <>
      <PageHeader title="Sửa bài viết" crumbs={[{ href: "/quan-ly/bai-viet", label: "Bài viết" }]} />
      <div className="container-x py-8"><PostEditor action={savePostAction} post={post} isAdmin={isAdmin} /></div>
    </>
  );
}
