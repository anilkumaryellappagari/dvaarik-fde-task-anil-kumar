"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Clock, LayoutDashboard, MessageSquareText } from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-teal-800 to-teal-600 text-white shadow-md shadow-teal-900/15">
            <Building2 className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 font-semibold tracking-tight text-slate-900">
              <span>Sunrise Homes</span>
              <span className="hidden rounded-full bg-gradient-to-r from-amber-500/15 to-orange-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700 ring-1 ring-amber-500/25 sm:inline-block">
                AI Front Desk
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Hyderabad · 3 RERA Projects</p>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50/90 px-3 py-1.5 text-xs text-slate-600 md:flex">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            <span>Visits: Mon–Sat, 10 AM–6 PM IST</span>
          </div>

          <nav className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                !isAdmin
                  ? "bg-gradient-to-r from-slate-900 to-teal-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <MessageSquareText className="h-3.5 w-3.5" />
              <span>Chat</span>
            </Link>
            <Link
              href="/admin"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isAdmin
                  ? "bg-gradient-to-r from-slate-900 to-teal-800 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          </nav>
        </div>
      </div>
    </header>
  );
}
