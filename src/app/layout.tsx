import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { navFor } from "@/lib/nav";
import { currentSchool } from "@/lib/tenant";
import { PLATFORM_NAME, ROLE_NAMES, Role, PostStatus, RequestStatus } from "@/lib/constants";
import { db, schema } from "@/db";
import { count, eq } from "drizzle-orm";

export async function generateMetadata(): Promise<Metadata> {
  const school = await currentSchool();
  return {
    title: { default: school?.name ?? PLATFORM_NAME, template: `%s | ${school?.shortName ?? PLATFORM_NAME}` },
    description: "Cổng thông tin Đoàn trường: bản tin, thời khóa biểu, thi đua nề nếp và xếp hạng các lớp.",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [user, current] = await Promise.all([getCurrentUser(), currentSchool()]);
  // Phiên không còn hợp lệ và trường không mở công khai: coi như chưa vào trường nào
  const school = user || current?.publicEnabled ? current : null;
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
          nav={school ? navFor(user?.role ?? null) : []}
          user={user ? { name: user.fullName || user.username, roleName: ROLE_NAMES[user.role] } : null}
          siteName={school?.name ?? PLATFORM_NAME}
          logo={school?.logo ?? ""}
          badges={badges}
        />
        <main className="flex-1">{children}</main>
        <Footer school={school} loggedIn={!!user} />
      </body>
    </html>
  );
}
