import "server-only";
import { like } from "drizzle-orm";
import { db, schema } from "@/db";
import { Role } from "../constants";

const PREFIX: Record<number, string> = {
  [Role.ADMIN]: "admin", [Role.TIMETABLE_MANAGER]: "tkb", [Role.RED_STAR]: "saodo", [Role.MONITOR]: "loptruong",
  [Role.SUMMARY_GROUP]: "tonghop", [Role.CLUB_LEADER]: "clb", [Role.CAMPUS_ADMIN]: "quantriph",
};

export function stripAccents(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/\s+/g, "");
}

/** Sinh tên đăng nhập theo quy tắc cũ: saodo1_10toan, loptruong1_11anh ... */
export async function generateUsername(role: number, cls?: { grade: number; giftedName: string } | null) {
  const base = PREFIX[role] ?? "user";
  const suffix = cls ? `_${stripAccents(`${cls.grade}${cls.giftedName}`)}` : "";
  const existing = new Set((await db.select({ u: schema.users.username }).from(schema.users).where(like(schema.users.username, `${base}%`))).map((r) => r.u.toLowerCase()));
  let i = 1;
  while (existing.has(`${base}${i}${suffix}`)) i++;
  return `${base}${i}${suffix}`;
}

export function randomPassword(len = 10) {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  return Array.from(arr, (n) => chars[n % chars.length]).join("");
}
