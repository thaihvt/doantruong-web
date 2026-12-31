-- Logo và địa chỉ mới của trường Hoàng Văn Thụ. Chỉ thay nếu trường chưa tự sửa trong Quản lý → Thông tin trường.
UPDATE "schools" SET "logo" = '/img/logo-truong.png' WHERE "slug" = 'hvt' AND "logo" = '/img/logo.png';--> statement-breakpoint
UPDATE "schools" SET "address" = 'Phường Hòa Bình, Tỉnh Phú Thọ' WHERE "slug" = 'hvt' AND "address" = 'P. Thịnh Lang, TP. Hòa Bình, tỉnh Hòa Bình';
