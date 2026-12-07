import { asc, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { Empty, PageHeader } from "@/components/ui";
import { saveTeacherAction, toggleTeacherAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";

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
  await requireAdmin();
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
        ) : <Empty>Danh sách giáo viên trống.</Empty>}
        <aside>
          <div className="card card-pad xl:sticky xl:top-24">
            <h2 className="text-lg font-bold">Thêm giáo viên</h2>
            <ActionForm action={saveTeacherAction} className="mt-4 space-y-3" resetOnSuccess><TeacherFields /><SubmitButton className="btn-primary w-full">Thêm</SubmitButton></ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
