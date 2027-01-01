import type { Campus } from "@/db/schema";

/** Ô chọn phân hiệu. Trường không có phân hiệu thì không hiện gì. */
export default function CampusSelect({ campuses, value, label = "Cơ sở", none = "Cơ sở chính", className = "input" }: {
  campuses: Campus[]; value?: number | null; label?: string; none?: string; className?: string;
}) {
  if (!campuses.length) return null;
  return (
    <label className="block"><span className="label">{label}</span>
      <select name="campusId" defaultValue={value ?? ""} className={className}>
        <option value="">{none}</option>
        {campuses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}
