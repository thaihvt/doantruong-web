import Link from "next/link";
export const metadata = { title: "Không có quyền" };
export default function Forbidden() {
  return (
    <div className="container-x py-24 text-center">
      <div className="text-6xl font-extrabold text-brand-600">403</div>
      <h1 className="mt-4 text-2xl font-bold">Bạn không có quyền truy cập trang này</h1>
      <p className="mt-2 text-slate-500">Hãy đăng nhập bằng tài khoản phù hợp hoặc liên hệ quản trị viên.</p>
      <Link href="/" className="btn-primary mt-8">Về trang chủ</Link>
    </div>
  );
}
