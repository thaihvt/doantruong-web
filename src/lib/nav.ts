import { Role } from "./constants";

export type NavItem = { href: string; label: string; desc?: string; roles?: number[]; details?: boolean };
export type NavGroup = { label: string; href?: string; items?: NavItem[]; roles?: number[] };

const A = Role.ADMIN;
const C = Role.CAMPUS_ADMIN;

export const NAV: NavGroup[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Bản tin", href: "/bai-viet" },
  {
    label: "Thời khóa biểu",
    items: [
      { href: "/thoi-khoa-bieu", label: "TKB theo lớp", desc: "Lịch học sáng, chiều của từng lớp" },
      { href: "/thoi-khoa-bieu/giao-vien", label: "TKB theo giáo viên", desc: "Lịch dạy của từng thầy cô" },
      { href: "/quan-ly/thoi-khoa-bieu", label: "Cập nhật TKB", desc: "Tải file Excel TKB mới", roles: [A, C, Role.TIMETABLE_MANAGER] },
    ],
  },
  {
    label: "Thi đua",
    items: [
      { href: "/xep-hang", label: "Bảng xếp hạng", desc: "Theo tuần, tháng, học kỳ, năm học" },
      { href: "/vi-pham", label: "Vi phạm theo ngày", desc: "Danh sách lỗi của các lớp", details: true },
      { href: "/noi-quy", label: "Nội quy", desc: "Các lỗi và điểm trừ", details: true },
      { href: "/phan-cong", label: "Phân công trực tuần", desc: "Sao đỏ chấm lớp nào", details: true },
      { href: "/cham-diem", label: "Chấm điểm thi đua", desc: "Ghi lỗi vi phạm cho lớp", roles: [A, C, Role.RED_STAR, Role.SUMMARY_GROUP] },
      { href: "/yeu-cau", label: "Yêu cầu sửa vi phạm", desc: "Lớp trưởng gửi, quản trị duyệt", roles: [A, C, Role.MONITOR] },
    ],
  },
  {
    label: "Quản lý",
    roles: [A, C, Role.CLUB_LEADER],
    items: [
      { href: "/quan-ly/bai-viet", label: "Bài viết", desc: "Viết, duyệt và ghim bài", roles: [A, C, Role.CLUB_LEADER] },
      { href: "/quan-ly/xep-hang", label: "Xếp hạng thi đua", desc: "Tạo xếp hạng tuần, tháng, kỳ, năm", roles: [A] },
      { href: "/quan-ly/xep-hang", label: "Nhập điểm xếp hạng tuần", desc: "Học tập, phong trào, lao động của các lớp", roles: [C] },
      { href: "/quan-ly/phan-cong", label: "Phân công Sao đỏ", desc: "Tự động phân công chấm lớp", roles: [A, C] },
      { href: "/quan-ly/tai-khoan", label: "Tài khoản", desc: "Tạo, khóa, đặt lại mật khẩu", roles: [A, C] },
      { href: "/quan-ly/lop", label: "Lớp", roles: [A, C] },
      { href: "/quan-ly/giao-vien", label: "Giáo viên", roles: [A, C] },
      { href: "/quan-ly/nam-hoc", label: "Năm học", roles: [A] },
      { href: "/quan-ly/noi-quy", label: "Nội quy và điểm trừ", roles: [A] },
      { href: "/quan-ly/thoi-gian-cham", label: "Thời gian chấm điểm", roles: [A] },
      { href: "/quan-ly/truong", label: "Thông tin trường", desc: "Tên, logo, trang công khai, thang điểm", roles: [A] },
    ],
  },
];

/** `details`: người xem có được thấy vi phạm, nội quy, phân công không */
export function navFor(role: number | null, details: boolean) {
  const ok = (roles?: number[], isDetails?: boolean) => (!isDetails || details) && (!roles || (role != null && roles.includes(role)));
  return NAV.filter((g) => ok(g.roles))
    .map((g) => ({ ...g, items: g.items?.filter((i) => ok(i.roles, i.details)) }))
    .filter((g) => g.href || (g.items && g.items.length));
}
