import Link from "next/link";
export default function NotFound() {
  return (
    <div className="container-x py-24 text-center">
      <div className="text-6xl font-extrabold text-brand-600">404</div>
      <h1 className="mt-4 text-2xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 text-slate-500">Trang bạn tìm không tồn tại hoặc đã bị xóa.</p>
      <Link href="/" className="btn-primary mt-8">Về trang chủ</Link>
    </div>
  );
}
