#!/usr/bin/env node
/** Áp dụng các migration trong thư mục drizzle/ (chạy khi cài đặt hoặc nâng cấp). */
import process from "node:process";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
await migrate(drizzle(pool), { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
console.log("Đã cập nhật cấu trúc CSDL.");
await pool.end();
