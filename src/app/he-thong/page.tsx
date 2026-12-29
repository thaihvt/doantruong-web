import { asc, count, eq } from "drizzle-orm";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import SchoolLogo from "@/components/SchoolLogo";
import { PageHeader } from "@/components/ui";
import { createSchoolAction, resetSchoolAdminAction, systemLogoutAction, toggleSchoolAction } from "@/app/actions/system";
import { forSchool, platformDb } from "@/db/platform";
import { classes, schools, users } from "@/db/schema";
import { requireSystemAdmin } from "@/lib/auth";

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
    rows.push({ s, classes: c.n, users: u.n });
  }
  return (
    <>
      <PageHeader title="Quản trị hệ thống" sub={`${list.length} trường đang dùng nền tảng · ${me.username}`}>
        <form action={systemLogoutAction}><button className="btn-outline">Đăng xuất</button></form>
      </PageHeader>
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_340px]">
        <div className="table-wrap self-start">
          <table className="data-table">
            <thead><tr><th>Trường</th><th className="text-right">Lớp</th><th className="text-right">Tài khoản</th><th>Trang công khai</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {rows.map(({ s, ...n }) => (
                <tr key={s.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <SchoolLogo src={s.logo} className="h-9 w-9 rounded-lg" />
                      <div><div className="font-semibold">{s.name}</div><div className="text-xs text-slate-500">/truong/{s.slug}</div></div>
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{n.classes}</td>
                  <td className="text-right tabular-nums">{n.users}</td>
                  <td>{s.publicEnabled ? <span className="badge-blue whitespace-nowrap">Đang bật</span> : <span className="badge-gray">Tắt</span>}</td>
                  <td>{s.isActive ? <span className="badge-green whitespace-nowrap">Hoạt động</span> : <span className="badge-red whitespace-nowrap">Đã khóa</span>}</td>
                  <td className="space-x-2 whitespace-nowrap text-right">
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
        <aside className="card card-pad self-start">
          <h2 className="text-lg font-bold">Thêm trường</h2>
          <ActionForm action={createSchoolAction} className="mt-4 space-y-3" resetOnSuccess>
            <div><label className="label" htmlFor="name">Tên đầy đủ</label><input id="name" name="name" className="input" placeholder="VD: Đoàn trường THPT Lê Lợi" required /></div>
            <div><label className="label" htmlFor="shortName">Tên ngắn</label><input id="shortName" name="shortName" className="input" placeholder="VD: Đoàn trường Lê Lợi" /></div>
            <div><label className="label" htmlFor="slug">Mã trường (dùng trong đường dẫn)</label><input id="slug" name="slug" className="input" placeholder="VD: le-loi" required /></div>
            <div><label className="label" htmlFor="username">Tên đăng nhập của quản trị viên trường</label><input id="username" name="username" className="input" defaultValue="admin" required /></div>
            <SubmitButton className="btn-primary w-full">Thêm trường</SubmitButton>
          </ActionForm>
        </aside>
      </div>
    </>
  );
}
