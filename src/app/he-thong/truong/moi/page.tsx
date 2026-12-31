import Link from "next/link";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import SchoolFields, { BLANK_SCHOOL, Field } from "@/components/SchoolFields";
import { PageHeader } from "@/components/ui";
import { createSchoolAction } from "@/app/actions/system";
import { requireSystemAdmin } from "@/lib/auth";
import { slugHint } from "@/lib/tenant";

export const metadata = { title: "Thêm trường", robots: { index: false } };

export default async function NewSchoolPage() {
  await requireSystemAdmin();
  return (
    <>
      <PageHeader title="Thêm trường" sub="Trường mới có đủ chức năng nhưng chưa có dữ liệu nào, quản trị viên của trường sẽ nhập từ đầu">
        <Link href="/he-thong" className="btn-outline">Danh sách trường</Link>
      </PageHeader>
      <ActionForm action={createSchoolAction} className="container-x space-y-6 py-8" resetOnSuccess>
        <section className="card card-pad grid gap-4 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">Địa chỉ trang và tài khoản quản trị</h2>
          <Field name="slug" label="Tên miền con" value="" placeholder="VD: le-loi" hint={slugHint()} required />
          <Field name="username" label="Tên đăng nhập của quản trị viên trường" value="admin" hint="Mật khẩu được tạo tự động và hiện một lần sau khi thêm" required />
        </section>
        <SchoolFields s={BLANK_SCHOOL} />
        <p className="text-sm text-slate-500">Chỉ tên trường và tên miền con là cần có ngay. Các mục còn lại bạn hoặc quản trị viên của trường sửa sau được.</p>
        <SubmitButton>Thêm trường</SubmitButton>
      </ActionForm>
    </>
  );
}
