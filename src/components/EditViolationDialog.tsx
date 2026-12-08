"use client";
import { useRef } from "react";
import { Pencil, X } from "lucide-react";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { adminEditRecordAction } from "@/app/actions/emulation";

type Vio = { id: number; description: string; subtract: number };

/** Nút "Sửa" mở hộp thoại để quản trị viên sửa một lỗi vi phạm (đổi lỗi, số lần, ghi chú). */
export default function EditViolationDialog({ record, title, groups }: {
  record: { id: number; violationId: number; description: string; quantity: number; note: string };
  title: string;
  groups: (readonly [string, Vio[]])[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const known = groups.some(([, list]) => list.some((v) => v.id === record.violationId));
  return (
    <>
      <button type="button" className="btn-outline btn-sm" onClick={() => ref.current?.showModal()}>
        <Pencil className="h-3.5 w-3.5" />Sửa
      </button>
      <dialog ref={ref} className="m-auto w-[min(92vw,30rem)] rounded-2xl p-0 text-left shadow-2xl backdrop:bg-slate-900/40"
        onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h3 className="font-bold">Sửa vi phạm · {title}</h3>
          <button type="button" aria-label="Đóng" className="rounded p-1 text-slate-400 hover:text-slate-700" onClick={() => ref.current?.close()}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <ActionForm action={adminEditRecordAction} className="space-y-4 px-5 py-4">
          <input type="hidden" name="id" value={record.id} />
          <div>
            <label className="label">Lỗi vi phạm</label>
            <select name="violationId" defaultValue={record.violationId} className="input">
              {!known && <option value={record.violationId}>{record.description}</option>}
              {groups.map(([t, list]) => (
                <optgroup key={t} label={t}>
                  {list.map((v) => <option key={v.id} value={v.id}>{v.description} (−{v.subtract})</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Số lần</label>
            <input name="quantity" type="number" min={0} max={100} defaultValue={record.quantity} className="input w-28" required />
            <p className="mt-1 text-xs text-slate-500">Nhập 0 để xóa lỗi này.</p>
          </div>
          <div>
            <label className="label">Ghi chú</label>
            <input name="note" defaultValue={record.note} className="input" />
          </div>
          <SubmitButton className="btn-primary w-full">Lưu thay đổi</SubmitButton>
        </ActionForm>
      </dialog>
    </>
  );
}
