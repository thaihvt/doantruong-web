import PostEditor from "@/components/PostEditor";
import { PageHeader } from "@/components/ui";
import { savePostAction } from "@/app/actions/manage";
import { requireUser } from "@/lib/auth";
import { Role } from "@/lib/constants";

export const metadata = { title: "Viết bài mới" };

export default async function NewPost() {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER);
  return (
    <>
      <PageHeader title="Viết bài mới" crumbs={[{ href: "/quan-ly/bai-viet", label: "Bài viết" }]} />
      <div className="container-x py-8"><PostEditor action={savePostAction} isAdmin={me.role === Role.ADMIN} /></div>
    </>
  );
}
