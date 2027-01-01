import { and, asc, count, eq, ilike, or } from "drizzle-orm";
import Link from "next/link";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import CampusSelect from "@/components/CampusSelect";
import { AutoSubmitSelect, Empty, PageHeader } from "@/components/ui";
import { createAccountAction, resetPasswordAction, toggleAccountAction, updateAccountAction } from "@/app/actions/admin";
import { requireAnyAdmin } from "@/lib/auth";
import { CAMPUS_STAFF, accountsOf } from "@/lib/campus";
import { ROLE_NAMES, Role } from "@/lib/constants";
import { campusList, classList, toInt } from "@/lib/queries";

export const metadata = { title: "Quản lý tài khoản" };
const S = schema;
const PAGE = 30;
const campusField = { label: "Nơi phụ trách (Quản trị phân hiệu, Quản lý thời khóa biểu, Nhóm tổng hợp điểm)", none: "Cả trường" };

export default async function AccountsPage(props: PageProps<"/quan-ly/tai-khoan">) {
  const me = await requireAnyAdmin();
  const sp = await props.searchParams;
  const q = String(sp.q ?? "").trim().slice(0, 50);
  const role = toInt(sp.role);
  const page = Math.max(1, Number(sp.trang) || 1);
  const [allClasses, allCampuses] = await Promise.all([classList(), campusList()]);
  const mine = allCampuses.find((c) => c.id === me.campusId); // quản trị phân hiệu chỉ thấy tài khoản của nơi mình
  const campuses = mine ? [] : allCampuses;
  const classes = mine ? allClasses.filter((c) => c.campusId === mine.id) : allClasses;
  const name = new Map(classes.map((c) => [c.id, c.name]));
  const where = and(accountsOf(me), role ? eq(S.users.role, role) : undefined,
    q ? or(ilike(S.users.username, `%${q}%`), ilike(S.users.fullName, `%${q}%`)) : undefined);
  const [users, [{ n }]] = await Promise.all([
    db.select().from(S.users).where(where).orderBy(asc(S.users.role), asc(S.users.username)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ n: count() }).from(S.users).where(where),
  ]);
  const pages = Math.ceil(n / PAGE);
  const roleOptions = Object.entries(ROLE_NAMES)
    .filter(([id]) => (mine ? CAMPUS_STAFF.includes(Number(id)) : campuses.length > 0 || Number(id) !== Role.CAMPUS_ADMIN))
    .map(([id, label]) => <option key={id} value={id}>{label}</option>);
  const classOptions = classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);

  return (
    <>
      <PageHeader title={mine ? `Tài khoản ở ${mine.name}` : "Quản lý tài khoản"} sub={`${n} tài khoản`} />
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <form className="card card-pad flex flex-wrap items-end gap-3">
            <div className="flex-1"><label className="label">Tìm kiếm</label><input name="q" defaultValue={q} placeholder="Tên đăng nhập hoặc họ tên" className="input" /></div>
            <div><label className="label">Chức vụ</label>
              <AutoSubmitSelect name="role" defaultValue={role ?? ""} className="input w-52"><option value="">Tất cả</option>{roleOptions}</AutoSubmitSelect></div>
            <button className="btn-primary">Lọc</button>
          </form>
          {users.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Tài khoản</th><th>Chức vụ</th><th>Lớp</th><th>Trạng thái</th><th className="text-right">Thao tác</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td><div className="font-semibold">{u.username}</div><div className="text-xs text-slate-500">{u.fullName}{u.phone && ` · ${u.phone}`}</div></td>
                      <td className="whitespace-nowrap">{ROLE_NAMES[u.role]}{u.campusId && !mine && <div className="text-xs text-slate-500">{campuses.find((c) => c.id === u.campusId)?.name}</div>}</td>
                      <td>{u.classId ? name.get(u.classId) ?? "—" : "—"}</td>
                      <td>{u.isActive ? <span className="badge-green">Hoạt động</span> : <span className="badge-red">Đã khóa</span>}</td>
                      <td className="text-right">
                        <details className="group relative inline-block text-left">
                          <summary className="btn-outline btn-sm cursor-pointer list-none">Sửa</summary>
                          <div className="absolute right-0 z-20 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                            <ActionForm action={updateAccountAction} className="space-y-3">
                              <input type="hidden" name="id" value={u.id} />
                              <div><label className="label">Họ tên</label><input name="fullName" defaultValue={u.fullName} className="input-sm" /></div>
                              <div className="grid grid-cols-2 gap-2">
                                <div><label className="label">Điện thoại</label><input name="phone" defaultValue={u.phone} className="input-sm" /></div>
                                <div><label className="label">Email</label><input name="email" defaultValue={u.email} className="input-sm" /></div>
                              </div>
                              <div><label className="label">Chức vụ</label><select name="role" defaultValue={u.role} className="input-sm">{roleOptions}</select></div>
                              <div><label className="label">Lớp</label><select name="classId" defaultValue={u.classId ?? ""} className="input-sm"><option value="">— Không —</option>{classOptions}</select></div>
                              <CampusSelect campuses={campuses} value={u.campusId} {...campusField} className="input-sm" />
                              <SubmitButton className="btn-primary btn-sm w-full">Lưu</SubmitButton>
                            </ActionForm>
                            <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                              <InlineAction action={resetPasswordAction} fields={{ id: u.id }} confirm={`Đặt lại mật khẩu cho ${u.username}?`}>Đặt lại mật khẩu</InlineAction>
                              {u.id !== me.id && (
                                <InlineAction action={toggleAccountAction} fields={{ id: u.id }} className={u.isActive ? "btn-danger btn-sm" : "btn-outline btn-sm"}
                                  confirm={u.isActive ? `Khóa tài khoản ${u.username}?` : undefined}>{u.isActive ? "Khóa" : "Mở khóa"}</InlineAction>
                              )}
                            </div>
                          </div>
                        </details>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>Danh sách tài khoản trống.</Empty>}
          {pages > 1 && (
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <Link key={p} href={`?${new URLSearchParams({ ...(q ? { q } : {}), ...(role ? { role: String(role) } : {}), trang: String(p) })}`}
                  className={`grid h-9 w-9 place-items-center rounded-lg text-sm font-semibold ${p === page ? "bg-brand-600 text-white" : "bg-white ring-1 ring-slate-200"}`}>{p}</Link>
              ))}
            </div>
          )}
        </div>

        <aside>
          <div className="card card-pad xl:sticky xl:top-24">
            <h2 className="text-lg font-bold">Tạo tài khoản</h2>
            <p className="mt-1 text-sm text-slate-500">Để trống tên đăng nhập và mật khẩu để hệ thống tự sinh (ví dụ saodo1_10toan).</p>
            <ActionForm action={createAccountAction} className="mt-4 space-y-3" resetOnSuccess>
              <div><label className="label">Chức vụ</label><select name="role" className="input" required defaultValue="">{[<option key="" value="" disabled>— Chọn —</option>, ...roleOptions]}</select></div>
              <div><label className="label">Lớp (bắt buộc với Sao đỏ, Lớp trưởng)</label><select name="classId" className="input" defaultValue=""><option value="">— Không —</option>{classOptions}</select></div>
              <CampusSelect campuses={campuses} {...campusField} />
              <div><label className="label">Tên đăng nhập</label><input name="username" className="input" placeholder="Tự sinh" /></div>
              <div><label className="label">Mật khẩu</label><input name="password" className="input" placeholder="Tự sinh" /></div>
              <div><label className="label">Họ tên</label><input name="fullName" className="input" /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">Điện thoại</label><input name="phone" className="input" /></div>
                <div><label className="label">Email</label><input name="email" type="email" className="input" /></div>
              </div>
              <SubmitButton className="btn-primary w-full">Tạo tài khoản</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
