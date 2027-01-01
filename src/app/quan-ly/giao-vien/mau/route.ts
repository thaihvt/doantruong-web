import ExcelJS from "exceljs";
import { requireAnyAdmin } from "@/lib/auth";
import { xlsxResponse } from "@/lib/excel";
import { TEACHER_COLUMNS } from "@/lib/services/teachers";

/** File mẫu danh sách giáo viên. Ví dụ nằm ở sheet riêng để không bị nhập nhầm. */
export async function GET() {
  await requireAnyAdmin();
  const wb = new ExcelJS.Workbook();
  const widths = [18, 30, 18, 32];
  const table = (name: string) => {
    const ws = wb.addWorksheet(name);
    ws.columns = widths.map((width) => ({ width, style: { numFmt: "@" } })); // dạng chữ để giữ số 0 đầu số điện thoại
    ws.addRow(TEACHER_COLUMNS.map((c) => c.title)).eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D55EF" } };
      c.alignment = { horizontal: "center" };
    });
    return ws;
  };
  table("Giáo viên").views = [{ state: "frozen", ySplit: 1 }];
  const guide = table("Ví dụ và hướng dẫn");
  guide.addRow(["BHương", "Nguyễn Bích Hương", "0912345678", "bhuong@example.com"]);
  guide.addRow(["VNam", "Trần Văn Nam", "", ""]);
  guide.addRow([]);
  for (const line of [
    'Điền danh sách vào sheet "Giáo viên", mỗi giáo viên một hàng, giữ nguyên hàng tiêu đề.',
    "Định danh: bắt buộc, không trùng nhau, viết giống hệt tên giáo viên trong file thời khóa biểu.",
    "Họ tên, điện thoại, email: có thể để trống rồi bổ sung sau.",
  ]) guide.addRow([line]);
  return xlsxResponse(Buffer.from(await wb.xlsx.writeBuffer()), "mau-danh-sach-giao-vien.xlsx");
}
