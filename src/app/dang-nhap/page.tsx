import { redirect } from "next/navigation";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { loginAction } from "@/app/actions/auth";
import SchoolLogo from "@/components/SchoolLogo";
import { getCurrentUser } from "@/lib/auth";
import { requireSchool } from "@/lib/tenant";

export const metadata = { title: "Đăng nhập" };

export default async function LoginPage(props: PageProps<"/dang-nhap">) {
  const school = await requireSchool();
  if (await getCurrentUser()) redirect("/");
  const next = String((await props.searchParams).next ?? "/");
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {school.photo && <img src={school.photo} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <h2 className="text-3xl font-bold text-white">Chào mừng trở lại!</h2>
          <p className="mt-2 max-w-md text-brand-100">Đăng nhập để chấm điểm thi đua, gửi yêu cầu, đăng bài và quản lý hệ thống.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <SchoolLogo src={school.logo} className="h-16 w-16 rounded-2xl" />
          <h1 className="mt-6 text-2xl font-bold">Đăng nhập</h1>
          <p className="mt-1 font-semibold text-slate-700">{school.name}</p>
          <p className="mt-1 text-sm text-slate-500">Dùng tài khoản do Đoàn trường cấp.</p>
          <ActionForm action={loginAction} className="mt-8 space-y-4">
            <input type="hidden" name="next" value={next} />
            <div>
              <label className="label" htmlFor="username">Tên đăng nhập</label>
              <input id="username" name="username" className="input" autoComplete="username" required autoFocus />
            </div>
            <div>
              <label className="label" htmlFor="password">Mật khẩu</label>
              <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
            </div>
            <SubmitButton className="btn-primary w-full">Đăng nhập</SubmitButton>
          </ActionForm>
          <p className="mt-6 text-sm text-slate-500">Quên mật khẩu? Hãy liên hệ Ban chấp hành Đoàn trường để được đặt lại.</p>
        </div>
      </div>
    </div>
  );
}
