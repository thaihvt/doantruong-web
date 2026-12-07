"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container-x py-24 text-center">
      <h1 className="text-2xl font-bold">Đã có lỗi xảy ra</h1>
      <p className="mt-2 text-slate-500">Vui lòng thử lại. Nếu lỗi lặp lại, hãy báo cho quản trị viên.</p>
      <button onClick={reset} className="btn-primary mt-8">Thử lại</button>
    </div>
  );
}
