import SchoolLogo from "@/components/SchoolLogo";
import { PLATFORM_NAME } from "@/lib/constants";
import { activeSchools, schoolUrl, siteOf } from "@/lib/tenant";

export const metadata = { title: "Chọn trường" };

/** Trang chung của nền tảng: danh sách các trường. Trên tên miền con không ứng với trường nào thì chỉ báo là chưa mở. */
export default async function ChooseSchool() {
  if ((await siteOf()).kind === "school") {
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-2xl font-bold">Trang này chưa được mở</h1>
        <p className="mt-2 text-slate-500">Địa chỉ chưa đúng, hoặc trang của trường đang tạm khóa. Hãy kiểm tra lại đường dẫn hoặc liên hệ người quản lý nền tảng.</p>
      </div>
    );
  }
  const schools = await Promise.all((await activeSchools()).map(async (s) => ({ ...s, url: await schoolUrl(s.slug) })));
  return (
    <div className="container-x py-14">
      <h1 className="text-3xl font-extrabold">{PLATFORM_NAME}</h1>
      <p className="mt-2 text-slate-500">Chọn trường của bạn để xem tin tức, thời khóa biểu, xếp hạng thi đua và đăng nhập.</p>
      {schools.length ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {schools.map((s) => (
            // Thẻ <a> thường: đường dẫn đặt cookie hoặc sang tên miền khác, không được tải trước
            <a key={s.slug} href={s.url} className="card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
              <SchoolLogo src={s.logo} className="h-14 w-14 rounded-xl" />
              <span>
                <span className="block font-semibold text-slate-900">{s.name}</span>
                {s.address && <span className="mt-0.5 block text-sm text-slate-500">{s.address}</span>}
              </span>
            </a>
          ))}
        </div>
      ) : <p className="mt-8 text-slate-500">Chưa có trường nào.</p>}
    </div>
  );
}
