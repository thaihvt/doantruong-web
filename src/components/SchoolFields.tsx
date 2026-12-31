import ImageField from "@/components/ImageField";
import type { School } from "@/db/schema";

type Info = Omit<School, "id" | "slug" | "isActive" | "createdAt">;

/** Giá trị ban đầu của một trường mới: chỉ có khối lớp và thang điểm mặc định, còn lại để trống */
export const BLANK_SCHOOL: Info = {
  name: "", shortName: "", address: "", phone: "", email: "", facebook: "", logo: "", heroImage: "", photo: "", defaultCover: "",
  publicEnabled: true, publicDetails: true, minGrade: 10, maxGrade: 12, groupLabel: "Tên lớp", maxLearning: 20, maxMovement: 0.2, maxLabor: 0.2,
};

export function Field({ name, label, value, hint, ...rest }: { name: string; label: string; value: string | number; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} defaultValue={value} className="input" {...rest} />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

/** Các ô thông tin cơ bản của trường; đọc lại bằng parseSchoolForm() */
export default function SchoolFields({ s }: { s: Info }) {
  return (
    <>
      <section className="card card-pad grid gap-4 sm:grid-cols-2">
        <h2 className="text-lg font-bold sm:col-span-2">Giới thiệu và liên hệ</h2>
        <Field name="name" label="Tên đầy đủ" value={s.name} placeholder="VD: Đoàn trường THPT Lê Lợi" required />
        <Field name="shortName" label="Tên ngắn" value={s.shortName} placeholder="Để trống thì dùng tên đầy đủ" />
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
      <section className="card card-pad">
        <h2 className="text-lg font-bold">Khách chưa đăng nhập</h2>
        <div className="mt-4 space-y-3">
          <label className="flex items-start gap-3">
            <input type="checkbox" name="publicEnabled" defaultChecked={s.publicEnabled} className="mt-1 h-4 w-4" />
            <span><b>Xem được trang chủ, tin tức, xếp hạng và thời khóa biểu</b>
              <span className="block text-sm text-slate-500">Tắt thì mọi trang đều cần đăng nhập.</span></span>
          </label>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="publicDetails" defaultChecked={s.publicDetails} className="mt-1 h-4 w-4" />
            <span><b>Xem được cả danh sách vi phạm, nội quy và phân công trực tuần</b>
              <span className="block text-sm text-slate-500">Danh sách vi phạm có ghi chú và tên người chấm. Chỉ có tác dụng khi mục trên đang bật.</span></span>
          </label>
        </div>
      </section>
    </>
  );
}
