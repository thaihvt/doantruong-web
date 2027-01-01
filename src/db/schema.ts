/**
 * Lược đồ CSDL PostgreSQL. Bám sát CSDL cũ HVTSchool (SQL Server) để chuyển dữ liệu dễ dàng.
 * Tên bảng cũ ghi ở chú thích từng bảng.
 */
import {
  boolean, check, date, doublePrecision, index, integer, pgTable, serial, smallint, text, time, timestamp, uniqueIndex, varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/**
 * TRƯỜNG – mỗi trường dùng nền tảng là một dòng. Bảng này và platform_admins là dữ liệu của cả nền tảng;
 * mọi bảng còn lại đều có school_id và bị PostgreSQL chặn theo trường (Row-Level Security, xem drizzle/0001_multi_school.sql).
 */
export const schools = pgTable("schools", {
  id: serial("id").primaryKey(),
  /** Mã ngắn dùng trong đường dẫn /truong/<slug> */
  slug: varchar("slug", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  shortName: varchar("short_name", { length: 100 }).notNull(),
  address: varchar("address", { length: 300 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull().default(""),
  email: varchar("email", { length: 100 }).notNull().default(""),
  facebook: varchar("facebook", { length: 300 }).notNull().default(""),
  logo: varchar("logo", { length: 1000 }).notNull().default(""),
  heroImage: varchar("hero_image", { length: 1000 }).notNull().default(""),
  photo: varchar("photo", { length: 1000 }).notNull().default(""),
  /** Ảnh bìa cho bài viết không có ảnh riêng */
  defaultCover: varchar("default_cover", { length: 1000 }).notNull().default(""),
  /** Khách chưa đăng nhập xem được tin tức, xếp hạng, thời khóa biểu. Tắt thì mọi trang đều cần đăng nhập. */
  publicEnabled: boolean("public_enabled").notNull().default(true),
  /** Khách xem được cả vi phạm, nội quy, phân công trực tuần (chỉ có tác dụng khi publicEnabled) */
  publicDetails: boolean("public_details").notNull().default(true),
  minGrade: smallint("min_grade").notNull().default(10),
  maxGrade: smallint("max_grade").notNull().default(12),
  /** Tên gọi của nhóm lớp: "Hệ chuyên", "Ban", "Tên lớp"... */
  groupLabel: varchar("group_label", { length: 50 }).notNull().default("Tên lớp"),
  maxLearning: doublePrecision("max_learning").notNull().default(20),
  maxMovement: doublePrecision("max_movement").notNull().default(0.2),
  maxLabor: doublePrecision("max_labor").notNull().default(0.2),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Quản trị hệ thống: tạo, khóa trường. Không thuộc trường nào. */
export const platformAdmins = pgTable("platform_admins", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 200 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Cột trường: tự điền theo trường của phiên làm việc (app.school_id), code không cần truyền vào */
const schoolId = () => integer("school_id").notNull().default(sql`nullif(current_setting('app.school_id', true), '')::int`)
  .references(() => schools.id);

/** Phân hiệu đặt ở nơi khác, thuộc cùng một trường. Nơi nào ghi campusId = null nghĩa là cơ sở chính. */
export const campuses = pgTable("campuses", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  name: varchar("name", { length: 100 }).notNull(),
  address: varchar("address", { length: 300 }).notNull().default(""),
}, (t) => [uniqueIndex("campuses_name_uniq").on(t.schoolId, t.name)]);
const campusId = () => integer("campus_id").references(() => campuses.id);

/** GIFTED_CLASS – hệ chuyên */
export const giftedClasses = pgTable("gifted_classes", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  name: varchar("name", { length: 50 }).notNull(),
}, (t) => [uniqueIndex("gifted_classes_name_uniq").on(t.schoolId, t.name)]);

/** CLASSES – lớp */
export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  identifier: varchar("identifier", { length: 50 }).notNull(),
  grade: smallint("grade").notNull(),
  giftedClassId: integer("gifted_class_id").notNull().references(() => giftedClasses.id),
  campusId: campusId(),
  isActive: boolean("is_active").notNull().default(true),
}, (t) => [
  uniqueIndex("classes_active_uniq").on(t.schoolId, sql`coalesce(${t.campusId}, 0)`, t.grade, t.giftedClassId).where(sql`${t.isActive}`),
]);

/** USERS – tài khoản. isActive=false tương ứng STATUS=1 (khóa) ở hệ thống cũ */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  username: varchar("username", { length: 50 }).notNull(),
  passwordHash: varchar("password_hash", { length: 200 }).notNull(),
  role: smallint("role").notNull(),
  classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
  /** Người phụ trách một phân hiệu: chỉ làm được trong phân hiệu đó */
  campusId: campusId(),
  fullName: varchar("full_name", { length: 100 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull().default(""),
  email: varchar("email", { length: 100 }).notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  uniqueIndex("users_username_uniq").on(t.schoolId, t.username),
  /** Quản trị phân hiệu (7) không bao giờ được thiếu phân hiệu, vì để trống nghĩa là cả trường */
  check("users_campus_admin", sql`${t.role} <> 7 or ${t.campusId} is not null`),
]);

/** TEACHERS */
export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  identifier: varchar("identifier", { length: 50 }).notNull(),
  fullName: varchar("full_name", { length: 100 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull().default(""),
  email: varchar("email", { length: 100 }).notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
}, (t) => [uniqueIndex("teachers_identifier_uniq").on(t.schoolId, t.identifier)]);

/** SCHOOL_YEARS */
export const schoolYears = pgTable("school_years", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  fromYear: smallint("from_year").notNull(),
  toYear: smallint("to_year").notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  history: text("history").notNull().default(""),
  rankedAt: date("ranked_at"),
}, (t) => [uniqueIndex("school_years_from_year_uniq").on(t.schoolId, t.fromYear)]);

/** SCHOOL_SEMESTERS – kỳ xếp hạng gom nhiều tháng */
export const semesters = pgTable("semesters", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  /** Mỗi phân hiệu xếp hạng riêng: tuần, tháng, học kỳ của nơi nào thì chỉ gồm lớp nơi đó */
  campusId: campusId(),
  semester: smallint("semester").notNull(),
  rankedInYear: boolean("ranked_in_year").notNull().default(false),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("semesters_uniq").on(t.yearId, sql`coalesce(${t.campusId}, 0)`, t.semester)]);

/** SCHOOL_MONTHS – tháng xếp hạng gom nhiều tuần */
export const months = pgTable("months", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  campusId: campusId(),
  semesterId: integer("semester_id").references(() => semesters.id, { onDelete: "set null" }),
  month: smallint("month").notNull(),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("months_uniq").on(t.yearId, sql`coalesce(${t.campusId}, 0)`, t.month)]);

/** SCHOOL_WEEKS – tuần xếp hạng gom nhiều ngày chấm */
export const weeks = pgTable("weeks", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  campusId: campusId(),
  monthId: integer("month_id").references(() => months.id, { onDelete: "set null" }),
  week: smallint("week").notNull(),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("weeks_uniq").on(t.yearId, sql`coalesce(${t.campusId}, 0)`, t.week)]);

/** SCHOOL_RANK_WEEKS */
export const rankWeeks = pgTable("rank_weeks", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  weekId: integer("week_id").notNull().references(() => weeks.id, { onDelete: "cascade" }),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  emulationGrade: doublePrecision("emulation_grade").notNull(),
  learningGrade: doublePrecision("learning_grade").notNull(),
  movementGrade: doublePrecision("movement_grade").notNull(),
  laborGrade: doublePrecision("labor_grade").notNull(),
  totalGrade: doublePrecision("total_grade").notNull(),
  rank: integer("rank").notNull(),
}, (t) => [uniqueIndex("rank_weeks_uniq").on(t.weekId, t.classId)]);

/** SCHOOL_RANK_MONTHS / SEMESTERS / YEARS: tổng điểm + tổng hạng của cấp con */
const aggRankCols = {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  totalRank: integer("total_rank").notNull(),
  totalGrade: doublePrecision("total_grade").notNull(),
  rank: integer("rank").notNull(),
};
export const rankMonths = pgTable("rank_months", {
  ...aggRankCols,
  monthId: integer("month_id").notNull().references(() => months.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("rank_months_uniq").on(t.monthId, t.classId)]);
export const rankSemesters = pgTable("rank_semesters", {
  ...aggRankCols,
  semesterId: integer("semester_id").notNull().references(() => semesters.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("rank_semesters_uniq").on(t.semesterId, t.classId)]);
export const rankYears = pgTable("rank_years", {
  ...aggRankCols,
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("rank_years_uniq").on(t.yearId, t.classId)]);

/** VIOLATION_TYPE – nhóm nội quy kèm điểm tối đa */
export const violationTypes = pgTable("violation_types", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  name: varchar("name", { length: 255 }).notNull(),
  totalGrade: doublePrecision("total_grade").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** VIOLATIONS – lỗi cụ thể */
export const violations = pgTable("violations", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  typeId: integer("type_id").notNull().references(() => violationTypes.id),
  description: varchar("description", { length: 1000 }).notNull(),
  subtractGrade: doublePrecision("subtract_grade").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** VIOLATION_CLASSES – ghi lỗi của lớp trong một ngày */
export const violationRecords = pgTable("violation_records", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  violationId: integer("violation_id").notNull().references(() => violations.id),
  quantity: integer("quantity").notNull().default(1),
  date: date("date").notNull(),
  note: varchar("note", { length: 1000 }).notNull().default(""),
  createdBy: varchar("created_by", { length: 50 }).notNull(),
  history: text("history").notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  weekId: integer("week_id").references(() => weeks.id, { onDelete: "set null" }),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("violation_records_date_class").on(t.schoolId, t.date, t.classId)]);

/** VIOLATION_CLASS_REQUESTS – lớp trưởng xin sửa. status: 0 chờ, 1 từ chối, 2 chấp nhận */
export const changeRequests = pgTable("change_requests", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  recordId: integer("record_id").notNull().references(() => violationRecords.id, { onDelete: "cascade" }),
  createdBy: varchar("created_by", { length: 50 }).notNull(),
  quantityNew: integer("quantity_new").notNull(),
  quantityOld: integer("quantity_old").notNull(),
  dateChange: date("date_change").notNull().defaultNow(),
  reason: varchar("reason", { length: 1000 }).notNull(),
  status: smallint("status").notNull().default(0),
  handledBy: varchar("handled_by", { length: 50 }),
});

/** VIOLATION_ENTERING_TIME – khung giờ được nhập vi phạm theo chức vụ */
export const enteringTimes = pgTable("entering_times", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  role: smallint("role").notNull(),
  day: smallint("day").notNull(), // 1 = Thứ 2 ... 7 = Chủ nhật
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
});

/** CLASS_RED_STARS – phân công Sao đỏ chấm lớp, áp dụng từ ngày */
export const redStarAssignments = pgTable("red_star_assignments", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  redStarId: integer("red_star_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  fromDate: date("from_date").notNull(),
}, (t) => [uniqueIndex("red_star_assign_uniq").on(t.fromDate, t.redStarId)]);

/** TIMETABLES */
export const timetables = pgTable("timetables", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
  /** Luôn bằng phân hiệu của lớp; mỗi phân hiệu có các đợt áp dụng riêng */
  campusId: campusId(),
  subject: varchar("subject", { length: 50 }).notNull().default(""),
  slot: smallint("slot").notNull(),
  day: smallint("day").notNull(),
  applyFromDate: date("apply_from_date").notNull(),
  isAfternoon: boolean("is_afternoon").notNull().default(false),
  isOddWeek: boolean("is_odd_week"),
  isAdditional: smallint("is_additional").notNull().default(0),
}, (t) => [index("timetables_apply").on(t.schoolId, t.campusId, t.applyFromDate)]);

/** NEWSLETTERS – bài viết. status: 0 đã đăng, 1 ẩn/từ chối, 2 chờ duyệt */
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  schoolId: schoolId(),
  authorId: integer("author_id").notNull().references(() => users.id),
  title: varchar("title", { length: 1000 }).notNull(),
  summary: varchar("summary", { length: 500 }).notNull().default(""),
  coverImage: varchar("cover_image", { length: 1000 }).notNull().default(""),
  content: text("content").notNull(),
  isPinned: boolean("is_pinned").notNull().default(false),
  status: smallint("status").notNull().default(2),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type School = typeof schools.$inferSelect;
export type Campus = typeof campuses.$inferSelect;
export type User = typeof users.$inferSelect;
export type SchoolClass = typeof classes.$inferSelect;
