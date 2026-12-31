import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import SchoolFields, { Field } from "@/components/SchoolFields";
import { PageHeader } from "@/components/ui";
import { updateSchoolAction } from "@/app/actions/system";
import { platformDb } from "@/db/platform";
import { schools } from "@/db/schema";
import { requireSystemAdmin } from "@/lib/auth";
import { toInt } from "@/lib/queries";
import { slugHint } from "@/lib/tenant";

export const metadata = { title: "Sửa thông tin trường", robots: { index: false } };

export default async function EditSchoolPage({ params }: { params: Promise<{ id: string }> }) {
  await requireSystemAdmin();
  const id = toInt((await params).id);
  const s = id ? await platformDb.query.schools.findFirst({ where: eq(schools.id, id) }) : null;
  if (!s) notFound();
  return (
    <>
      <PageHeader title={s.name} sub="Sửa thông tin cơ bản của trường">
        <Link href="/he-thong" className="btn-outline">Danh sách trường</Link>
      </PageHeader>
      <ActionForm action={updateSchoolAction} className="container-x space-y-6 py-8">
        <input type="hidden" name="id" value={s.id} />
        <section className="card card-pad grid gap-4 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">Địa chỉ trang</h2>
          <Field name="slug" label="Tên miền con" value={s.slug} hint={`${slugHint()}. Đổi thì địa chỉ cũ của trường không dùng được nữa.`} required />
        </section>
        <SchoolFields s={s} />
        <SubmitButton>Lưu thông tin trường</SubmitButton>
      </ActionForm>
    </>
  );
}
