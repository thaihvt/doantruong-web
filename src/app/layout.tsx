import type { Metadata } from "next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getCurrentUser } from "@/lib/auth";
import { navFor } from "@/lib/nav";
import { activeSchools, currentSchool, siteOf } from "@/lib/tenant";
import { HVT_LOGO, PLATFORM_NAME, ROLE_NAMES, Role, PostStatus, RequestStatus } from "@/lib/constants";
import { db, schema } from "@/db";
import { and, count, eq } from "drizzle-orm";
import { classAt } from "@/lib/queries";

export async function generateMetadata(): Promise<Metadata> {
  const school = await currentSchool();
  return {
    title: { default: school?.name ?? PLATFORM_NAME, template: `%s | ${school?.shortName ?? PLATFORM_NAME}` },
    description: "Cổng thông tin Đoàn trường: bản tin, thời khóa biểu, thi đua nề nếp và xếp hạng các lớp.",
    icons: school?.logo === HVT_LOGO ? { icon: "/img/icon.png", apple: "/img/apple-icon.png" } : school?.logo || "/img/icon-blank.svg",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [user, school] = await Promise.all([getCurrentUser(), currentSchool()]);
  const canView = !!school && (!!user || school.publicEnabled);
  const showDetails = canView && (!!user || school.publicDetails);
  // Chưa có tên miền riêng thì cần lối đổi trường ở chân trang
  const switchable = !!school && (await siteOf()).kind === "other" && (await activeSchools()).length > 1;
  const badges: Record<string, number> = {};
  if (user?.role === Role.CAMPUS_ADMIN) {
    const [r] = await db.select({ n: count() }).from(schema.changeRequests)
      .innerJoin(schema.violationRecords, eq(schema.changeRequests.recordId, schema.violationRecords.id))
      .where(and(eq(schema.changeRequests.status, RequestStatus.PENDING), classAt(schema.violationRecords.classId, user.campusId)));
    badges["/yeu-cau"] = r.n;
  }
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
          nav={canView ? navFor(user?.role ?? null, showDetails) : []}
          user={user ? { name: user.fullName || user.username, roleName: ROLE_NAMES[user.role] } : null}
          siteName={school?.name ?? PLATFORM_NAME}
          logo={school?.logo ?? ""}
          badges={badges}
        />
        <main className="flex-1">{children}</main>
        <Footer school={canView ? school : null} showDetails={showDetails} switchable={switchable} />
      </body>
    </html>
  );
}
