import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, type PoolClient } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { pool?: Pool };

export const pool =
  globalForDb.pool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DB_POOL_MAX ?? (process.env.VERCEL ? 3 : 10)),
  });
if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

/** Vai trò không có đặc quyền, do scripts/migrate.mjs tạo khi tài khoản CSDL có quyền bỏ qua Row-Level Security */
const RESTRICTED_ROLE = "doantruong_app";

let setRole: Promise<string> | undefined;
/** Superuser và tài khoản BYPASSRLS (Docker, Neon) không bị RLS chặn, nên phải chuyển sang vai trò thường trước khi truy vấn. */
function setRoleSql() {
  setRole ??= pool
    .query<{ bypass: boolean }>("SELECT rolsuper OR rolbypassrls AS bypass FROM pg_roles WHERE rolname = current_user")
    .then(({ rows }) => (rows[0].bypass ? `SET LOCAL ROLE ${RESTRICTED_ROLE};` : ""))
    .catch((e) => {
      setRole = undefined;
      throw e;
    });
  return setRole;
}

/** Câu lệnh mở giao dịch gắn với một trường. SET LOCAL hết hiệu lực khi giao dịch kết thúc nên kết nối trả về pool luôn sạch. */
async function scopeSql(schoolId: number) {
  if (!Number.isSafeInteger(schoolId) || schoolId <= 0) throw new Error("Mã trường không hợp lệ.");
  return `${await setRoleSql()} SET LOCAL app.school_id = '${schoolId}'`;
}

/**
 * Bọc pool để MỌI câu truy vấn đều chạy trong giao dịch đã gắn với một trường.
 * `resolve` cho biết trường nào; nếu nó báo lỗi thì câu truy vấn không được gửi đi.
 * (drizzle nhận ra pool qua chữ "Pool" trong tên lớp.)
 */
class SchoolPool {
  constructor(private resolve: () => number | Promise<number>) {}

  async query(...args: unknown[]) {
    const scope = await scopeSql(await this.resolve());
    const client = await pool.connect();
    let broken: Error | undefined;
    try {
      await client.query(`BEGIN; ${scope}`);
      const result = await (client.query as (...a: unknown[]) => Promise<unknown>)(...args);
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK").catch((err) => { broken = err; });
      throw e;
    } finally {
      client.release(broken);
    }
  }

  /** Dùng cho db.transaction(): drizzle gửi "begin", ta gắn trường ngay sau đó */
  async connect() {
    const scope = await scopeSql(await this.resolve());
    const client: PoolClient = await pool.connect();
    const query = client.query.bind(client) as (...a: unknown[]) => Promise<unknown>;
    return {
      query: async (...args: unknown[]) => {
        const result = await query(...args);
        const text = typeof args[0] === "string" ? args[0] : (args[0] as { text: string }).text;
        if (/^begin\b/i.test(text)) await query(scope);
        return result;
      },
      release: () => client.release(),
    };
  }
}

export function scopedDb(resolve: () => number | Promise<number>) {
  return drizzle(new SchoolPool(resolve) as unknown as Pool, { schema });
}
