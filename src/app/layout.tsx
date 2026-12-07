import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { navFor } from "@/lib/nav";
import { ROLE_NAMES, SITE, Role, PostStatus, RequestStatus } from "@/lib/constants";
import { db, schema } from "@/db";
import { count, eq } from "drizzle-orm";

export const metadata: Metadata = {
  title: { default: SITE.name, template: `%s | ${SITE.short}` },
  description: "Cổng thông tin Đoàn trường: bản tin, thời khóa biểu, thi đua nề nếp và xếp hạng các lớp.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  const badges: Record<string, number> = {};
  if (user?.role === Role.ADMIN) {
    const [[r], [p]] = await Promise.all([
      db.select({ n: count() }).from(schema.changeRequests).where(eq(schema.changeRequests.status, RequestStatus.PENDING)),
      db.select({ n: count() }).from(schema.posts).where(eq(schema.posts.status, PostStatus.PENDING)),
    ]);
    badges["/yeu-cau"] = r.n;
    badges["/quan-ly/bai-viet"] = p.n;
  }
  return (
    <html lang="vi" className="h-full">
      <body className="flex min-h-full flex-col">
        <Header
          nav={navFor(user?.role ?? null)}
          user={user ? { name: user.fullName || user.username, roleName: ROLE_NAMES[user.role] } : null}
          siteName={SITE.name}
          badges={badges}
        />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
