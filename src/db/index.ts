import "server-only";
import { currentSchoolId } from "@/lib/tenant";
import { scopedDb } from "./pool";
import * as schema from "./schema";

/**
 * CSDL của trường mà người dùng đang ở. Trường lấy từ phiên đăng nhập (hoặc trang công khai đang xem),
 * không bao giờ lấy từ tham số trên địa chỉ web. Không xác định được trường thì mọi truy vấn đều báo lỗi.
 */
export const db = scopedDb(async () => {
  const id = await currentSchoolId();
  if (!id) throw new Error("Chưa xác định được trường.");
  return id;
});
export type DB = typeof db;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
