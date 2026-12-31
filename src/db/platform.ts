import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { pool, scopedDb } from "./pool";
import * as schema from "./schema";

/** CSDL của cả nền tảng: CHỈ dùng cho bảng schools và platform_admins. Các bảng khác sẽ trống vì bị RLS chặn. */
export const platformDb = drizzle(pool, { schema });

/** CSDL của một trường cụ thể, dùng khi chưa có phiên đăng nhập (lúc đăng nhập, quản trị hệ thống). */
export const forSchool = (schoolId: number) => scopedDb(() => schoolId);
