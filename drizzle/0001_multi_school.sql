CREATE TABLE "platform_admins" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(50) NOT NULL,
	"password_hash" varchar(200) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_admins_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "schools" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" varchar(40) NOT NULL,
	"name" varchar(200) NOT NULL,
	"short_name" varchar(100) NOT NULL,
	"address" varchar(300) DEFAULT '' NOT NULL,
	"phone" varchar(20) DEFAULT '' NOT NULL,
	"email" varchar(100) DEFAULT '' NOT NULL,
	"facebook" varchar(300) DEFAULT '' NOT NULL,
	"logo" varchar(1000) DEFAULT '' NOT NULL,
	"hero_image" varchar(1000) DEFAULT '' NOT NULL,
	"photo" varchar(1000) DEFAULT '' NOT NULL,
	"default_cover" varchar(1000) DEFAULT '' NOT NULL,
	"public_enabled" boolean DEFAULT false NOT NULL,
	"min_grade" smallint DEFAULT 10 NOT NULL,
	"max_grade" smallint DEFAULT 12 NOT NULL,
	"group_label" varchar(50) DEFAULT 'Tên lớp' NOT NULL,
	"max_learning" double precision DEFAULT 20 NOT NULL,
	"max_movement" double precision DEFAULT 0.2 NOT NULL,
	"max_labor" double precision DEFAULT 0.2 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "schools_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
-- Toàn bộ dữ liệu đang có trở thành dữ liệu của trường số 1
INSERT INTO "schools" ("slug", "name", "short_name", "address", "logo", "hero_image", "photo", "default_cover", "group_label")
VALUES ('hvt', 'Đoàn trường THPT Chuyên Hoàng Văn Thụ', 'Đoàn trường HVT', 'P. Thịnh Lang, TP. Hòa Bình, tỉnh Hòa Bình',
	'/img/logo.png', '/img/hero.jpg', '/img/school.jpg', '/img/cover-default.jpg', 'Hệ chuyên');--> statement-breakpoint
SELECT set_config('app.school_id', (SELECT id::text FROM "schools" WHERE slug = 'hvt'), true);--> statement-breakpoint
ALTER TABLE "gifted_classes" DROP CONSTRAINT "gifted_classes_name_unique";--> statement-breakpoint
ALTER TABLE "school_years" DROP CONSTRAINT "school_years_from_year_unique";--> statement-breakpoint
ALTER TABLE "teachers" DROP CONSTRAINT "teachers_identifier_unique";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_username_unique";--> statement-breakpoint
DROP INDEX "classes_active_uniq";--> statement-breakpoint
DROP INDEX "timetables_apply";--> statement-breakpoint
DROP INDEX "violation_records_date_class";--> statement-breakpoint
ALTER TABLE "change_requests" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "entering_times" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "gifted_classes" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "months" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "rank_months" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "rank_semesters" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "rank_weeks" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "rank_years" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "red_star_assignments" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "school_years" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "semesters" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "teachers" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "timetables" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "violation_records" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "violation_types" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "violations" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "weeks" ADD COLUMN "school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entering_times" ADD CONSTRAINT "entering_times_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gifted_classes" ADD CONSTRAINT "gifted_classes_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "months" ADD CONSTRAINT "months_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_months" ADD CONSTRAINT "rank_months_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_semesters" ADD CONSTRAINT "rank_semesters_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_weeks" ADD CONSTRAINT "rank_weeks_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_years" ADD CONSTRAINT "rank_years_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "red_star_assignments" ADD CONSTRAINT "red_star_assignments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "school_years" ADD CONSTRAINT "school_years_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teachers" ADD CONSTRAINT "teachers_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_records" ADD CONSTRAINT "violation_records_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_types" ADD CONSTRAINT "violation_types_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violations" ADD CONSTRAINT "violations_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gifted_classes_name_uniq" ON "gifted_classes" USING btree ("school_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "school_years_from_year_uniq" ON "school_years" USING btree ("school_id","from_year");--> statement-breakpoint
CREATE UNIQUE INDEX "teachers_identifier_uniq" ON "teachers" USING btree ("school_id","identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_uniq" ON "users" USING btree ("school_id","username");--> statement-breakpoint
CREATE UNIQUE INDEX "classes_active_uniq" ON "classes" USING btree ("school_id","grade","gifted_class_id") WHERE "classes"."is_active";--> statement-breakpoint
CREATE INDEX "timetables_apply" ON "timetables" USING btree ("school_id","apply_from_date");--> statement-breakpoint
CREATE INDEX "violation_records_date_class" ON "violation_records" USING btree ("school_id","date","class_id");--> statement-breakpoint
-- Phần dưới viết tay (drizzle-kit không sinh ra).
-- 1. Khóa ngoại kèm school_id: không dòng nào trỏ được sang dữ liệu của trường khác
--    (khóa ngoại thường không bị Row-Level Security kiểm tra). Kiểm tra lúc COMMIT để không vướng ON DELETE của khóa cũ.
DO $$
DECLARE r record;
BEGIN
	FOR r IN
		SELECT DISTINCT p.relname AS parent FROM pg_constraint k JOIN pg_class p ON p.oid = k.confrelid
		WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace AND p.relname <> 'schools'
	LOOP
		EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I UNIQUE (school_id, id)', r.parent, r.parent || '_school_id_id_uniq');
	END LOOP;
	FOR r IN
		SELECT c.relname AS child, p.relname AS parent, a.attname AS col FROM pg_constraint k
		JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class p ON p.oid = k.confrelid
		JOIN pg_attribute a ON a.attrelid = k.conrelid AND a.attnum = k.conkey[1]
		WHERE k.contype = 'f' AND k.connamespace = 'public'::regnamespace AND p.relname <> 'schools'
	LOOP
		EXECUTE format('ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (school_id, %I) REFERENCES %I (school_id, id) DEFERRABLE INITIALLY DEFERRED',
			r.child, r.child || '_' || r.col || '_same_school_fk', r.col, r.parent);
	END LOOP;
END $$;--> statement-breakpoint
-- 2. Row-Level Security: mỗi phiên chỉ thấy và ghi được dữ liệu của trường trong app.school_id; chưa đặt thì không thấy gì.
--    FORCE để áp dụng cả với chủ sở hữu bảng (chính là tài khoản mà web dùng).
DO $$
DECLARE t text;
BEGIN
	FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'school_id' LOOP
		EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
		EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
		EXECUTE format('CREATE POLICY same_school ON %I USING (school_id = nullif(current_setting(''app.school_id'', true), '''')::int)', t);
	END LOOP;
END $$;
