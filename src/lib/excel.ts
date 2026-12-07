import "server-only";
import ExcelJS from "exceljs";

/** Tạo file Excel đơn giản: tiêu đề + bảng */
export async function simpleSheet(title: string, headers: string[], rows: (string | number | null)[][]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Sheet1");
  ws.mergeCells(1, 1, 1, headers.length);
  ws.getCell(1, 1).value = title;
  ws.getCell(1, 1).font = { bold: true, size: 14 };
  ws.getCell(1, 1).alignment = { horizontal: "center" };
  const h = ws.addRow([]);
  h.values = [];
  ws.addRow(headers).eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D55EF" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });
  for (const r of rows) ws.addRow(r);
  ws.columns.forEach((col, i) => { col.width = Math.min(60, Math.max(10, headers[i].length + 4, ...rows.map((r) => String(r[i] ?? "").length + 2))); });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export function xlsxResponse(buf: Buffer, filename: string) {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    },
  });
}
