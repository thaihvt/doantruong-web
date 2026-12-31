"use client";
import { useEffect, useRef, useState } from "react";

/** Ô tải một ảnh lên (logo, ảnh bìa), gửi đường dẫn ảnh qua input ẩn `name` */
export default function ImageField({ name, label, hint, defaultValue }: { name: string; label: string; hint?: string; defaultValue: string }) {
  const [url, setUrl] = useState(defaultValue);
  const [msg, setMsg] = useState("");
  const input = useRef<HTMLInputElement>(null);
  // Form được làm trống thì ảnh cũng phải trở về ban đầu, nếu không logo trường vừa thêm sẽ dính sang trường sau
  useEffect(() => {
    const form = input.current?.form;
    const reset = () => { setUrl(defaultValue); setMsg(""); };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [defaultValue]);
  const upload = async (file?: File) => {
    if (!file) return;
    setMsg("Đang tải ảnh…");
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Tải ảnh thất bại.");
      setUrl(data.url);
      setMsg("");
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  return (
    <div>
      <span className="label">{label}</span>
      <input ref={input} type="hidden" name={name} value={url} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && <img src={url} alt="" className="mb-2 h-20 rounded-lg border border-slate-200 bg-white object-contain" />}
      <div className="flex flex-wrap items-center gap-2">
        <label className="btn-outline btn-sm cursor-pointer">
          {url ? "Đổi ảnh" : "Chọn ảnh"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        {url && <button type="button" className="btn-ghost btn-sm" onClick={() => setUrl("")}>Bỏ ảnh</button>}
      </div>
      {(msg || hint) && <p className="mt-1 text-xs text-slate-500">{msg || hint}</p>}
    </div>
  );
}
