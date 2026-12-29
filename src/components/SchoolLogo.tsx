import { GraduationCap } from "lucide-react";

/** Logo của trường, hoặc biểu tượng chung khi trường chưa tải logo lên */
export default function SchoolLogo({ src, className = "" }: { src: string; className?: string }) {
  if (!src) {
    return <span className={`grid shrink-0 place-items-center text-brand-700 ring-1 ring-brand-200 ${className} bg-brand-50`}><GraduationCap className="h-3/5 w-3/5" /></span>;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className={`shrink-0 object-contain ${className}`} />;
}
