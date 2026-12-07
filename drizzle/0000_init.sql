CREATE TABLE "change_requests" (
	"id" serial PRIMARY KEY NOT NULL,
	"record_id" integer NOT NULL,
	"created_by" varchar(50) NOT NULL,
	"quantity_new" integer NOT NULL,
	"quantity_old" integer NOT NULL,
	"date_change" date DEFAULT now() NOT NULL,
	"reason" varchar(1000) NOT NULL,
	"status" smallint DEFAULT 0 NOT NULL,
	"handled_by" varchar(50)
);
--> statement-breakpoint
CREATE TABLE "classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"identifier" varchar(50) NOT NULL,
	"grade" smallint NOT NULL,
	"gifted_class_id" integer NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entering_times" (
	"id" serial PRIMARY KEY NOT NULL,
	"role" smallint NOT NULL,
	"day" smallint NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gifted_classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(50) NOT NULL,
	CONSTRAINT "gifted_classes_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "months" (
	"id" serial PRIMARY KEY NOT NULL,
	"year_id" integer NOT NULL,
	"semester_id" integer,
	"month" smallint NOT NULL,
	"history" text DEFAULT '' NOT NULL,
	"created_at" date DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" serial PRIMARY KEY NOT NULL,
	"author_id" integer NOT NULL,
	"title" varchar(1000) NOT NULL,
	"summary" varchar(500) DEFAULT '' NOT NULL,
	"cover_image" varchar(1000) DEFAULT '' NOT NULL,
	"content" text NOT NULL,
	"is_pinned" boolean DEFAULT false NOT NULL,
	"status" smallint DEFAULT 2 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rank_months" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"total_rank" integer NOT NULL,
	"total_grade" double precision NOT NULL,
	"rank" integer NOT NULL,
	"month_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rank_semesters" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"total_rank" integer NOT NULL,
	"total_grade" double precision NOT NULL,
	"rank" integer NOT NULL,
	"semester_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rank_weeks" (
	"id" serial PRIMARY KEY NOT NULL,
	"week_id" integer NOT NULL,
	"class_id" integer NOT NULL,
	"emulation_grade" double precision NOT NULL,
	"learning_grade" double precision NOT NULL,
	"movement_grade" double precision NOT NULL,
	"labor_grade" double precision NOT NULL,
	"total_grade" double precision NOT NULL,
	"rank" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rank_years" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"total_rank" integer NOT NULL,
	"total_grade" double precision NOT NULL,
	"rank" integer NOT NULL,
	"year_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "red_star_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"red_star_id" integer NOT NULL,
	"class_id" integer NOT NULL,
	"from_date" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "school_years" (
	"id" serial PRIMARY KEY NOT NULL,
	"from_year" smallint NOT NULL,
	"to_year" smallint NOT NULL,
	"from_date" date NOT NULL,
	"to_date" date NOT NULL,
	"history" text DEFAULT '' NOT NULL,
	"ranked_at" date,
	CONSTRAINT "school_years_from_year_unique" UNIQUE("from_year")
);
--> statement-breakpoint
CREATE TABLE "semesters" (
	"id" serial PRIMARY KEY NOT NULL,
	"year_id" integer NOT NULL,
	"semester" smallint NOT NULL,
	"ranked_in_year" boolean DEFAULT false NOT NULL,
	"history" text DEFAULT '' NOT NULL,
	"created_at" date DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teachers" (
	"id" serial PRIMARY KEY NOT NULL,
	"identifier" varchar(50) NOT NULL,
	"full_name" varchar(100) DEFAULT '' NOT NULL,
	"phone" varchar(20) DEFAULT '' NOT NULL,
	"email" varchar(100) DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "teachers_identifier_unique" UNIQUE("identifier")
);
--> statement-breakpoint
CREATE TABLE "timetables" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"teacher_id" integer,
	"subject" varchar(50) DEFAULT '' NOT NULL,
	"slot" smallint NOT NULL,
	"day" smallint NOT NULL,
	"apply_from_date" date NOT NULL,
	"is_afternoon" boolean DEFAULT false NOT NULL,
	"is_odd_week" boolean,
	"is_additional" smallint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"username" varchar(50) NOT NULL,
	"password_hash" varchar(200) NOT NULL,
	"role" smallint NOT NULL,
	"class_id" integer,
	"full_name" varchar(100) DEFAULT '' NOT NULL,
	"phone" varchar(20) DEFAULT '' NOT NULL,
	"email" varchar(100) DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "violation_records" (
	"id" serial PRIMARY KEY NOT NULL,
	"class_id" integer NOT NULL,
	"violation_id" integer NOT NULL,
	"quantity" integer DEFAULT 1 NOT NULL,
	"date" date NOT NULL,
	"note" varchar(1000) DEFAULT '' NOT NULL,
	"created_by" varchar(50) NOT NULL,
	"history" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"week_id" integer,
	"year_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "violation_types" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"total_grade" double precision NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "violations" (
	"id" serial PRIMARY KEY NOT NULL,
	"type_id" integer NOT NULL,
	"description" varchar(1000) NOT NULL,
	"subtract_grade" double precision NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weeks" (
	"id" serial PRIMARY KEY NOT NULL,
	"year_id" integer NOT NULL,
	"month_id" integer,
	"week" smallint NOT NULL,
	"history" text DEFAULT '' NOT NULL,
	"created_at" date DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_record_id_violation_records_id_fk" FOREIGN KEY ("record_id") REFERENCES "public"."violation_records"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_gifted_class_id_gifted_classes_id_fk" FOREIGN KEY ("gifted_class_id") REFERENCES "public"."gifted_classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "months" ADD CONSTRAINT "months_year_id_school_years_id_fk" FOREIGN KEY ("year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "months" ADD CONSTRAINT "months_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_months" ADD CONSTRAINT "rank_months_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_months" ADD CONSTRAINT "rank_months_month_id_months_id_fk" FOREIGN KEY ("month_id") REFERENCES "public"."months"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_semesters" ADD CONSTRAINT "rank_semesters_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_semesters" ADD CONSTRAINT "rank_semesters_semester_id_semesters_id_fk" FOREIGN KEY ("semester_id") REFERENCES "public"."semesters"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_weeks" ADD CONSTRAINT "rank_weeks_week_id_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."weeks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_weeks" ADD CONSTRAINT "rank_weeks_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_years" ADD CONSTRAINT "rank_years_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rank_years" ADD CONSTRAINT "rank_years_year_id_school_years_id_fk" FOREIGN KEY ("year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "red_star_assignments" ADD CONSTRAINT "red_star_assignments_red_star_id_users_id_fk" FOREIGN KEY ("red_star_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "red_star_assignments" ADD CONSTRAINT "red_star_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_year_id_school_years_id_fk" FOREIGN KEY ("year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_teacher_id_teachers_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teachers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_records" ADD CONSTRAINT "violation_records_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_records" ADD CONSTRAINT "violation_records_violation_id_violations_id_fk" FOREIGN KEY ("violation_id") REFERENCES "public"."violations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_records" ADD CONSTRAINT "violation_records_week_id_weeks_id_fk" FOREIGN KEY ("week_id") REFERENCES "public"."weeks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violation_records" ADD CONSTRAINT "violation_records_year_id_school_years_id_fk" FOREIGN KEY ("year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "violations" ADD CONSTRAINT "violations_type_id_violation_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."violation_types"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_year_id_school_years_id_fk" FOREIGN KEY ("year_id") REFERENCES "public"."school_years"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_month_id_months_id_fk" FOREIGN KEY ("month_id") REFERENCES "public"."months"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "classes_active_uniq" ON "classes" USING btree ("grade","gifted_class_id") WHERE "classes"."is_active";--> statement-breakpoint
CREATE UNIQUE INDEX "months_uniq" ON "months" USING btree ("year_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "rank_months_uniq" ON "rank_months" USING btree ("month_id","class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rank_semesters_uniq" ON "rank_semesters" USING btree ("semester_id","class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rank_weeks_uniq" ON "rank_weeks" USING btree ("week_id","class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "rank_years_uniq" ON "rank_years" USING btree ("year_id","class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "red_star_assign_uniq" ON "red_star_assignments" USING btree ("from_date","red_star_id");--> statement-breakpoint
CREATE UNIQUE INDEX "semesters_uniq" ON "semesters" USING btree ("year_id","semester");--> statement-breakpoint
CREATE INDEX "timetables_apply" ON "timetables" USING btree ("apply_from_date");--> statement-breakpoint
CREATE INDEX "violation_records_date_class" ON "violation_records" USING btree ("date","class_id");--> statement-breakpoint
CREATE UNIQUE INDEX "weeks_uniq" ON "weeks" USING btree ("year_id","week");