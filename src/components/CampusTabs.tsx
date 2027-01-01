import { MAIN_CAMPUS } from "@/lib/queries";
import { Tabs } from "./ui";

/** Chọn phân hiệu đang xem (tham số ?co-so=). Trường không có phân hiệu, hoặc người xem chỉ phụ trách một nơi (`fixed`), thì không hiện gì. */
export default function CampusTabs({ path, campuses, value, params = {}, fixed = false }: {
  path: string; campuses: { id: number; name: string }[]; value: number | null; params?: Record<string, string>; fixed?: boolean;
}) {
  if (!campuses.length || fixed) return null;
  return (
    <div className="mb-6">
      <Tabs active={String(value ?? 0)} items={[{ id: 0, name: MAIN_CAMPUS }, ...campuses].map((c) => ({
        key: String(c.id), label: c.name, href: `${path}?${new URLSearchParams({ ...params, "co-so": String(c.id) })}`,
      }))} />
    </div>
  );
}
