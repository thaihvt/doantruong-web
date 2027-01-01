import type { NextRequest } from "next/server";
import { LEVELS, rankTable, type Level } from "@/lib/rankings";
import { simpleSheet, xlsxResponse } from "@/lib/excel";
import { toInt } from "@/lib/queries";
import { requireView } from "@/lib/auth";

export async function GET(req: NextRequest) {
  await requireView("/xep-hang");
  const level = (LEVELS.find((l) => l.key === req.nextUrl.searchParams.get("loai"))?.key ?? "tuan") as Level;
  const id = toInt(req.nextUrl.searchParams.get("id"));
  if (!id) return new Response("Thiếu tham số", { status: 400 });
  const data = await rankTable(level, id, toInt(req.nextUrl.searchParams.get("co-so")));
  const label = LEVELS.find((l) => l.key === level)!.label;
  const buf = await simpleSheet(`Xếp hạng thi đua theo ${label.toLowerCase()}`, ["Hạng", "Lớp", ...data.headers, "Tổng điểm"],
    data.rows.map((r) => [r.rank, r.className, ...r.cols, r.total]));
  return xlsxResponse(buf, `xep-hang-${level}-${id}.xlsx`);
}
