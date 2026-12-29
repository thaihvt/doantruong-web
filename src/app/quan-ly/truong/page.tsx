import ActionForm, { SubmitButton } from "@/components/ActionForm";
import ImageField from "@/components/ImageField";
import { PageHeader } from "@/components/ui";
import { saveSchoolAction } from "@/app/actions/school";
import { requireAdmin } from "@/lib/auth";
import { requireSchool } from "@/lib/tenant";

export const metadata = { title: "Thông tin trường" };

function Field({ name, label, value, ...rest }: { name: string; label: string; value: string | number } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} defaultValue={value} className="input" {...rest} /></div>;
}

export default async function SchoolSettings() {
  await requireAdmin();
  const s = await requireSchool();
  return (
    <>
      <PageHeader title="Thông tin trường" sub="Chỉ áp dụng cho trường của bạn" />
      <ActionForm action={saveSchoolAction} className="container-x space-y-6 py-8">
        <section className="card card-pad">
          <h2 className="text-lg font-bold">Trang công khai</h2>
          <label className="mt-3 flex items-start gap-3">
            <input type="checkbox" name="publicEnabled" defaultChecked={s.publicEnabled} className="mt-1 h-4 w-4" />
            <span>
              <span className="font-semibold">Cho người chưa đăng nhập xem tin tức, xếp hạng và thời khóa biểu</span>
              <span className="mt-1 block text-sm text-slate-500">
                Khi bật, học sinh và phụ huynh xem tại <b>/truong/{s.slug}</b>. Danh sách vi phạm, nội quy và phân công trực tuần luôn cần đăng nhập.
              </span>
            </span>
          </label>
        </section>
        <section className="card card-pad grid gap-4 sm:grid-cols-2">
          <h2 className="text-lg font-bold sm:col-span-2">Giới thiệu và liên hệ</h2>
          <Field name="name" label="Tên đầy đủ" value={s.name} required />
          <Field name="shortName" label="Tên ngắn" value={s.shortName} required />
          <Field name="address" label="Địa chỉ" value={s.address} />
          <Field name="phone" label="Điện thoại" value={s.phone} />
          <Field name="email" label="Email" value={s.email} type="email" />
          <Field name="facebook" label="Trang Facebook" value={s.facebook} placeholder="https://" />
        </section>
        <section className="card card-pad grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <h2 className="text-lg font-bold sm:col-span-2 lg:col-span-4">Hình ảnh</h2>
          <ImageField name="logo" label="Logo" defaultValue={s.logo} />
          <ImageField name="heroImage" label="Ảnh nền trang chủ" defaultValue={s.heroImage} hint="Nên dùng ảnh ngang, rộng" />
          <ImageField name="photo" label="Ảnh trường ở trang chủ" defaultValue={s.photo} />
          <ImageField name="defaultCover" label="Ảnh bìa mặc định của bài viết" defaultValue={s.defaultCover} />
        </section>
        <section className="card card-pad grid gap-4 sm:grid-cols-3">
          <h2 className="text-lg font-bold sm:col-span-3">Lớp và thang điểm</h2>
          <Field name="minGrade" label="Khối thấp nhất" value={s.minGrade} type="number" min={1} max={12} required />
          <Field name="maxGrade" label="Khối cao nhất" value={s.maxGrade} type="number" min={1} max={12} required />
          <Field name="groupLabel" label="Tên gọi của nhóm lớp" value={s.groupLabel} placeholder="Hệ chuyên, Ban, Tên lớp…" required />
          <Field name="maxLearning" label="Điểm học tập tối đa" value={s.maxLearning} inputMode="decimal" required />
          <Field name="maxMovement" label="Điểm phong trào tối đa" value={s.maxMovement} inputMode="decimal" required />
          <Field name="maxLabor" label="Điểm lao động tối đa" value={s.maxLabor} inputMode="decimal" required />
        </section>
        <SubmitButton>Lưu thông tin trường</SubmitButton>
      </ActionForm>
    </>
  );
}
