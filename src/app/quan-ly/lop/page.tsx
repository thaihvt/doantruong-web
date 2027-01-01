import { asc } from "drizzle-orm";
import { db, schema } from "@/db";
import ActionForm, { InlineAction, SubmitButton } from "@/components/ActionForm";
import CampusSelect from "@/components/CampusSelect";
import { PageHeader } from "@/components/ui";
import { deleteGiftedAction, promoteClassesAction, saveClassAction, saveGiftedAction } from "@/app/actions/admin";
import { requireAnyAdmin } from "@/lib/auth";
import { MAIN_CAMPUS, campusList, classList, groupByGrade } from "@/lib/queries";
import { gradesOf, requireSchool } from "@/lib/tenant";

export const metadata = { title: "Quản lý lớp" };

export default async function ClassesPage() {
  const me = await requireAnyAdmin();
  const school = await requireSchool();
  const grades = gradesOf(school);
  const label = school.groupLabel;
  const [all, allCampuses, gifted] = await Promise.all([classList(false), campusList(), db.select().from(schema.giftedClasses).orderBy(asc(schema.giftedClasses.name))]);
  const giftedOptions = gifted.map((g) => <option key={g.id} value={g.id}>{g.name}</option>);
  const classes = me.campusId ? all.filter((c) => c.campusId === me.campusId) : all;
  const mine = allCampuses.find((c) => c.id === me.campusId); // quản trị phân hiệu chỉ thấy lớp của nơi mình
  const campuses = mine ? [] : allCampuses;
  const active = classes.filter((c) => c.isActive);
  const inactive = classes.filter((c) => !c.isActive);
  return (
    <>
      <PageHeader title={mine ? `Lớp ở ${mine.name}` : "Quản lý lớp"} sub={`${active.length} lớp đang hoạt động`}>
        {(campuses.length ? [{ id: 0, name: MAIN_CAMPUS }, ...campuses] : [{ id: 0, name: "" }]).map((c) => (
        <InlineAction key={c.id} action={promoteClassesAction} fields={{ campusId: c.id }} className="btn-outline" confirm={`Lên lớp cho ${c.name || (mine ? mine.name : "toàn trường")}? Khối ${school.maxGrade} hiện tại sẽ ngừng hoạt động, các khối còn lại lên một khối. Tài khoản Sao đỏ, Lớp trưởng chuyển theo lớp.`}>
          Lên lớp cuối năm{c.name && `: ${c.name}`}
        </InlineAction>
        ))}
      </PageHeader>
      <div className="container-x grid gap-6 py-8 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {groupByGrade(active).map(([grade, list]) => (
            <section key={grade} className="card card-pad">
              <h2 className="mb-4 font-bold">Khối {grade}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((c) => (
                  <details key={c.id} className="rounded-xl border border-slate-200 p-3 open:shadow-md">
                    <summary className="flex cursor-pointer list-none items-center justify-between">
                      <span className="font-semibold">{c.name}</span><span className="badge-gray">{c.identifier}</span>
                    </summary>
                    <ActionForm action={saveClassAction} className="mt-3 space-y-2">
                      <input type="hidden" name="id" value={c.id} />
                      <div className="grid grid-cols-2 gap-2">
                        <select name="grade" defaultValue={c.grade} className="input-sm">{grades.map((g) => <option key={g}>{g}</option>)}</select>
                        <select name="giftedClassId" defaultValue={c.giftedClassId} className="input-sm">{giftedOptions}</select>
                      </div>
                      <input name="identifier" defaultValue={c.identifier} className="input-sm" placeholder="Định danh" />
                      <CampusSelect campuses={campuses} value={c.campusId} className="input-sm" />
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" value="off" /> Ngừng hoạt động</label>
                      <SubmitButton className="btn-primary btn-sm w-full">Lưu</SubmitButton>
                    </ActionForm>
                  </details>
                ))}
              </div>
            </section>
          ))}
          {inactive.length > 0 && (
            <details className="card card-pad">
              <summary className="cursor-pointer font-semibold text-slate-600">Lớp đã ngừng hoạt động ({inactive.length})</summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {inactive.map((c) => (
                  <ActionForm key={c.id} action={saveClassAction} className="inline">
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="grade" value={c.grade} />
                    <input type="hidden" name="giftedClassId" value={c.giftedClassId} /><input type="hidden" name="identifier" value={c.identifier} /><input type="hidden" name="campusId" value={c.campusId ?? ""} />
                    <SubmitButton className="btn-outline btn-sm">{c.name} ({c.identifier}) · Kích hoạt lại</SubmitButton>
                  </ActionForm>
                ))}
              </div>
            </details>
          )}
        </div>
        <aside className="space-y-6">
          <div className="card card-pad">
            <h2 className="text-lg font-bold">Thêm lớp</h2>
            <ActionForm action={saveClassAction} className="mt-4 space-y-3" resetOnSuccess>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="label">Khối</label><select name="grade" className="input">{grades.map((g) => <option key={g}>{g}</option>)}</select></div>
                <div><label className="label">{label}</label><select name="giftedClassId" className="input">{giftedOptions}</select></div>
              </div>
              <CampusSelect campuses={campuses} />
              <div><label className="label">Định danh (dùng trong file TKB)</label><input name="identifier" className="input" placeholder="VD: 10T" required /></div>
              <fieldset className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
                <legend className="text-xs font-semibold text-slate-500">Tạo luôn tài khoản cho lớp?</legend>
                <label className="flex items-center gap-2"><input type="checkbox" name="makeMonitor" value="1" /> Tài khoản Lớp trưởng</label>
                <label className="flex items-center gap-2"><input type="checkbox" name="makeRedStar" value="1" /> 2 tài khoản Sao đỏ</label>
              </fieldset>
              <SubmitButton className="btn-primary w-full">Thêm lớp</SubmitButton>
            </ActionForm>
          </div>
          <div className="card card-pad">
            <h2 className="text-lg font-bold">{label}</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {gifted.map((g) => (
                <li key={g.id} className="flex items-center gap-1 rounded-lg bg-slate-100 py-1 pl-3 pr-1 text-sm">
                  {g.name}
                  {!mine && <InlineAction action={deleteGiftedAction} fields={{ id: g.id }} className="rounded px-1.5 text-slate-400 hover:bg-red-100 hover:text-red-600" confirm={`Xóa ${g.name}?`}>×</InlineAction>}
                </li>
              ))}
            </ul>
            <ActionForm action={saveGiftedAction} className="mt-4 flex gap-2" resetOnSuccess>
              <input name="name" className="input-sm" placeholder="Thêm mới" required />
              <SubmitButton className="btn-primary btn-sm">Thêm</SubmitButton>
            </ActionForm>
          </div>
        </aside>
      </div>
    </>
  );
}
