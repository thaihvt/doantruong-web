import { eq } from "drizzle-orm";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { changePasswordAction, updateProfileAction } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth";
import { ROLE_NAMES } from "@/lib/constants";
import { classNameMap } from "@/lib/queries";
import { db, schema } from "@/db";

export const metadata = { title: "Tài khoản" };

export default async function AccountPage() {
  const me = await requireUser();
  const names = await classNameMap();
  const u = await db.query.users.findFirst({ where: eq(schema.users.id, me.id) });
  return (
    <>
      <PageHeader title="Tài khoản của tôi" sub={`${me.username} · ${ROLE_NAMES[me.role]}${me.classId ? ` · Lớp ${names.get(me.classId)}` : ""}`} />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Thông tin cá nhân</h2>
          <ActionForm action={updateProfileAction} className="mt-4 space-y-4">
            <div><label className="label">Họ và tên</label><input name="fullName" defaultValue={u?.fullName} className="input" /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Điện thoại</label><input name="phone" defaultValue={u?.phone} className="input" /></div>
              <div><label className="label">Email</label><input name="email" type="email" defaultValue={u?.email} className="input" /></div>
            </div>
            <SubmitButton>Lưu thông tin</SubmitButton>
          </ActionForm>
        </div>
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Đổi mật khẩu</h2>
          <ActionForm action={changePasswordAction} className="mt-4 space-y-4" resetOnSuccess>
            <div><label className="label">Mật khẩu hiện tại</label><input name="old" type="password" className="input" required autoComplete="current-password" /></div>
            <div><label className="label">Mật khẩu mới</label><input name="new" type="password" className="input" required minLength={6} autoComplete="new-password" /></div>
            <div><label className="label">Nhập lại mật khẩu mới</label><input name="again" type="password" className="input" required autoComplete="new-password" /></div>
            <SubmitButton>Đổi mật khẩu</SubmitButton>
          </ActionForm>
        </div>
      </div>
    </>
  );
}
