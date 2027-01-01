import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import SchoolFields from "@/components/SchoolFields";
import { PageHeader } from "@/components/ui";
import { deleteCampusAction, saveCampusAction } from "@/app/actions/admin";
import { saveSchoolAction } from "@/app/actions/school";
import { requireAdmin } from "@/lib/auth";
import { campusList } from "@/lib/queries";
import { requireSchool, schoolUrl } from "@/lib/tenant";

export const metadata = { title: "Thông tin trường" };

export default async function SchoolSettings() {
  await requireAdmin();
  const [s, campuses] = await Promise.all([requireSchool(), campusList()]);
  const url = (await schoolUrl(s.slug)).replace(/^https?:\/\//, "");
  return (
    <>
      <PageHeader title="Thông tin trường" sub={`Địa chỉ trang của trường: ${url}`} />
      <ActionForm action={saveSchoolAction} className="container-x space-y-6 py-8">
        <SchoolFields s={s} />
        <SubmitButton>Lưu thông tin trường</SubmitButton>
      </ActionForm>
      <section className="container-x pb-8">
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Phân hiệu</h2>
          <p className="mt-1 text-sm text-slate-500">Dành cho trường có phân hiệu ở nơi khác. Mỗi phân hiệu có lớp, thời khóa biểu và người phụ trách riêng. Trường chỉ có một cơ sở thì bỏ qua mục này.</p>
          <div className="mt-4 space-y-3">
            {campuses.map((c) => (
              <div key={c.id} className="flex flex-wrap items-start gap-2">
                <ActionForm action={saveCampusAction} className="flex flex-1 flex-wrap items-start gap-2">
                  <input type="hidden" name="id" value={c.id} />
                  <input name="name" defaultValue={c.name} className="input-sm min-w-48 flex-1" aria-label="Tên phân hiệu" required />
                  <input name="address" defaultValue={c.address} className="input-sm min-w-48 flex-1" aria-label="Địa chỉ phân hiệu" placeholder="Địa chỉ" />
                  <SubmitButton className="btn-outline btn-sm">Lưu</SubmitButton>
                </ActionForm>
                <InlineAction action={deleteCampusAction} fields={{ id: c.id }} className="btn-outline btn-sm text-red-600" confirm={`Xóa ${c.name}?`}>Xóa</InlineAction>
              </div>
            ))}
            <ActionForm action={saveCampusAction} className="flex flex-wrap items-start gap-2" resetOnSuccess>
              <input name="name" className="input-sm min-w-48 flex-1" aria-label="Tên phân hiệu mới" placeholder="VD: Phân hiệu Mai Châu" required />
              <input name="address" className="input-sm min-w-48 flex-1" aria-label="Địa chỉ phân hiệu mới" placeholder="Địa chỉ" />
              <SubmitButton className="btn-primary btn-sm">Thêm phân hiệu</SubmitButton>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
