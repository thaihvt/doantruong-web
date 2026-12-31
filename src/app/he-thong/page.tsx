import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { InlineAction } from "@/components/ActionForm";
import SchoolLogo from "@/components/SchoolLogo";
import { PageHeader } from "@/components/ui";
import { resetSchoolAdminAction, systemLogoutAction, toggleSchoolAction } from "@/app/actions/system";
import { forSchool, platformDb } from "@/db/platform";
import { classes, schools, users } from "@/db/schema";
import { requireSystemAdmin } from "@/lib/auth";
import { schoolUrl } from "@/lib/tenant";

export const metadata = { title: "Quản trị hệ thống", robots: { index: false } };

export default async function SystemPage() {
  const me = await requireSystemAdmin();
  const list = await platformDb.select().from(schools).orderBy(asc(schools.id));
  const rows = [];
  for (const s of list) {
    const sdb = forSchool(s.id);
    const [[c], [u]] = await Promise.all([
      sdb.select({ n: count() }).from(classes).where(eq(classes.isActive, true)),
      sdb.select({ n: count() }).from(users).where(eq(users.isActive, true)),
    ]);
    rows.push({ s, classes: c.n, users: u.n, url: await schoolUrl(s.slug) });
  }
  return (
    <>
      <PageHeader title="Quản trị hệ thống" sub={`${list.length} trường đang dùng nền tảng · ${me.username}`}>
        <Link href="/he-thong/truong/moi" className="btn-primary">Thêm trường</Link>
        <form action={systemLogoutAction}><button className="btn-outline">Đăng xuất</button></form>
      </PageHeader>
      <div className="container-x py-8">
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Trường</th><th className="text-right">Lớp</th><th className="text-right">Tài khoản</th><th>Khách xem</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {rows.map(({ s, ...n }) => (
                <tr key={s.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <SchoolLogo src={s.logo} className="h-9 w-9 rounded-lg" />
                      <div><div className="font-semibold">{s.name}</div><a href={n.url} className="whitespace-nowrap text-xs text-brand-700 hover:underline">{n.url.replace(/^https?:\/\//, "")}</a></div>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{n.classes}</td>
                  <td className="text-right tabular-nums">{n.users}</td>
                  <td>{s.publicEnabled ? <span className="badge-blue whitespace-nowrap">Có</span> : <span className="badge-gray whitespace-nowrap">Cần đăng nhập</span>}</td>
                  <td>{s.isActive ? <span className="badge-green whitespace-nowrap">Hoạt động</span> : <span className="badge-red whitespace-nowrap">Đã khóa</span>}</td>
                  <td className="space-x-2 whitespace-nowrap text-right">
                    <Link href={`/he-thong/truong/${s.id}`} className="btn-outline btn-sm">Sửa thông tin</Link>
                    <InlineAction action={resetSchoolAdminAction} fields={{ id: s.id }} confirm={`Cấp lại mật khẩu quản trị viên của ${s.name}? Mật khẩu cũ sẽ không dùng được nữa.`}>Cấp lại mật khẩu</InlineAction>
                    <InlineAction action={toggleSchoolAction} fields={{ id: s.id }}
                      confirm={s.isActive ? `Khóa ${s.name}? Mọi tài khoản của trường sẽ không vào được cho tới khi mở lại. Dữ liệu vẫn được giữ.` : undefined}>
                      {s.isActive ? "Khóa" : "Mở lại"}
                    </InlineAction>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
