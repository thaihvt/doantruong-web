import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { deleteViolationAction, deleteViolationTypeAction, saveViolationAction, saveViolationTypeAction } from "@/app/actions/admin";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Quản lý nội quy" };

export default async function RulesAdmin() {
  await requireAdmin();
  const [types, vios] = await Promise.all([
    db.select().from(schema.violationTypes).where(eq(schema.violationTypes.isActive, true)).orderBy(asc(schema.violationTypes.id)),
    db.select().from(schema.violations).where(eq(schema.violations.isActive, true)).orderBy(asc(schema.violations.id)),
  ]);
  const typeOptions = types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>);
  return (
    <>
      <PageHeader title="Nội quy và điểm trừ" sub={`Tổng điểm nề nếp tối đa: ${types.reduce((s, t) => s + t.totalGrade, 0)}`} />
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {types.map((t) => (
            <section key={t.id} className="card overflow-hidden">
              <ActionForm action={saveViolationTypeAction} className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
                <input type="hidden" name="id" value={t.id} />
                <input name="name" defaultValue={t.name} className="input-sm min-w-60 flex-1 font-semibold" aria-label="Tên nội quy" />
                <label className="flex items-center gap-1 text-sm text-slate-500">Tối đa<input name="totalGrade" defaultValue={t.totalGrade} className="input-sm w-20" /></label>
                <SubmitButton className="btn-outline btn-sm">Lưu</SubmitButton>
              </ActionForm>
              <div className="flex justify-end px-5 pt-2">
                <InlineAction action={deleteViolationTypeAction} fields={{ id: t.id }} className="text-xs text-red-600 hover:underline" confirm={`Xóa nội quy "${t.name}"?`}>Xóa nội quy này</InlineAction>
              </div>
              <ul className="divide-y divide-slate-100">
                {vios.filter((v) => v.typeId === t.id).map((v) => (
                  <li key={v.id} className="px-5 py-3">
                    <ActionForm action={saveViolationAction} className="flex flex-wrap items-start gap-2">
                      <input type="hidden" name="id" value={v.id} /><input type="hidden" name="typeId" value={v.typeId} />
                      <textarea name="description" defaultValue={v.description} rows={2} className="input-sm min-w-60 flex-1" aria-label="Mô tả" />
                      <label className="flex items-center gap-1 text-sm text-slate-500">Trừ<input name="subtractGrade" defaultValue={v.subtractGrade} className="input-sm w-20" /></label>
                      <SubmitButton className="btn-outline btn-sm">Lưu</SubmitButton>
                    </ActionForm>
                    <InlineAction action={deleteViolationAction} fields={{ id: v.id }} className="mt-1 text-xs text-red-600 hover:underline" confirm="Xóa lỗi này?">Xóa</InlineAction>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <aside className="space-y-6">
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm lỗi vi phạm</h2>
            <ActionForm action={saveViolationAction} className="mt-4 space-y-3" resetOnSuccess>
              <div><label className="label">Nội quy</label><select name="typeId" className="input">{typeOptions}</select></div>
              <div><label className="label">Mô tả lỗi</label><textarea name="description" rows={3} className="input" required /></div>
              <div><label className="label">Điểm trừ mỗi lần</label><input name="subtractGrade" className="input" placeholder="0.2" required /></div>
              <SubmitButton className="btn-primary w-full">Thêm lỗi</SubmitButton>
            </ActionForm>
          </div>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm nội quy (nhóm lỗi)</h2>
            <ActionForm action={saveViolationTypeAction} className="mt-4 space-y-3" resetOnSuccess>
              <div><label className="label">Tên nội quy</label><input name="name" className="input" required /></div>
              <div><label className="label">Điểm tối đa</label><input name="totalGrade" className="input" required /></div>
              <SubmitButton className="btn-primary w-full">Thêm nội quy</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
