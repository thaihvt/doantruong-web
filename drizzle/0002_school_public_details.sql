ALTER TABLE "schools" ALTER COLUMN "public_enabled" SET DEFAULT true;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "public_details" boolean DEFAULT true NOT NULL;--> statement-breakpoint
-- Trường đang có giữ nguyên như trước khi nâng cấp: khách xem được trang chủ mà không cần đăng nhập
UPDATE "schools" SET "public_enabled" = true WHERE "slug" = 'hvt';
