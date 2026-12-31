"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

export type ActionState = { ok?: string; error?: string; at?: number } | null;
type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const PendingCtx = createContext(false);

/**
 * Form gọi Server Action và hiển thị thông báo thành công/lỗi.
 * Gửi bằng onSubmit để form KHÔNG bị xóa trắng khi có lỗi (React mặc định reset form sau action).
 */
export default function ActionForm({
  action, children, className, resetOnSuccess = false, confirm, id,
}: {
  action: Action; children: React.ReactNode; className?: string; resetOnSuccess?: boolean; confirm?: string; id?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <PendingCtx.Provider value={pending}>
      <form
        id={id}
        ref={ref}
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          if (confirm && !window.confirm(confirm)) return;
          const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => formAction(fd));
        }}
      >
        {children}
        {state?.error && <p className="alert-error mt-3 whitespace-pre-line" role="alert">{state.error}</p>}
        {state?.ok && <p className="alert-success mt-3 whitespace-pre-line" role="status">{state.ok}</p>}
      </form>
    </PendingCtx.Provider>
  );
}

export function SubmitButton({ children, className = "btn-primary", name, value }: {
  children: React.ReactNode; className?: string; name?: string; value?: string;
}) {
  const ctxPending = useContext(PendingCtx);
  const { pending: formPending } = useFormStatus();
  const pending = ctxPending || formPending;
  return (
    <button type="submit" className={className} disabled={pending} name={name} value={value}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/** Nút gọi action nhỏ (xóa, khóa...) có hỏi xác nhận */
export function InlineAction({ action, children, confirm, className = "btn-outline btn-sm", fields = {} }: {
  action: Action; children: React.ReactNode; confirm?: string; className?: string; fields?: Record<string, string | number>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <PendingCtx.Provider value={pending}>
      <form className="inline" onSubmit={(e) => {
        e.preventDefault();
        if (pending || (confirm && !window.confirm(confirm))) return;
        const fd = new FormData(e.currentTarget);
        startTransition(() => formAction(fd));
      }}>
        {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <SubmitButton className={className}>{children}</SubmitButton>
        {state?.error && <span className="ml-2 text-xs text-red-600">{state.error}</span>}
        {state?.ok && /mật khẩu mới/i.test(state.ok) && <span className="ml-2 rounded bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">{state.ok}</span>}
      </form>
    </PendingCtx.Provider>
  );
}
