"use client";
import { useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";

export type SearchOption = { value: string; label: string; hint?: string };

/** Bỏ dấu tiếng Việt, chữ thường để tìm gần đúng */
function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
}

/** Điểm khớp: càng nhỏ càng tốt; null = không khớp */
function score(text: string, q: string): number | null {
  if (!q) return 0;
  const t = norm(text);
  const idx = t.indexOf(q);
  if (idx >= 0) return idx === 0 || t[idx - 1] === " " ? 0 : 1; // khớp liền mạch (ưu tiên đầu từ)
  const words = q.split(" ");
  if (words.every((w) => t.includes(w))) return 2; // đủ các từ, khác thứ tự (vd "lan nguyen")
  // Gõ tắt/thiếu chữ: các ký tự xuất hiện theo đúng thứ tự (vd "ntlan" → "Nguyễn Thị Lan")
  let i = 0;
  for (const ch of t) if (ch === q.replace(/ /g, "")[i]) i++;
  return i === q.replace(/ /g, "").length ? 3 : null;
}

/**
 * Ô chọn có tìm kiếm: gõ một phần tên (có dấu hoặc không dấu) để lọc, chọn xong tự gửi form.
 * Giá trị được gửi qua input ẩn `name`. Truyền `onPick` thì chọn xong không gửi form mà báo cho component cha tự giữ giá trị.
 */
export default function SearchSelect({ name, options, defaultValue = "", placeholder = "Gõ để tìm…", emptyText = "Không tìm thấy kết quả phù hợp.", onPick, id }: {
  name?: string; options: SearchOption[]; defaultValue?: string; placeholder?: string; emptyText?: string;
  onPick?: (value: string) => void; id?: string;
}) {
  const selected = options.find((o) => o.value === defaultValue);
  const [query, setQuery] = useState(selected?.label ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hidden = useRef<HTMLInputElement>(null);
  const listId = useId();

  const results = useMemo(() => {
    const q = norm(query);
    if (selected && query === selected.label) return options; // vừa chọn: hiện toàn bộ danh sách
    const scored = options.map((o) => ({ o, s: score(`${o.label} ${o.hint ?? ""}`, q) })).filter((x) => x.s != null);
    // Chỉ dùng kiểu khớp "gõ tắt" khi không có kết quả khớp trực tiếp, để danh sách không bị nhiễu
    const direct = scored.filter((x) => x.s! < 3);
    return (direct.length ? direct : scored).sort((a, b) => a.s! - b.s!).map((x) => x.o);
  }, [query, options, selected]);

  const pick = (o: SearchOption) => {
    setQuery(o.label);
    setOpen(false);
    if (onPick) onPick(o.value);
    else if (hidden.current) {
      hidden.current.value = o.value;
      hidden.current.form?.requestSubmit();
    }
  };

  /** Gõ lại thì bỏ lựa chọn cũ, tránh gửi đi giá trị khác với chữ đang hiện */
  const type = (text: string) => {
    setQuery(text);
    setOpen(true);
    setActive(0);
    onPick?.("");
  };

  return (
    <div className="relative">
      {!onPick && <input ref={hidden} type="hidden" name={name} defaultValue={defaultValue} />}
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        id={id} type="text" role="combobox" aria-controls={listId} aria-expanded={open} aria-autocomplete="list" autoComplete="off"
        value={query} placeholder={placeholder} className="input pl-9 pr-9"
        onFocus={(e) => { setOpen(true); e.currentTarget.select(); }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => type(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); if (results[active]) pick(results[active]); }
          else if (e.key === "Escape") setOpen(false);
        }}
      />
      {query && (
        <button type="button" aria-label="Xóa" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
          onMouseDown={(e) => e.preventDefault()} onClick={() => type("")}>
          <X className="h-4 w-4" />
        </button>
      )}
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {results.length ? results.slice(0, 100).map((o, i) => (
            <li key={o.value} role="option" aria-selected={i === active}
              className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm ${i === active ? "bg-brand-50 text-brand-800" : "hover:bg-slate-50"} ${o.value === defaultValue ? "font-semibold" : ""}`}
              onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(o)}>
              <span>{o.label}</span>{o.hint && <span className="text-xs text-slate-400">{o.hint}</span>}
            </li>
          )) : <li className="px-3 py-2 text-sm text-slate-500">{emptyText}</li>}
        </ul>
      )}
    </div>
  );
}
