# Nền tảng website Đoàn trường (nhiều trường)

Bản viết lại của hệ thống cũ (Spring Boot + SQL Server) bằng **Next.js 16 (React, TypeScript) + Tailwind CSS + PostgreSQL**.
Chạy được trên Ubuntu với nginx + systemd, hoặc bằng Docker.

## Chức năng

| Khu vực | Đường dẫn | Ai dùng |
|---|---|---|
| Trang chủ, tin tức | `/`, `/bai-viet` | Mọi người |
| Thời khoá biểu theo lớp / giáo viên | `/thoi-khoa-bieu`, `/thoi-khoa-bieu/giao-vien` | Mọi người |
| Xếp hạng thi đua tuần / tháng / học kỳ / năm (xuất Excel) | `/xep-hang` | Mọi người |
| Nội quy, danh sách vi phạm (xuất Excel), phân công Sao đỏ | `/noi-quy`, `/vi-pham`, `/phan-cong` | Mọi người |
| Chấm điểm nề nếp | `/cham-diem` | Sao đỏ, Nhóm tổng hợp, Admin |
| Yêu cầu sửa vi phạm (gửi / duyệt) | `/yeu-cau` | Lớp trưởng gửi, Nhóm tổng hợp & Admin duyệt |
| Tài khoản cá nhân, đổi mật khẩu | `/tai-khoan` | Người đã đăng nhập |
| Quản lý tài khoản, giáo viên, lớp, năm học, nội quy, thời gian chấm | `/quan-ly/...` | Admin |
| Nhập danh sách giáo viên từ Excel (có file mẫu) | `/quan-ly/giao-vien` | Admin |
| Nhập TKB từ Excel (có file mẫu) | `/quan-ly/thoi-khoa-bieu` | Admin, Quản lý TKB |
| Tổng hợp điểm, chốt xếp hạng | `/quan-ly/xep-hang` | Admin, Nhóm tổng hợp |
| Tự động phân công Sao đỏ | `/quan-ly/phan-cong` | Admin, Nhóm tổng hợp |
| Soạn / duyệt / ghim bài viết (có ảnh) | `/quan-ly/bai-viet` | Admin, Chủ nhiệm CLB (cần duyệt) |

Quy tắc giữ nguyên như hệ thống cũ: điểm tuần = tổng điểm tối đa các loại nề nếp − Σ(số lần × điểm trừ) + học tập (tối đa 20) + phong trào (0,2) + lao động (0,2); tháng / học kỳ / năm là tổng điểm các kỳ con. Sao đỏ không chấm khối mình, không lặp phân công cũ, không chấm chéo. Mật khẩu cũ (BCrypt) vẫn dùng được sau khi chuyển dữ liệu.

## Nhiều trường trên một website

- **Mỗi trường một tên miền con:** `le-loi.tenmien.vn` là trang riêng của trường, có trang chủ, tài khoản và dữ liệu riêng. Tên miền gốc `tenmien.vn` là danh sách các trường. Đặt tên miền gốc ở `ROOT_DOMAIN` trong `.env`.
- **Chưa có tên miền:** để trống `ROOT_DOMAIN`. Nền tảng chỉ có một trường thì mọi địa chỉ đều mở thẳng trường đó; nhiều trường thì vào bằng `/truong/<tên miền con>`.
- **Khách chưa đăng nhập:** mặc định xem được như trước đây. Quản trị viên trường tắt được ở **Quản lý → Thông tin trường**: tắt riêng vi phạm, nội quy, phân công, hoặc bắt buộc đăng nhập mọi trang.
- **Trường mới** có đủ chức năng nhưng chưa có dữ liệu nào ngoài một tài khoản quản trị; quản trị viên của trường nhập từ đầu.
- **Quản trị hệ thống:** `/he-thong` để thêm trường, đặt thông tin cơ bản (tên, liên hệ, logo, ảnh, khối lớp, thang điểm), khóa trường và cấp lại mật khẩu quản trị. Tạo tài khoản: `node scripts/create-admin.mjs --he-thong <tên> <mật khẩu>`.
- **Tách dữ liệu:** mọi bảng có cột `school_id`. Trường được xác định theo tên miền con, phiên đăng nhập chỉ có giá trị ở đúng trường của nó. Mỗi truy vấn chạy trong giao dịch đã đặt `app.school_id` (`src/db/pool.ts`), và PostgreSQL chặn các dòng của trường khác bằng Row-Level Security. Trong code cứ dùng `db` như bình thường; `forSchool(id)` và `platformDb` chỉ dành cho đăng nhập và quản trị hệ thống.
- **Thêm bảng mới:** phải có `schoolId: schoolId()` và phần bật RLS như cuối `drizzle/0001_multi_school.sql`; `scripts/migrate.mjs` báo lỗi nếu quên.
- **Dữ liệu mẫu:** `node scripts/seed-multi-demo.mjs` tạo hai trường giả để thử.

### Nâng cấp từ bản một trường

`scripts/migrate.mjs` chuyển toàn bộ dữ liệu đang có thành trường đầu tiên (mã `hvt`) và lấy tên, liên hệ, thang điểm từ `.env` cũ. **Sao lưu trước khi chạy**: bản web cũ không chạy được với cấu trúc bảng mới. Sau khi nâng cấp mọi người phải đăng nhập lại; trang chủ và các trang khác vẫn mở như cũ.

**Quay lại web cũ** mà không mất dữ liệu nhập sau khi nâng cấp (chỉ khi mới có một trường): `node scripts/old-web-mode.mjs on`, rồi chạy mã nguồn cũ. Trước khi dùng lại bản mới: `node scripts/old-web-mode.mjs off`.

### Trường có phân hiệu

Trường có cơ sở ở nơi khác thì quản trị viên của trường vào *Quản lý › Thông tin trường › Phân hiệu* để thêm. Trường chỉ có một cơ sở thì bỏ qua, các trang khác không đổi.

- Lớp chọn cơ sở khi thêm hoặc sửa. Hai cơ sở được phép có lớp trùng tên (10 A1 và 10 A1 (Phân hiệu …)). Đổi cơ sở của lớp thì thời khóa biểu của lớp đi theo.
- Mỗi cơ sở có file mẫu, ngày áp dụng và các phiên bản thời khóa biểu riêng. Trang xem theo giáo viên gộp tiết ở mọi cơ sở.
- **Quản trị phân hiệu:** quản trị viên của trường tạo ở *Quản lý › Tài khoản*, chọn chức vụ này và nơi phụ trách. Người đó quản lý lớp, tài khoản, thời khóa biểu, phân công sao đỏ, chấm điểm, duyệt yêu cầu của riêng nơi mình.
- Dùng chung cả trường, chỉ quản trị viên của trường sửa: nội quy, năm học, thời gian chấm, thông tin trường, danh sách phân hiệu và tài khoản quản trị. Danh sách giáo viên cũng dùng chung nhưng quản trị phân hiệu sửa được. Bài viết của quản trị phân hiệu chờ quản trị viên của trường duyệt.
- Phân công sao đỏ, chấm điểm và lên lớp cuối năm làm riêng ở từng nơi.
- **Xếp hạng thi đua tính chung cả trường**, tên lớp kèm tên phân hiệu. Quản trị viên của trường tạo xếp hạng; khi đó ngày đã xếp hạng khóa chấm điểm ở mọi nơi. Quản trị phân hiệu chỉ nhập điểm học tập, phong trào, lao động cho lớp của mình.
- Tài khoản *Quản lý thời khóa biểu* và *Nhóm tổng hợp điểm* chọn được một nơi phụ trách, để trống là cả trường.
- **Viết trang hoặc thao tác mới:** `requireAdmin()` không cho quản trị phân hiệu vào. Muốn cho vào thì dùng `requireAnyAdmin()` và tự giới hạn theo `me.campusId` (`src/lib/campus.ts`).
- Trong CSDL, `campus_id` để trống nghĩa là cơ sở chính.

### Khi đã có tên miền

Đặt `ROOT_DOMAIN=tenmien.vn` và `COOKIE_SECURE=true`, khởi động lại web, rồi trỏ tên miền:

- **Máy chủ ở nhà:** Tailscale Funnel không dùng được tên miền riêng. Dùng Cloudflare Tunnel (không cần mở cổng trên router): thêm `tenmien.vn` và từng tên miền con, trỏ thẳng vào `http://localhost:3000`.
- **Vercel:** thêm biến `ROOT_DOMAIN`, thêm `tenmien.vn` và `*.tenmien.vn` ở **Settings → Domains**, chuyển nameserver của tên miền về Vercel để có HTTPS cho mọi tên miền con.
- **nginx tự quản lý HTTPS:** `server_name tenmien.vn *.tenmien.vn;` và chứng chỉ wildcard (certbot với xác thực DNS).

Web nhận trường qua header `X-Forwarded-Host`, không có thì qua `Host`, nên proxy phía trước phải giữ đúng tên miền người dùng mở.

## Chạy thử trên GitHub Codespaces (không cần cài gì)

1. Mở repo trên GitHub, bấm nút xanh **Code**, chọn tab **Codespaces**, bấm **Create codespace on main**.
2. Đợi khoảng 3–5 phút để máy ảo cài đặt (lần đầu). Khi xong, trang web tự mở ở tab mới; nếu không, mở tab **PORTS** phía dưới và bấm biểu tượng quả địa cầu ở cổng 3000.
3. Bấm vào một trường, rồi đăng nhập **admin** / **admin123** (cả ba trường mẫu). Quản trị hệ thống ở `/he-thong`: **hethong** / **hethong123**. Tất cả là dữ liệu mẫu.

**Dùng CSDL trực tuyến (Neon) thay cho dữ liệu mẫu:** vào github.com/settings/codespaces, thêm secret `DOANTRUONG_DATABASE_URL` (chuỗi kết nối Neon) và `DOANTRUONG_USE_ONLINE_DB` = `1`, cho phép repo này dùng, rồi tạo Codespace mới. Cấu trúc bảng trên Neon sẽ được nâng cấp, web bản cũ dùng chung CSDL đó sẽ hỏng. Khi đó Codespace không tạo admin mẫu; đăng nhập bằng tài khoản thật.

Codespace tự tắt sau 30 phút không dùng; mở lại ở github.com/codespaces. Tài khoản GitHub cá nhân được miễn phí 120 giờ-lõi mỗi tháng (khoảng 60 giờ với máy 2 lõi).

## Đưa lên Vercel (miễn phí, có link công khai)

1. Đăng nhập [vercel.com](https://vercel.com) bằng GitHub → **Add New → Project** → chọn repo `doantruong-web` → **Import**.
2. Mở **Environment Variables**, thêm:
   - `DATABASE_URL`: chuỗi kết nối Neon (nên dùng bản *pooled*, có chữ `-pooler` trong tên máy).
   - `SESSION_SECRET`: chuỗi ngẫu nhiên dài (tạo bằng `openssl rand -hex 32`).
3. Bấm **Deploy**. Xong sẽ có địa chỉ dạng `https://doantruong-web.vercel.app`.
4. Để tải ảnh bài viết: vào tab **Storage → Create → Blob**, chọn quyền **Public**, kết nối với project (Vercel tự thêm `BLOB_READ_WRITE_TOKEN`), rồi **Redeploy**. Trên Vercel ảnh tối đa 4MB.

`vercel.json` đặt máy chủ ở Singapore (`sin1`) cho gần CSDL Neon.

## Cài trên máy chủ Ubuntu bằng một lệnh (chuyển từ Vercel + Neon về)

```bash
curl -fsSL https://raw.githubusercontent.com/thaihvt/doantruong-web/main/deploy/install-ubuntu.sh -o install-ubuntu.sh
sudo bash install-ubuntu.sh
```

Script cài Node.js, PostgreSQL, nginx, build web, hỏi chuỗi kết nối Neon để chép dữ liệu (chỉ đọc, không sửa dữ liệu trên Neon), tải ảnh trên Vercel Blob về máy, bật web chạy nền và sao lưu hằng đêm. Xong thì mở `http://<IP máy chủ>` trong mạng nhà.

- **Cập nhật mã nguồn:** chạy lại `sudo bash install-ubuntu.sh`. Dữ liệu và `.env` được giữ nguyên.
- **Chép lại dữ liệu mới nhất từ Neon:** `sudo bash install-ubuntu.sh --recopy-data`. Lệnh này sao lưu rồi **xóa** dữ liệu trên máy chủ trước khi chép.
- **Cổng 80 hoặc 3000 đã có chương trình khác dùng:** `sudo HTTP_PORT=8080 APP_PORT=3100 bash install-ubuntu.sh`.
- Nên đặt IP cố định cho máy chủ trên router. Nếu IP đổi, sửa `server_name` trong `/etc/nginx/sites-available/doantruong`.
- Khi web đã chạy qua HTTPS, đổi `COOKIE_SECURE=true` trong `/opt/doantruong/.env` rồi `sudo systemctl restart doantruong`.

## Cài đặt thủ công trên Ubuntu (nginx + systemd)

Ví dụ cho Ubuntu 22.04/24.04, mã nguồn đặt tại `/opt/doantruong`.

```bash
# 1. Cài Node.js 22, PostgreSQL, nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs postgresql nginx certbot python3-certbot-nginx

# 2. Tạo CSDL
sudo -u postgres psql -c "CREATE USER doantruong WITH PASSWORD 'MAT_KHAU_CSDL';"
sudo -u postgres psql -c "CREATE DATABASE doantruong OWNER doantruong;"

# 3. Người dùng hệ thống + thư mục ảnh
sudo useradd -r -s /usr/sbin/nologin doantruong
sudo mkdir -p /var/lib/doantruong/uploads
sudo chown -R doantruong:doantruong /var/lib/doantruong

# 4. Chép mã nguồn vào /opt/doantruong rồi cấu hình
cd /opt/doantruong
cp .env.example .env
nano .env        # sửa DATABASE_URL, SESSION_SECRET (openssl rand -base64 48), UPLOAD_DIR...

# 5. Build, tạo bảng, tạo admin
bash scripts/build.sh
node scripts/migrate.mjs
node scripts/create-admin.mjs admin 'MatKhauManh123'
sudo chown -R doantruong:doantruong /opt/doantruong

# 6. Chạy nền bằng systemd
sudo cp deploy/doantruong.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now doantruong
sudo systemctl status doantruong          # xem log: journalctl -u doantruong -f

# 7. nginx + HTTPS
sudo cp deploy/nginx.conf /etc/nginx/sites-available/doantruong
sudo ln -s /etc/nginx/sites-available/doantruong /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d doan.thptchuyenhoangvanthu.edu.vn
```

Nếu tên miền khác, sửa `server_name` trong `deploy/nginx.conf`. Khi chưa có HTTPS, đặt `COOKIE_SECURE=false` trong `.env`, nếu không sẽ không đăng nhập được.

### Cập nhật phiên bản mới

```bash
cd /opt/doantruong
# chép mã mới đè lên (giữ nguyên .env)
bash scripts/build.sh && node scripts/migrate.mjs
sudo systemctl restart doantruong
```

## Chuyển dữ liệu từ hệ thống cũ

Dùng file sao lưu SQL Server dạng script (ví dụ `HVTSchoolDB2021-v4.sql`, mã hoá UTF-16 như file xuất từ SSMS):

```bash
node scripts/migrate.mjs
node scripts/import-legacy.mjs /duong/dan/HVTSchoolDB2021-v4.sql          # CSDL phải đang trống
node scripts/import-legacy.mjs /duong/dan/HVTSchoolDB2021-v4.sql --force  # xoá dữ liệu hiện có rồi nhập lại
```

Script chuyển: khối chuyên, lớp, tài khoản (giữ mật khẩu cũ), giáo viên, năm học / học kỳ / tháng / tuần, xếp hạng, nội quy, vi phạm, thời gian chấm, phân công Sao đỏ, thời khoá biểu, bài viết. Ảnh bài viết cũ (nếu có) cần chép thủ công vào `UPLOAD_DIR`.

## Chạy bằng Docker (cách thay thế)

```bash
cp .env.example .env    # đặt POSTGRES_PASSWORD, SESSION_SECRET
docker compose up -d --build
docker compose exec app node scripts/create-admin.mjs admin 'MatKhauManh123'
# nhập dữ liệu cũ:
docker compose cp HVTSchoolDB2021-v4.sql app:/tmp/old.sql
docker compose exec app node scripts/import-legacy.mjs /tmp/old.sql
```

Ứng dụng nghe ở `127.0.0.1:3000`. Vẫn dùng `deploy/nginx.conf` để làm HTTPS, nhưng **xoá hai khối** `location /_next/static/` và `location /uploads/` (ứng dụng trong container tự phục vụ các file này). Bảng được tạo tự động khi container khởi động.

Lưu ý: `NEXT_PUBLIC_SITE_NAME` và `NEXT_PUBLIC_SITE_SHORT` được gắn vào lúc build; đổi giá trị thì phải build lại.

## Sao lưu

`deploy/backup.sh` sao lưu CSDL (`pg_dump`) và thư mục ảnh vào `/var/backups/doantruong`, giữ 14 bản. Đặt lịch hằng đêm:

```bash
sudo crontab -e
30 2 * * * /opt/doantruong/deploy/backup.sh
```

Khôi phục CSDL: `sudo -u postgres pg_restore -c -d doantruong db_XXXX.dump`.

## Phát triển trên máy cá nhân

```bash
npm install
cp .env.example .env    # trỏ DATABASE_URL tới PostgreSQL cục bộ, COOKIE_SECURE=false
node scripts/migrate.mjs
node scripts/create-admin.mjs admin admin123
npm run dev             # http://localhost:3000
```

Thay đổi cấu trúc bảng: sửa `src/db/schema.ts` rồi chạy `npx drizzle-kit generate` để tạo migration mới trong `drizzle/`.

## Mẫu Excel thời khoá biểu

Tải file mẫu tại trang **Quản lý → Thời khoá biểu**. Gồm 2 sheet `TKB Sang` (30 dòng: thứ 2–7 × 5 tiết) và `TKB Chiều` (24 dòng, phân tuần chẵn/lẻ); dòng 5 là tên lớp, bắt đầu từ cột D; mỗi ô ghi `Môn-MãGV` (ví dụ `Toán-GV012`) — giống định dạng của hệ thống cũ.

## Cấu trúc thư mục

```
src/app/          các trang (App Router) và server actions
src/lib/          xác thực, ngày giờ, truy vấn, nghiệp vụ (chấm điểm, xếp hạng, phân công, TKB)
src/components/   giao diện dùng chung
src/db/schema.ts  cấu trúc CSDL (Drizzle ORM)
drizzle/          migration SQL
scripts/          build, migrate, nhập dữ liệu cũ, tạo admin
deploy/           cấu hình nginx, systemd, sao lưu
```
