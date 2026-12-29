"use client";
import { useState } from "react";
import SearchSelect from "./SearchSelect";

type Item = { slug: string; name: string; address: string; publicEnabled: boolean };

/** Ô chọn trường ở màn hình đăng nhập, kèm lối vào trang công khai nếu trường có bật */
export default function SchoolPicker({ schools, defaultSlug }: { schools: Item[]; defaultSlug: string }) {
  const [slug, setSlug] = useState(defaultSlug);
  const school = schools.find((s) => s.slug === slug);
  return (
    <div>
      <label className="label" htmlFor="school">Trường</label>
      <input type="hidden" name="school" value={slug} />
      <SearchSelect id="school" defaultValue={defaultSlug} onPick={setSlug} placeholder="Gõ tên trường để tìm…"
        emptyText="Không tìm thấy trường. Hãy thử gõ ít chữ hơn."
        options={schools.map((s) => ({ value: s.slug, label: s.name }))} />
      {school?.publicEnabled && (
        // Thẻ <a> thường: đường dẫn này đặt cookie rồi chuyển trang, không được tải trước
        <a href={`/truong/${school.slug}`} className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
          Chỉ xem tin tức, xếp hạng, thời khóa biểu →
        </a>
      )}
    </div>
  );
}
