export const Role = {
  ADMIN: 1,
  TIMETABLE_MANAGER: 2,
  RED_STAR: 3,
  MONITOR: 4,
  SUMMARY_GROUP: 5,
  CLUB_LEADER: 6,
  /** Quyền như quản trị viên nhưng chỉ trong một phân hiệu. Là chức vụ riêng để trang nào chưa cho phép rõ ràng thì mặc định không vào được. */
  CAMPUS_ADMIN: 7,
} as const;
export type RoleId = (typeof Role)[keyof typeof Role];

export const ROLE_NAMES: Record<number, string> = {
  1: "Quản trị viên",
  2: "Quản lý thời khóa biểu",
  3: "Sao đỏ",
  4: "Lớp trưởng",
  5: "Nhóm tổng hợp điểm",
  6: "Chủ nhiệm CLB",
  7: "Quản trị phân hiệu",
};

export const DAY_NAMES: Record<number, string> = {
  1: "Thứ 2", 2: "Thứ 3", 3: "Thứ 4", 4: "Thứ 5", 5: "Thứ 6", 6: "Thứ 7", 7: "Chủ nhật",
};

export const PostStatus = { PUBLISHED: 0, HIDDEN: 1, PENDING: 2 } as const;
export const POST_STATUS_NAMES: Record<number, string> = { 0: "Đã đăng", 1: "Đã ẩn", 2: "Chờ duyệt" };

export const RequestStatus = { PENDING: 0, REJECTED: 1, ACCEPTED: 2 } as const;
export const REQUEST_STATUS_NAMES: Record<number, string> = { 0: "Chờ duyệt", 1: "Từ chối", 2: "Chấp nhận" };

/** Logo của trường số 1 có sẵn trong mã nguồn, kèm icon riêng cho trình duyệt; logo các trường khác được tải lên */
export const HVT_LOGO = "/img/logo-truong.png";

/** Tên chung của nền tảng, hiện khi chưa vào trường nào. Tên từng trường nằm ở bảng schools. */
export const PLATFORM_NAME = process.env.PLATFORM_NAME ?? "Cổng thông tin Đoàn trường";
