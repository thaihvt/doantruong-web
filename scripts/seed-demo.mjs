#!/usr/bin/env node
/**
 * Tạo dữ liệu mẫu để chạy thử (không có thông tin cá nhân):
 * khối chuyên, lớp 10–12, nội quy thi đua, một bài viết chào mừng.
 * Chỉ chạy khi CSDL chưa có lớp nào.  Cách dùng: node scripts/seed-demo.mjs
 */
import process from "node:process";
import pg from "pg";

try { process.loadEnvFile?.(".env"); } catch { /* không có .env */ }
const DATA = {
 "gifted": [
  "Toán",
  "Lý",
  "Hóa",
  "Sinh",
  "Tin",
  "Văn",
  "Sử",
  "Địa",
  "Anh",
  "Anh2",
  "Pháp",
  "Nga",
  "Trung Quốc",
  "CLC Anh",
  "CLC TN",
  "TNTN",
  "TNXH"
 ],
 "types": [
  {
   "name": "15 phút truy bài đầu giờ",
   "total": 3,
   "items": [
    [
     "Đi lại lộn xộn trong giờ,làm việc riêng, nói chuyện, ăn quà.",
     0.2
    ],
    [
     "Không hát quốc ca, tập truyng muộn.",
     0.2
    ],
    [
     "Mở của lớp muộn.",
     1
    ]
   ]
  },
  {
   "name": "Nếp sống văn minh",
   "total": 6,
   "items": [
    [
     "Mặc đồng phục đúng quy định(thứ 3-3-7, thứ 2 và các ngày Lễ kỉ niệm mặc lễ phục), đeo phù hiệu, thẻ học sinh, huy hiệu đoàn. Nam đoàn viên, thanh niên sơ vin các ngày trong tuần.",
     0.2
    ],
    [
     "Cấm đi dép lê, sơn móng tay, mặc áo không cổ, quần ngố, quần có túi từ ngàng đùi trở xuống các ngày trong tuần. Buổi chiều được mặc áo phông có cổ, riêng áo đồng phục lớp (đã được duyệt) được mặc vào chiều thứ 4 hàng tuần.",
     0.2
    ],
    [
     "Không gây mất đoàn kết, đánh nhau. Không chơi thể thao ở hành lang ngà trường và trong lớp học. Không hút thuốc. Không đứng, ngồi lên bàn: không đạp chân, sơn, vẽ bậy lên tường và các đồ vật trong khu vực trường. Không đi xe vào cổng trường.",
     0.2
    ],
    [
     "ĐVTN nói tục, chửi bậy.",
     2
    ],
    [
     "Có thái độ không đúng mực với trực tuần.",
     1
    ],
    [
     "Không khóa cửa, tắt điện khi không có HS trong lớp.",
     0.5
    ],
    [
     "Mang đồ ăn lên lớp.",
     1
    ],
    [
     "Nghiêm cấm mua đồ ăn khu vực cổng trường và khi vực nhà xe GV.",
     0.5
    ],
    [
     "Gửi xe ngoài cổng trường, đi xe máy, sử dụng điện thoại trong giờ.",
     0.5
    ],
    [
     "Không đội mũ bảo hiểm, đội mũ không cài quai hoặc cài quai phía sau đầu.",
     1
    ],
    [
     "Vượt đèn đỏ, đi ngược chiều.",
     1
    ],
    [
     "CĐ nào có ĐVTN bị phê bình, cảnh cáo trước toàn trường.",
     1
    ],
    [
     "Không nhận, gửi hciaf khóa lớp (giờ truy bài, giờ học mà vẫn còn chìa khóa gửi ở phòng bảo vệ) mỗi buổi học vi phạm",
     0.5
    ],
    [
     "Gửi chìa khóa giả để đối phó.",
     2
    ]
   ]
  },
  {
   "name": "Kiểm tra sĩ số",
   "total": 6,
   "items": [
    [
     "Học sinh vào lớp muộn.",
     0.5
    ],
    [
     "Đi học muộn.",
     1
    ],
    [
     "Nghỉ học không phép hoặc bỏ giờ.",
     1
    ],
    [
     "Lớp không thống kê hoặc thống kê sai sĩ số.",
     0.2
    ],
    [
     "4 học sinh nghỉ học có phép trừ điểm ngày hôm đó.",
     0.5
    ],
    [
     "10 lượt nghỉ/ tuần trừ điểm vào thứ 6.",
     1
    ],
    [
     "Vượt qua số lượng 4 học sinh nghỉ học có phép, 10 lượt nghỉ/tuần, trừ 0.1 đ/người",
     0.1
    ]
   ]
  },
  {
   "name": "Văn bản, sổ sách",
   "total": 2,
   "items": [
    [
     "Không có sơ đồ chỗ ngồi",
     0.2
    ],
    [
     "Ngồi sai với sơ đồ",
     0.2
    ],
    [
     "Lớp không thống kê sổ đầu bài",
     0.2
    ],
    [
     "Không nộp sổ đầu bài. Nếu không nộp sổ đầu bài(buổi sáng) vào cuối tiết 5 ngày thứ 6 hàng tuần xếp thứ 45.",
     0.5
    ],
    [
     "Văn bản, sổ sách, các bài dự thi, các khoản thu,.. nộp muộn hoặc không đúng quy định so với thông báo của Đoàn trường.",
     0.5
    ]
   ]
  },
  {
   "name": "Vệ sinh môi trường",
   "total": 3,
   "items": [
    [
     "Đổ rác xuống sàn khi thùng rác của Cty MTĐT chưa đầy hoặc đổ rác từ thùng rác của lớp vào thùng rác thanh niên. ",
     1
    ],
    [
     "Kê bàn ghế không ngay ngắn, thẳng hàng.",
     0.2
    ],
    [
     "Bảng không sạch.",
     0.2
    ],
    [
     "Khăn lau bảng không sạch.",
     0.2
    ],
    [
     "Bàn GV bẩn hoặc bề bộn.",
     0.2
    ],
    [
     "Mang đò ăn lên lớp.",
     1
    ]
   ]
  }
 ]
};

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query("SELECT set_config('app.school_id', (SELECT MIN(id)::text FROM schools), false)"); // trường số 1
const { rows } = await client.query("SELECT count(*)::int AS n FROM classes WHERE school_id = (SELECT MIN(id) FROM schools)");
if (rows[0].n > 0) {
  console.log("CSDL đã có dữ liệu, bỏ qua dữ liệu mẫu.");
  await client.end();
  process.exit(0);
}
await client.query("BEGIN");
for (const name of DATA.gifted) {
  const g = await client.query("INSERT INTO gifted_classes (name) VALUES ($1) ON CONFLICT (school_id, name) DO UPDATE SET name = EXCLUDED.name RETURNING id", [name]);
  for (const grade of [10, 11, 12]) {
    await client.query("INSERT INTO classes (identifier, grade, gifted_class_id, is_active) VALUES ($1, $2, $3, true)", [`${grade} ${name}`, grade, g.rows[0].id]);
  }
}
for (const t of DATA.types) {
  const r = await client.query("INSERT INTO violation_types (name, total_grade, is_active) VALUES ($1, $2, true) RETURNING id", [t.name, t.total]);
  for (const [desc, sub] of t.items ?? []) {
    await client.query("INSERT INTO violations (type_id, description, subtract_grade, is_active) VALUES ($1, $2, $3, true)", [r.rows[0].id, desc, sub]);
  }
}
const admin = await client.query("SELECT id FROM users WHERE role = 1 AND school_id = (SELECT MIN(id) FROM schools) ORDER BY id LIMIT 1");
if (admin.rows.length) {
  await client.query(
    "INSERT INTO posts (author_id, title, summary, content, is_pinned, status) VALUES ($1, $2, $3, $4, true, 0)",
    [admin.rows[0].id, "Chào mừng đến với website Đoàn trường mới",
      "Bài viết mẫu để chạy thử giao diện.",
      "<p>Đây là bài viết mẫu. Đăng nhập bằng tài khoản quản trị để viết bài, tạo năm học, nhập thời khoá biểu và chấm điểm thi đua.</p>"],
  );
}
await client.query("COMMIT");
console.log(`Đã tạo dữ liệu mẫu: ${DATA.gifted.length} khối chuyên, ${DATA.gifted.length * 3} lớp, ${DATA.types.length} nhóm nội quy.`);
await client.end();
