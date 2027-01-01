CREATE TABLE "campuses" (
	"id" serial PRIMARY KEY NOT NULL,
	"school_id" integer DEFAULT nullif(current_setting('app.school_id', true), '')::int NOT NULL,
	"name" varchar(100) NOT NULL,
	"address" varchar(300) DEFAULT '' NOT NULL
);
--> statement-breakpoint
DROP INDEX "classes_active_uniq";--> statement-breakpoint
DROP INDEX "timetables_apply";--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "timetables" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "campuses" ADD CONSTRAINT "campuses_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "campuses_name_uniq" ON "campuses" USING btree ("school_id","name");--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "classes_active_uniq" ON "classes" USING btree ("school_id",coalesce("campus_id", 0),"grade","gifted_class_id") WHERE "classes"."is_active";--> statement-breakpoint
CREATE INDEX "timetables_apply" ON "timetables" USING btree ("school_id","campus_id","apply_from_date");--> statement-breakpoint
-- Phần dưới viết tay, như cuối 0001: không trỏ được sang phân hiệu của trường khác, và mỗi trường chỉ thấy phân hiệu của mình
ALTER TABLE "campuses" ADD CONSTRAINT "campuses_school_id_id_uniq" UNIQUE ("school_id", "id");--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "timetables" ADD CONSTRAINT "timetables_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "campuses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "campuses" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY same_school ON "campuses" USING (school_id = nullif(current_setting('app.school_id', true), '')::int);
