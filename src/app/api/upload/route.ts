import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { getCurrentUser, getSystemAdmin } from "@/lib/auth";
import { Role } from "@/lib/constants";
import { put } from "@vercel/blob";
import { UPLOAD_DIR, sniffImage } from "@/lib/uploads";

// Vercel giới hạn request ~4,5MB nên khi dùng Vercel Blob chỉ nhận tối đa 4MB
const USE_BLOB = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const MAX = (USE_BLOB ? 4 : 8) * 1024 * 1024;

export async function POST(req: Request) {
  const me = await getCurrentUser();
  // Quản trị hệ thống tải logo, ảnh khi thêm hoặc sửa một trường
  const folder = me && ([Role.ADMIN, Role.CAMPUS_ADMIN, Role.CLUB_LEADER] as number[]).includes(me.role) ? `truong-${me.schoolId}` : (await getSystemAdmin()) ? "he-thong" : null;
  if (!folder) return Response.json({ error: "Không có quyền." }, { status: 403 });
  const fd = await req.formData();
  const file = fd.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Thiếu file." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: `Ảnh quá lớn (tối đa ${MAX / 1024 / 1024}MB).` }, { status: 400 });
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(buf);
  if (!kind) return Response.json({ error: "Chỉ chấp nhận ảnh JPG, PNG, GIF, WEBP." }, { status: 400 });
  const now = new Date();
  const sub = `${folder}/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const name = `${randomBytes(12).toString("hex")}.${kind.ext}`;
  if (USE_BLOB) {
    // Máy chủ serverless (Vercel) không ghi được ổ đĩa: lưu ảnh lên Vercel Blob
    const blob = await put(`uploads/${sub}/${name}`, Buffer.from(buf), { access: "public", contentType: kind.mime });
    return Response.json({ url: blob.url });
  }
  await mkdir(path.join(UPLOAD_DIR, sub), { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, sub, name), buf);
  return Response.json({ url: `/uploads/${sub}/${name}` });
}
