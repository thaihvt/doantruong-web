import ActionForm, { SubmitButton } from "@/components/ActionForm";
import SchoolFields from "@/components/SchoolFields";
import { PageHeader } from "@/components/ui";
import { saveSchoolAction } from "@/app/actions/school";
import { requireAdmin } from "@/lib/auth";
import { requireSchool, schoolUrl } from "@/lib/tenant";

export const metadata = { title: "Thông tin trường" };

export default async function SchoolSettings() {
  await requireAdmin();
  const s = await requireSchool();
  const url = (await schoolUrl(s.slug)).replace(/^https?:\/\//, "");
  return (
    <>
      <PageHeader title="Thông tin trường" sub={`Địa chỉ trang của trường: ${url}`} />
      <ActionForm action={saveSchoolAction} className="container-x space-y-6 py-8">
        <SchoolFields s={s} />
        <SubmitButton>Lưu thông tin trường</SubmitButton>
      </ActionForm>
    </>
  );
}
