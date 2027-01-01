import { asc, ilike, or } from "drizzle-orm";
import { FileSpreadsheet } from "lucide-react";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { Empty, PageHeader } from "@/components/ui";
import { importTeachersAction, saveTeacherAction, toggleTeacherAction } from "@/app/actions/admin";
import { requireAnyAdmin } from "@/lib/auth";

export const metadata = { title: "Quản lý giáo viên" };

function TeacherFields({ t }: { t?: typeof schema.teachers.$inferSelect }) {
  return (
    <>
      {t && <input type="hidden" name="id" value={t.id} />}
      <div><label className="label">Định danh (trong file TKB)</label><input name="identifier" defaultValue={t?.identifier} className="input-sm" required /></div>
      <div><label className="label">Họ tên</label><input name="fullName" defaultValue={t?.fullName} className="input-sm" /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label">Điện thoại</label><input name="phone" defaultValue={t?.phone} className="input-sm" /></div>
        <div><label className="label">Email</label><input name="email" defaultValue={t?.email} className="input-sm" /></div>
      </div>
    </>
  );
}

export default async function TeachersPage(props: PageProps<"/quan-ly/giao-vien">) {
  await requireAnyAdmin();
  const q = String((await props.searchParams).q ?? "").trim().slice(0, 50);
  const teachers = await db.select().from(schema.teachers)
    .where(q ? or(ilike(schema.teachers.identifier, `%${q}%`), ilike(schema.teachers.fullName, `%${q}%`)) : undefined)
    .orderBy(asc(schema.teachers.identifier));
  return (
    <>
      <PageHeader title="Quản lý giáo viên" sub={`${teachers.length} giáo viên`}>
        <form><input name="q" defaultValue={q} placeholder="Tìm giáo viên…" className="input w-60" /></form>
      </PageHeader>
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_340px]">
        {teachers.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Định danh</th><th>Họ tên</th><th>Liên hệ</th><th>Trạng thái</th><th className="text-right">Thao tác</th></tr></thead>
              <tbody>
                {teachers.map((t) => (
                  <tr key={t.id}>
                    <td className="font-semibold">{t.identifier}</td>
                    <td>{t.fullName}</td>
                    <td className="text-xs text-slate-500">{t.phone}<br />{t.email}</td>
                    <td>{t.isActive ? <span className="badge-green">Đang dạy</span> : <span className="badge-gray">Đã ẩn</span>}</td>
                    <td className="whitespace-nowrap text-right">
                      <details className="relative inline-block text-left">
                        <summary className="btn-outline btn-sm cursor-pointer list-none">Sửa</summary>
                        <div className="absolute right-0 z-20 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                          <ActionForm action={saveTeacherAction} className="space-y-3"><TeacherFields t={t} /><SubmitButton className="btn-primary btn-sm w-full">Lưu</SubmitButton></ActionForm>
                        </div>
                      </details>{" "}
                      <InlineAction action={toggleTeacherAction} fields={{ id: t.id }}>{t.isActive ? "Ẩn" : "Hiện"}</InlineAction>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty>{q ? "Không tìm thấy giáo viên nào." : "Danh sách giáo viên trống. Hãy thêm từng người hoặc nhập từ file Excel."}</Empty>}
        <aside className="space-y-6">
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm giáo viên</h2>
            <ActionForm action={saveTeacherAction} className="mt-4 space-y-3" resetOnSuccess><TeacherFields /><SubmitButton className="btn-primary w-full">Thêm</SubmitButton></ActionForm>
          </div>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Nhập từ file Excel</h2>
            <p className="mt-1 text-sm text-slate-500">Tải file mẫu, điền mỗi giáo viên một hàng rồi tải lên.</p>
            <a href="/quan-ly/giao-vien/mau" className="btn-outline btn-sm mt-3"><FileSpreadsheet className="h-4 w-4 text-emerald-600" />Tải file mẫu</a>
            <ActionForm action={importTeachersAction} className="mt-4 space-y-3" resetOnSuccess>
              <input type="file" name="file" accept=".xlsx" required aria-label="File Excel danh sách giáo viên" className="block w-full text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-brand-50 file:px-4 file:py-2 file:font-semibold file:text-brand-700 hover:file:bg-brand-100" />
              <p className="text-xs text-slate-500">Giáo viên có định danh đã tồn tại sẽ được cập nhật, ô để trống thì giữ thông tin cũ. File có lỗi thì không ai được thêm.</p>
              <SubmitButton className="btn-primary w-full">Nhập danh sách</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
