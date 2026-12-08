/** Chuyển lịch sử chỉnh sửa (dữ liệu cũ có thể chứa thẻ HTML như <br>) thành văn bản thuần để hiển thị an toàn. */
export function historyText(h: string | null | undefined) {
  if (!h) return "";
  return h.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li)>/gi, "\n").replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
}
