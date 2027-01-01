import type { NextRequest } from "next/server";
import { addDays, fmtDate, isValidDate, today } from "@/lib/dates";
import { simpleSheet, xlsxResponse } from "@/lib/excel";
import { classList, toInt } from "@/lib/queries";
import { violationRows } from "@/lib/violations";
import { r2 } from "@/lib/services/emulation";
import { requireView } from "@/lib/auth";

export async function GET(req: NextRequest) {
  await requireView("/vi-pham", true);
  const p = req.nextUrl.searchParams;
  const from = isValidDate(p.get("tu")) ? p.get("tu")! : today();
  let to = isValidDate(p.get("den")) ? p.get("den")! : from;
  if (to > addDays(from, 366)) to = addDays(from, 366);
  const grade = Number(p.get("khoi")) || null;
  const giftedId = toInt(p.get("he"));
  const place = p.get("co-so");
  const all = await classList(false);
  const info = new Map(all.map((c) => [c.id, c]));
  const names = new Map(all.map((c) => [c.id, c.name]));
  const rows = (await violationRows({ from, to, classId: toInt(p.get("lop")) }))
    .filter((r) => (!place || (info.get(r.classId)?.campusId ?? 0) === Number(place)) && (!grade || info.get(r.classId)?.grade === grade) && (!giftedId || info.get(r.classId)?.giftedClassId === giftedId));
  const buf = await simpleSheet(`Danh sách vi phạm từ ${fmtDate(from)} đến ${fmtDate(to)}`,
    ["Ngày", "Lớp", "Nội quy", "Lỗi vi phạm", "Số lần", "Điểm trừ", "Ghi chú", "Người chấm"],
    rows.map((r) => [fmtDate(r.date), names.get(r.classId) ?? "", r.typeName, r.description, r.quantity, r2(r.quantity * r.subtract), r.note, r.createdBy]));
  return xlsxResponse(buf, `vi-pham-${from}-${to}.xlsx`);
}
