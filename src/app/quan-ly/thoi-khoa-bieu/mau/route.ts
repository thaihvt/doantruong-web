import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { requireUser } from "@/lib/auth";
import { pickCampus } from "@/lib/campus";
import { Role } from "@/lib/constants";
import { classList } from "@/lib/queries";
import { xlsxResponse } from "@/lib/excel";
import { DAY_NAMES } from "@/lib/constants";

/** Sinh file mẫu TKB với danh sách lớp hiện tại */
export async function GET(req: NextRequest) {
  const me = await requireUser(Role.ADMIN, Role.CAMPUS_ADMIN, Role.TIMETABLE_MANAGER);
  const campus = await pickCampus(me, req.nextUrl.searchParams.get("campusId")).catch(() => null);
  const classes = (await classList()).filter((c) => c.campusId === (campus?.id ?? null));
  const wb = new ExcelJS.Workbook();
  for (const [sheet, perDay, labels] of [
    ["TKB Sang", 5, ["Tiết 1", "Tiết 2", "Tiết 3", "Tiết 4", "Tiết 5"]],
    ["TKB Chiều", 4, ["Tiết 1 (chẵn)", "Tiết 2 (chẵn)", "Tiết 1 (lẻ)", "Tiết 2 (lẻ)"]],
  ] as const) {
    const ws = wb.addWorksheet(sheet);
    ws.getCell("A1").value = `THỜI KHÓA BIỂU ${sheet === "TKB Sang" ? "BUỔI SÁNG" : "BUỔI CHIỀU"}${campus ? ` - ${campus.name.toUpperCase()}` : ""}`;
    ws.getCell("A1").font = { bold: true, size: 14 };
    ws.getCell("A3").value = "Ô dữ liệu: Môn-ĐịnhDanhGV (ví dụ T-BHương)";
    ws.getRow(5).getCell(1).value = "Thứ";
    ws.getRow(5).getCell(2).value = "Tiết";
    classes.forEach((c, i) => {
      const cell = ws.getRow(5).getCell(4 + i);
      cell.value = c.identifier;
      cell.font = { bold: true };
      ws.getColumn(4 + i).width = 14;
    });
    for (let d = 0; d < 6; d++) {
      for (let s = 0; s < perDay; s++) {
        const row = ws.getRow(6 + d * perDay + s);
        if (s === 0) row.getCell(1).value = DAY_NAMES[d + 1];
        row.getCell(2).value = labels[s];
      }
    }
    ws.getColumn(2).width = 14;
  }
  return xlsxResponse(Buffer.from(await wb.xlsx.writeBuffer()), `mau-thoi-khoa-bieu${campus ? `-${campus.name.replace(/[\\/:*?"<>|]/g, "")}` : ""}.xlsx`);
}
