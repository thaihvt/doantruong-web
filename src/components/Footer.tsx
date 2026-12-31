import Link from "next/link";
import { MapPin, Phone, Mail, Globe } from "lucide-react";
import SchoolLogo from "@/components/SchoolLogo";
import { HVT_LOGO, PLATFORM_NAME } from "@/lib/constants";
import type { School } from "@/db/schema";

export default function Footer({ school, showDetails, switchable }: { school: School | null; showDetails: boolean; switchable: boolean }) {
  const name = school?.name ?? PLATFORM_NAME;
  return (
    <footer className="mt-16 bg-brand-950 text-brand-100">
      <div className="container-x grid gap-10 py-12 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <SchoolLogo src={school?.logo ?? ""} className={`h-12 w-12 ${school?.logo === HVT_LOGO ? "" : "rounded-xl bg-white p-1"}`} />
            <div>
              <div className="text-xs uppercase tracking-wider text-brand-300">Đoàn TNCS Hồ Chí Minh</div>
              <div className="font-bold text-white">{name}</div>
            </div>
          </div>
          <p className="mt-4 text-sm text-brand-200">Học vì ngày mai lập nghiệp. Cổng thông tin phong trào, thi đua và nề nếp của Đoàn trường.</p>
        </div>
        {school && <div className="space-y-3 text-sm">
          <div className="font-semibold text-white">Liên hệ</div>
          {school.address && <p className="flex gap-2"><MapPin className="h-4 w-4 shrink-0 text-flag-500" />{school.address}</p>}
          {school.phone && <p className="flex gap-2"><Phone className="h-4 w-4 shrink-0 text-flag-500" />{school.phone}</p>}
          {school.email && <p className="flex gap-2"><Mail className="h-4 w-4 shrink-0 text-flag-500" />{school.email}</p>}
          {school.facebook && <a href={school.facebook} className="flex gap-2 hover:text-white" target="_blank" rel="noreferrer"><Globe className="h-4 w-4 shrink-0 text-flag-500" />Fanpage</a>}
        </div>}
        {school && <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="col-span-2 font-semibold text-white">Truy cập nhanh</div>
          <Link href="/bai-viet" className="hover:text-white">Bản tin</Link>
          <Link href="/thoi-khoa-bieu" className="hover:text-white">Thời khóa biểu</Link>
          <Link href="/xep-hang" className="hover:text-white">Xếp hạng thi đua</Link>
          {showDetails && <>
            <Link href="/noi-quy" className="hover:text-white">Nội quy</Link>
            <Link href="/vi-pham" className="hover:text-white">Vi phạm theo ngày</Link>
            <Link href="/phan-cong" className="hover:text-white">Phân công trực tuần</Link>
          </>}
        </div>}
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-brand-300">
        {switchable && <><Link href="/chon-truong" className="hover:text-white">Chọn trường khác</Link> · </>}
        © {new Date().getFullYear()} {name}
      </div>
    </footer>
  );
}
