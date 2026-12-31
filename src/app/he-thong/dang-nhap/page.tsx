import { notFound, redirect } from "next/navigation";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { systemLoginAction } from "@/app/actions/system";
import { getSystemAdmin } from "@/lib/auth";
import { siteOf } from "@/lib/tenant";

export const metadata = { title: "Quản trị hệ thống", robots: { index: false } };

export default async function SystemLogin() {
  if ((await siteOf()).kind === "school") notFound();
  if (await getSystemAdmin()) redirect("/he-thong");
  return (
    <div className="mx-auto w-full max-w-sm px-6 py-20">
      <h1 className="text-2xl font-bold">Quản trị hệ thống</h1>
      <p className="mt-1 text-sm text-slate-500">Dành cho người quản lý nền tảng. Tài khoản của trường đăng nhập ở trang của trường.</p>
      <ActionForm action={systemLoginAction} className="mt-8 space-y-4">
        <div><label className="label" htmlFor="username">Tên đăng nhập</label><input id="username" name="username" className="input" autoComplete="username" required autoFocus /></div>
        <div><label className="label" htmlFor="password">Mật khẩu</label><input id="password" name="password" type="password" className="input" autoComplete="current-password" required /></div>
        <SubmitButton className="btn-primary w-full">Đăng nhập</SubmitButton>
      </ActionForm>
    </div>
  );
}
