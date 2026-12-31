import "server-only";
import ExcelJS from "exceljs";
import { ServiceError } from "./services/emulation";

export const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();

export async function loadWorkbook(buf: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf);
  } catch {
    throw new ServiceError("Không đúng định dạng file (cần file .xlsx).");
  }
  return wb;
}

/** Chữ trong một ô, kể cả ô có định dạng, đường dẫn (email) hoặc công thức */
export function cellText(ws: ExcelJS.Worksheet, row: number, col: number): string {
  const read = (v: unknown): string => {
    if (v == null) return "";
    if (typeof v === "object") {
      const o = v as { richText?: { text: string }[]; text?: unknown; result?: unknown; error?: string };
      if (o.richText) return o.richText.map((t) => t.text).join("").trim();
      if (o.text != null) return read(o.text);
      if (o.result != null) return read(o.result);
      if (o.error || "formula" in o || "sharedFormula" in o) return "";
    }
    return String(v).trim();
  };
  return read(ws.getRow(row).getCell(col).value);
}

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
