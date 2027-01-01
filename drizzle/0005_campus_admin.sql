DROP INDEX "months_uniq";--> statement-breakpoint
DROP INDEX "semesters_uniq";--> statement-breakpoint
DROP INDEX "weeks_uniq";--> statement-breakpoint
ALTER TABLE "months" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "semesters" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "weeks" ADD COLUMN "campus_id" integer;--> statement-breakpoint
ALTER TABLE "months" ADD CONSTRAINT "months_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_campus_id_campuses_id_fk" FOREIGN KEY ("campus_id") REFERENCES "public"."campuses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "months_uniq" ON "months" USING btree ("year_id",coalesce("campus_id", 0),"month");--> statement-breakpoint
CREATE UNIQUE INDEX "semesters_uniq" ON "semesters" USING btree ("year_id",coalesce("campus_id", 0),"semester");--> statement-breakpoint
CREATE UNIQUE INDEX "weeks_uniq" ON "weeks" USING btree ("year_id",coalesce("campus_id", 0),"week");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_campus_admin" CHECK ("users"."role" <> 7 or "users"."campus_id" is not null);--> statement-breakpoint
-- Viết tay, như cuối 0004: không trỏ được sang phân hiệu của trường khác
ALTER TABLE "weeks" ADD CONSTRAINT "weeks_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "months" ADD CONSTRAINT "months_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;--> statement-breakpoint
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_campus_id_same_school_fk" FOREIGN KEY ("school_id", "campus_id") REFERENCES "campuses" ("school_id", "id") DEFERRABLE INITIALLY DEFERRED;
