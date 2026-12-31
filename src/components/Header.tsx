"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, LogIn, LogOut, Menu, UserRound, X } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import SchoolLogo from "@/components/SchoolLogo";
import { logoutAction } from "@/app/actions/auth";

type Props = {
  nav: NavGroup[];
  user: { name: string; roleName: string } | null;
  siteName: string;
  logo: string;
  badges?: Record<string, number>;
};

export default function Header({ nav, user, siteName, logo, badges = {} }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [mobile, setMobile] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Đóng menu khi chuyển trang
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
    setMobile(false);
  }

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const isActive = (g: NavGroup) =>
    g.href ? (g.href === "/" ? pathname === "/" : pathname.startsWith(g.href)) : g.items?.some((i) => pathname.startsWith(i.href));
  const total = (g: NavGroup) => (g.items ?? []).reduce((s, i) => s + (badges[i.href] ?? 0), 0);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg">
      <div className="h-1 bg-gradient-to-r from-brand-700 via-brand-500 to-flag-600" />
      <div ref={ref} className="container-x flex h-16 items-center gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          <SchoolLogo src={logo} className="h-10 w-10 rounded-lg" />
          <div className="leading-tight">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">Đoàn TNCS Hồ Chí Minh</div>
            <div className="max-w-[16rem] truncate text-sm font-bold text-slate-900 sm:max-w-none">{siteName}</div>
          </div>
        </Link>

        <nav className="ml-auto hidden items-center gap-1 lg:flex" aria-label="Điều hướng chính">
          {nav.map((g) =>
            g.href ? (
              <Link key={g.label} href={g.href}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${isActive(g) ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}>
                {g.label}
              </Link>
            ) : (
              <div key={g.label} className="relative">
                <button type="button" onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label}
                  className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive(g) ? "bg-brand-50 text-brand-700" : "text-slate-700 hover:bg-slate-100"}`}>
                  {g.label}
                  {total(g) > 0 && <span className="rounded-full bg-flag-600 px-1.5 text-[10px] font-bold text-white">{total(g)}</span>}
                  <ChevronDown className={`h-4 w-4 transition ${open === g.label ? "rotate-180" : ""}`} />
                </button>
                {open === g.label && (
                  <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-900/10">
                    {g.items!.map((i) => (
                      <Link key={i.href} href={i.href} className="flex items-start justify-between gap-2 rounded-xl px-3 py-2.5 hover:bg-slate-50">
                        <span>
                          <span className="block text-sm font-semibold text-slate-800">{i.label}</span>
                          {i.desc && <span className="block text-xs text-slate-500">{i.desc}</span>}
                        </span>
                        {badges[i.href] ? <span className="badge-red">{badges[i.href]}</span> : null}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ),
          )}
        </nav>

        <div className="ml-auto hidden items-center gap-2 lg:ml-2 lg:flex">
          {user ? (
            <div className="relative">
              <button type="button" onClick={() => setOpen(open === "__user" ? null : "__user")}
                className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3 text-sm hover:bg-slate-50">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[9rem] truncate font-medium">{user.name}</span>
              </button>
              {open === "__user" && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="px-3 py-2 text-xs text-slate-500">{user.roleName}</div>
                  <Link href="/tai-khoan" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm hover:bg-slate-50">
                    <UserRound className="h-4 w-4" /> Tài khoản của tôi
                  </Link>
                  <form action={logoutAction}>
                    <button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-flag-600 hover:bg-red-50">
                      <LogOut className="h-4 w-4" /> Đăng xuất
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : nav.length > 0 && (
            <Link href="/dang-nhap" className="btn-primary btn-sm"><LogIn className="h-4 w-4" /> Đăng nhập</Link>
          )}
        </div>

        <button type="button" className={`btn-ghost ml-auto p-2 lg:hidden ${nav.length ? "" : "hidden"}`} onClick={() => setMobile(!mobile)} aria-label="Mở menu">
          {mobile ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobile && (
        <div className="max-h-[calc(100vh-4.25rem)] overflow-y-auto border-t border-slate-200 bg-white lg:hidden">
          <div className="container-x space-y-1 py-3">
            {nav.map((g) =>
              g.href ? (
                <Link key={g.label} href={g.href} className="block rounded-lg px-3 py-2.5 font-semibold hover:bg-slate-50">{g.label}</Link>
              ) : (
                <div key={g.label} className="pt-2">
                  <div className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-slate-400">{g.label}</div>
                  {g.items!.map((i) => (
                    <Link key={i.href} href={i.href} className="flex justify-between rounded-lg px-3 py-2 text-sm hover:bg-slate-50">
                      {i.label} {badges[i.href] ? <span className="badge-red">{badges[i.href]}</span> : null}
                    </Link>
                  ))}
                </div>
              ),
            )}
            <div className="border-t border-slate-100 pt-3">
              {user ? (
                <>
                  <Link href="/tai-khoan" className="block rounded-lg px-3 py-2 text-sm">Tài khoản: <b>{user.name}</b></Link>
                  <form action={logoutAction}><button className="w-full rounded-lg px-3 py-2 text-left text-sm text-flag-600">Đăng xuất</button></form>
                </>
              ) : (
                <Link href="/dang-nhap" className="btn-primary w-full">Đăng nhập</Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
