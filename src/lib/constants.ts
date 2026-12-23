export const Role = {
  ADMIN: 1,
  TIMETABLE_MANAGER: 2,
  RED_STAR: 3,
  MONITOR: 4,
  SUMMARY_GROUP: 5,
  CLUB_LEADER: 6,
} as const;
export type RoleId = (typeof Role)[keyof typeof Role];

export const ROLE_NAMES: Record<number, string> = {
  1: "Quản trị viên",
  2: "Quản lý thời khóa biểu",
  3: "Sao đỏ",
  4: "Lớp trưởng",
  5: "Nhóm tổng hợp điểm",
  6: "Chủ nhiệm CLB",
};

export const DAY_NAMES: Record<number, string> = {
  1: "Thứ 2", 2: "Thứ 3", 3: "Thứ 4", 4: "Thứ 5", 5: "Thứ 6", 6: "Thứ 7", 7: "Chủ nhật",
};

export const PostStatus = { PUBLISHED: 0, HIDDEN: 1, PENDING: 2 } as const;
export const POST_STATUS_NAMES: Record<number, string> = { 0: "Đã đăng", 1: "Đã ẩn", 2: "Chờ duyệt" };

export const RequestStatus = { PENDING: 0, REJECTED: 1, ACCEPTED: 2 } as const;
export const REQUEST_STATUS_NAMES: Record<number, string> = { 0: "Chờ duyệt", 1: "Từ chối", 2: "Chấp nhận" };

/** Điểm tối đa ngoài nề nếp (Constant.java hệ thống cũ) – có thể đổi qua biến môi trường */
export const MAX_LEARNING = Number(process.env.MAX_LEARNING_GRADE ?? 20);
export const MAX_MOVEMENT = Number(process.env.MAX_MOVEMENT_GRADE ?? 0.2);
export const MAX_LABOR = Number(process.env.MAX_LABOR_GRADE ?? 0.2);

export const SITE = {
  name: process.env.NEXT_PUBLIC_SITE_NAME ?? "Đoàn trường THPT Chuyên Hoàng Văn Thụ",
  short: process.env.NEXT_PUBLIC_SITE_SHORT ?? "Đoàn trường HVT",
  // dùng || vì .env.example để trống SITE_ADDRESS=
  address: process.env.SITE_ADDRESS || "Phường Hòa Bình, Tỉnh Phú Thọ",
  phone: process.env.SITE_PHONE ?? "",
  email: process.env.SITE_EMAIL ?? "",
  facebook: process.env.SITE_FACEBOOK ?? "",
};
