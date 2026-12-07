/**
 * Lược đồ CSDL PostgreSQL. Bám sát CSDL cũ HVTSchool (SQL Server) để chuyển dữ liệu dễ dàng.
 * Tên bảng cũ ghi ở chú thích từng bảng.
 */
import {
  boolean, date, doublePrecision, index, integer, pgTable, serial, smallint, text, time, timestamp, uniqueIndex, varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

/** GIFTED_CLASS – hệ chuyên */
export const giftedClasses = pgTable("gifted_classes", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 50 }).notNull().unique(),
});

/** CLASSES – lớp */
export const classes = pgTable("classes", {
  id: serial("id").primaryKey(),
  identifier: varchar("identifier", { length: 50 }).notNull(),
  grade: smallint("grade").notNull(),
  giftedClassId: integer("gifted_class_id").notNull().references(() => giftedClasses.id),
  isActive: boolean("is_active").notNull().default(true),
}, (t) => [
  uniqueIndex("classes_active_uniq").on(t.grade, t.giftedClassId).where(sql`${t.isActive}`),
]);

/** USERS – tài khoản. isActive=false tương ứng STATUS=1 (khóa) ở hệ thống cũ */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: varchar("username", { length: 50 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 200 }).notNull(),
  role: smallint("role").notNull(),
  classId: integer("class_id").references(() => classes.id, { onDelete: "set null" }),
  fullName: varchar("full_name", { length: 100 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull().default(""),
  email: varchar("email", { length: 100 }).notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** TEACHERS */
export const teachers = pgTable("teachers", {
  id: serial("id").primaryKey(),
  identifier: varchar("identifier", { length: 50 }).notNull().unique(),
  fullName: varchar("full_name", { length: 100 }).notNull().default(""),
  phone: varchar("phone", { length: 20 }).notNull().default(""),
  email: varchar("email", { length: 100 }).notNull().default(""),
  isActive: boolean("is_active").notNull().default(true),
});

/** SCHOOL_YEARS */
export const schoolYears = pgTable("school_years", {
  id: serial("id").primaryKey(),
  fromYear: smallint("from_year").notNull().unique(),
  toYear: smallint("to_year").notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  history: text("history").notNull().default(""),
  rankedAt: date("ranked_at"),
});

/** SCHOOL_SEMESTERS – kỳ xếp hạng gom nhiều tháng */
export const semesters = pgTable("semesters", {
  id: serial("id").primaryKey(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  semester: smallint("semester").notNull(),
  rankedInYear: boolean("ranked_in_year").notNull().default(false),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("semesters_uniq").on(t.yearId, t.semester)]);

/** SCHOOL_MONTHS – tháng xếp hạng gom nhiều tuần */
export const months = pgTable("months", {
  id: serial("id").primaryKey(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  semesterId: integer("semester_id").references(() => semesters.id, { onDelete: "set null" }),
  month: smallint("month").notNull(),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("months_uniq").on(t.yearId, t.month)]);

/** SCHOOL_WEEKS – tuần xếp hạng gom nhiều ngày chấm */
export const weeks = pgTable("weeks", {
  id: serial("id").primaryKey(),
  yearId: integer("year_id").notNull().references(() => schoolYears.id, { onDelete: "cascade" }),
  monthId: integer("month_id").references(() => months.id, { onDelete: "set null" }),
  week: smallint("week").notNull(),
  history: text("history").notNull().default(""),
  createdAt: date("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("weeks_uniq").on(t.yearId, t.week)]);

/** SCHOOL_RANK_WEEKS */
export const rankWeeks = pgTable("rank_weeks", {
  id: serial("id").primaryKey(),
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
  name: varchar("name", { length: 255 }).notNull(),
  totalGrade: doublePrecision("total_grade").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** VIOLATIONS – lỗi cụ thể */
export const violations = pgTable("violations", {
  id: serial("id").primaryKey(),
  typeId: integer("type_id").notNull().references(() => violationTypes.id),
  description: varchar("description", { length: 1000 }).notNull(),
  subtractGrade: doublePrecision("subtract_grade").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

/** VIOLATION_CLASSES – ghi lỗi của lớp trong một ngày */
export const violationRecords = pgTable("violation_records", {
  id: serial("id").primaryKey(),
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
}, (t) => [index("violation_records_date_class").on(t.date, t.classId)]);

/** VIOLATION_CLASS_REQUESTS – lớp trưởng xin sửa. status: 0 chờ, 1 từ chối, 2 chấp nhận */
export const changeRequests = pgTable("change_requests", {
  id: serial("id").primaryKey(),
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
  role: smallint("role").notNull(),
  day: smallint("day").notNull(), // 1 = Thứ 2 ... 7 = Chủ nhật
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
});

/** CLASS_RED_STARS – phân công Sao đỏ chấm lớp, áp dụng từ ngày */
export const redStarAssignments = pgTable("red_star_assignments", {
  id: serial("id").primaryKey(),
  redStarId: integer("red_star_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  fromDate: date("from_date").notNull(),
}, (t) => [uniqueIndex("red_star_assign_uniq").on(t.fromDate, t.redStarId)]);

/** TIMETABLES */
export const timetables = pgTable("timetables", {
  id: serial("id").primaryKey(),
  classId: integer("class_id").notNull().references(() => classes.id, { onDelete: "cascade" }),
  teacherId: integer("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
  subject: varchar("subject", { length: 50 }).notNull().default(""),
  slot: smallint("slot").notNull(),
  day: smallint("day").notNull(),
  applyFromDate: date("apply_from_date").notNull(),
  isAfternoon: boolean("is_afternoon").notNull().default(false),
  isOddWeek: boolean("is_odd_week"),
  isAdditional: smallint("is_additional").notNull().default(0),
}, (t) => [index("timetables_apply").on(t.applyFromDate)]);

/** NEWSLETTERS – bài viết. status: 0 đã đăng, 1 ẩn/từ chối, 2 chờ duyệt */
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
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

export type User = typeof users.$inferSelect;
export type SchoolClass = typeof classes.$inferSelect;
