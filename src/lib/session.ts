import "server-only";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT, type JWTPayload } from "jose";

export const COOKIE = {
  /** Phiên của tài khoản thuộc một trường */
  school: "dt_session",
  /** Phiên của quản trị hệ thống */
  system: "dt_system",
  /** Khách đang xem trang công khai của trường nào */
  guest: "dt_khach",
  /** Mã trường đăng nhập lần trước, để chọn sẵn */
  lastSchool: "dt_truong",
} as const;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET phải dài ít nhất 32 ký tự");
    return new TextEncoder().encode("dev-only-insecure-secret-change-me-please!!");
  }
  return new TextEncoder().encode(s);
}

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : process.env.NODE_ENV === "production",
  path: "/",
});

/** `aud` là tên cookie, để phiên trường không dùng làm phiên hệ thống được và ngược lại */
export async function writeToken(name: string, payload: JWTPayload, maxAge: number) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setAudience(name)
    .setExpirationTime(`${maxAge}s`)
    .sign(secret());
  (await cookies()).set(name, token, { ...cookieOptions(), maxAge });
}

export async function readToken(name: string): Promise<JWTPayload | null> {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  try {
    return (await jwtVerify(token, secret(), { audience: name })).payload;
  } catch {
    return null;
  }
}
