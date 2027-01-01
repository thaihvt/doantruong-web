import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { SessionUser } from "./auth";
import { toInt } from "./queries";
import { ServiceError } from "./services/emulation";

/**
 * Phân hiệu mà thao tác này áp dụng, null là cơ sở chính.
 * Người phụ trách một phân hiệu luôn ở phân hiệu của mình, bất kể form hay địa chỉ trang gửi lên gì.
 */
export async function pickCampus(me: SessionUser, requested: unknown) {
  const id = me.campusId ?? toInt(requested);
  if (!id) return null;
  const campus = await db.query.campuses.findFirst({ where: eq(schema.campuses.id, id) });
  if (!campus) throw new ServiceError("Phân hiệu không tồn tại.");
  return campus;
}
