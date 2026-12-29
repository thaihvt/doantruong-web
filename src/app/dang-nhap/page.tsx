import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { loginAction } from "@/app/actions/auth";
import SchoolLogo from "@/components/SchoolLogo";
import SchoolPicker from "@/components/SchoolPicker";
import { getCurrentUser } from "@/lib/auth";
import { PLATFORM_NAME } from "@/lib/constants";
import { COOKIE } from "@/lib/session";
import { activeSchools } from "@/lib/tenant";

export const metadata = { title: "Đăng nhập" };

export default async function LoginPage(props: PageProps<"/dang-nhap">) {
  if (await getCurrentUser()) redirect("/");
  const sp = await props.searchParams;
  const next = String(sp.next ?? "/");
  const [schools, jar] = await Promise.all([activeSchools(), cookies()]);
  // Chọn sẵn: theo đường dẫn, rồi trang đang xem, rồi lần đăng nhập trước; chỉ có một trường thì chọn luôn
  const wanted = [String(sp.truong ?? ""), jar.get(COOKIE.guest)?.value, jar.get(COOKIE.lastSchool)?.value];
  const slug = wanted.find((w) => schools.some((s) => s.slug === w)) ?? (schools.length === 1 ? schools[0].slug : "");
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-900 lg:block">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-950 via-brand-800 to-brand-600" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <h2 className="text-3xl font-bold text-white">{PLATFORM_NAME}</h2>
          <p className="mt-2 max-w-md text-brand-100">Mỗi trường một không gian riêng: bản tin, thời khóa biểu, chấm điểm thi đua và xếp hạng các lớp.</p>
        </div>
      </div>
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <SchoolLogo src="" className="h-14 w-14 rounded-2xl" />
          <h1 className="mt-6 text-2xl font-bold">Đăng nhập</h1>
          <p className="mt-1 text-sm text-slate-500">Chọn trường, rồi dùng tài khoản do Đoàn trường cấp.</p>
          <ActionForm action={loginAction} className="mt-8 space-y-4">
            <input type="hidden" name="next" value={next} />
            <SchoolPicker schools={schools} defaultSlug={slug} />
            <div>
              <label className="label" htmlFor="username">Tên đăng nhập</label>
              <input id="username" name="username" className="input" autoComplete="username" required autoFocus={!!slug} />
            </div>
            <div>
              <label className="label" htmlFor="password">Mật khẩu</label>
              <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
            </div>
            <SubmitButton className="btn-primary w-full">Đăng nhập</SubmitButton>
          </ActionForm>
          <p className="mt-6 text-sm text-slate-500">Quên mật khẩu? Hãy liên hệ Ban chấp hành Đoàn trường của bạn để được đặt lại.</p>
        </div>
      </div>
    </div>
  );
}
