import Link from "next/link";
import { desc, gt } from "drizzle-orm";
import { Shuffle } from "lucide-react";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import { PageHeader } from "@/components/ui";
import { deleteAssignmentAction, generateAssignmentAction } from "@/app/actions/manage";
import { requireAdmin } from "@/lib/auth";
import { addDays, fmtDate, mondayOf, today } from "@/lib/dates";

export const metadata = { title: "Phân công Sao đỏ" };

export default async function ManageAssignment() {
  await requireAdmin();
  const S = schema;
  const t = today();
  const dates = (await db.selectDistinct({ d: S.redStarAssignments.fromDate }).from(S.redStarAssignments).orderBy(desc(S.redStarAssignments.fromDate))).map((r) => r.d);
  const future = new Set((await db.selectDistinct({ d: S.redStarAssignments.fromDate }).from(S.redStarAssignments).where(gt(S.redStarAssignments.fromDate, t))).map((r) => r.d));
  return (
    <>
      <PageHeader title="Phân công Sao đỏ" sub="Tự động phân công mỗi lớp 2 Sao đỏ chấm chéo" />
      <div className="container-x grid gap-6 py-8 lg:grid-cols-2">
        <div className="card card-pad">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Shuffle className="h-5 w-5 text-brand-600" />Tạo phân công mới</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
            <li>Mỗi lớp được 2 Sao đỏ đến từ 2 lớp khác nhau.</li>
            <li>Sao đỏ không chấm lớp cùng khối với lớp mình.</li>
            <li>Không lặp lại lớp đã chấm ở lần phân công trước.</li>
            <li>Không chấm chéo: lớp A chấm lớp B thì lớp B không chấm lớp A.</li>
          </ul>
          <ActionForm action={generateAssignmentAction} className="mt-5 space-y-3" confirm="Tạo phân công mới? Các phân công từ ngày này trở về sau sẽ bị ghi đè.">
            <div><label className="label">Áp dụng từ ngày</label><input type="date" name="fromDate" min={addDays(t, 1)} defaultValue={addDays(mondayOf(t), 7)} className="input" required /></div>
            <SubmitButton>Tạo phân công tự động</SubmitButton>
          </ActionForm>
        </div>
        <div className="card card-pad">
          <h2 className="text-lg font-bold">Các đợt phân công</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {dates.map((d) => (
              <li key={d} className="flex items-center justify-between py-3">
                <span>Từ <b>{fmtDate(d)}</b> {future.has(d) && <span className="badge-amber ml-1">Sắp áp dụng</span>}</span>
                <span className="flex gap-2">
                  <Link href={`/phan-cong?ngay=${d}`} className="btn-ghost btn-sm">Xem</Link>
                  {future.has(d) && <InlineAction action={deleteAssignmentAction} fields={{ fromDate: d }} className="btn-outline btn-sm text-red-600" confirm="Xóa đợt phân công này?">Xóa</InlineAction>}
                </span>
              </li>
            ))}
            {!dates.length && <li className="py-3 text-slate-500">Chưa có phân công.</li>}
          </ul>
        </div>
      </div>
    </>
  );
}
