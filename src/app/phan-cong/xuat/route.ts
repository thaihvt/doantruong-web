import type { NextRequest } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { simpleSheet, xlsxResponse } from "@/lib/excel";
import { fmtDate, isValidDate } from "@/lib/dates";
import { classAt, classList, classNameMap, toInt } from "@/lib/queries";
import { requireView } from "@/lib/auth";

/** Tải phân công trực tuần ra Excel (như nút "Tải xuống" của web cũ) */
export async function GET(req: NextRequest) {
  await requireView("/phan-cong", true);
  const date = req.nextUrl.searchParams.get("ngay");
  if (!isValidDate(date)) return new Response("Thiếu ngày", { status: 400 });
  const S = schema;
  const [classes, names] = await Promise.all([classList(false), classNameMap()]);
  const rows = await db.select({ classId: S.redStarAssignments.classId, starClass: S.users.classId, username: S.users.username })
    .from(S.redStarAssignments).innerJoin(S.users, eq(S.redStarAssignments.redStarId, S.users.id))
    .where(and(eq(S.redStarAssignments.fromDate, date), classAt(S.redStarAssignments.classId, toInt(req.nextUrl.searchParams.get("co-so"))))).orderBy(asc(S.users.username));
  const byClass = new Map<number, string[]>();
  for (const r of rows) (byClass.get(r.classId) ?? byClass.set(r.classId, []).get(r.classId)!)
    .push(`${r.username}${r.starClass ? ` (${names.get(r.starClass)})` : ""}`);
  const data = classes.filter((c) => byClass.has(c.id)).map((c, i) => [i + 1, c.name, byClass.get(c.id)![0] ?? "", byClass.get(c.id)![1] ?? ""]);
  const buf = await simpleSheet(`Phân công trực tuần áp dụng từ ngày ${fmtDate(date)}`, ["STT", "Lớp được chấm", "Sao đỏ 1", "Sao đỏ 2"], data);
  return xlsxResponse(buf, `phan-cong-truc-tuan-${date}.xlsx`);
}
