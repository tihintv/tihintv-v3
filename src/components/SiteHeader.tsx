"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { siteConfig } from "@/lib/site";

const NAV = [
  { href: "/", label: "Trang chủ", type: null },
  { href: "/movies?type=series", label: "Phim bộ", type: "series" },
  { href: "/movies?type=movie", label: "Phim lẻ", type: "movie" },
  { href: "/movies", label: "Tất cả", type: "all" },
  { href: "/tv", label: "TV", type: "tv" },
] as const;

function NavLinks() {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("type");

  return (
    <>
      {NAV.map((item) => {
        const active =
          item.type === null
            ? pathname === "/"
            : pathname === "/movies" &&
              (item.type === "all" ? !type : type === item.type);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`shrink-0 rounded-full px-2.5 py-1.5 text-[13px] font-semibold transition sm:px-3 sm:text-sm ${
              active
                ? "bg-white/10 text-white"
                : "text-white/65 hover:bg-white/5 hover:text-white"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export default function SiteHeader() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin") || pathname === "/tv" || pathname?.startsWith("/tv/")) return null;

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black/80 backdrop-blur-md supports-[backdrop-filter]:bg-black/65">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 md:gap-6 md:px-6">
        <Link
          href="/"
          className="shrink-0 text-xl font-extrabold tracking-tight text-red-600 sm:text-3xl"
        >
          {siteConfig.name}
        </Link>

        <nav className="no-scrollbar -mx-1 flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1">
          <Suspense fallback={null}>
            <NavLinks />
          </Suspense>
        </nav>

        {/* Ô tìm kiếm: gửi sang /movies?q=... (chạy được cả khi chưa tải xong JS). */}
        <form action="/movies" className="hidden md:block" role="search">
          <input
            type="search"
            name="q"
            placeholder="Tìm phim..."
            aria-label="Tìm phim"
            className="w-56 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-white outline-none transition placeholder:text-white/40 focus:w-72 focus:border-red-500"
          />
        </form>
        <Link
          href="/movies"
          aria-label="Tìm phim"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/80 hover:bg-white/10 md:hidden"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-5 w-5" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </Link>
      </div>
    </header>
  );
}
