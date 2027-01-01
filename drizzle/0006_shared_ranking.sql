-- Xếp hạng thi đua tính chung cả trường. Bản xem trước 0005 từng xếp hạng riêng từng phân hiệu: bỏ các kỳ riêng đó (điểm chấm vẫn giữ).
-- Kiểm tra khóa ngoại ngay, nếu không PostgreSQL không cho sửa bảng vừa xóa dòng.
SET CONSTRAINTS ALL IMMEDIATE;--> statement-breakpoint
ALTER TABLE "weeks" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DELETE FROM "weeks" WHERE "campus_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "weeks" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "months" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DELETE FROM "months" WHERE "campus_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "months" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "semesters" NO FORCE ROW LEVEL SECURITY;--> statement-breakpoint
DELETE FROM "semesters" WHERE "campus_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "semesters" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "months" DROP CONSTRAINT "months_campus_id_campuses_id_fk";
--> statement-breakpoint
ALTER TABLE "semesters" DROP CONSTRAINT "semesters_campus_id_campuses_id_fk";
--> statement-breakpoint
ALTER TABLE "weeks" DROP CONSTRAINT "weeks_campus_id_campuses_id_fk";
--> statement-breakpoint
DROP INDEX "months_uniq";--> statement-breakpoint
DROP INDEX "semesters_uniq";--> statement-breakpoint
DROP INDEX "weeks_uniq";--> statement-breakpoint
CREATE UNIQUE INDEX "months_uniq" ON "months" USING btree ("year_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "semesters_uniq" ON "semesters" USING btree ("year_id","semester");--> statement-breakpoint
CREATE UNIQUE INDEX "weeks_uniq" ON "weeks" USING btree ("year_id","week");--> statement-breakpoint
ALTER TABLE "months" DROP COLUMN "campus_id";--> statement-breakpoint
ALTER TABLE "semesters" DROP COLUMN "campus_id";--> statement-breakpoint
ALTER TABLE "weeks" DROP COLUMN "campus_id";