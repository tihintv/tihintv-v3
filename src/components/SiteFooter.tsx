import { siteConfig } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-black">
      <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-white/45 md:px-6">
        © {new Date().getFullYear()} {siteConfig.name} · Dự án cá nhân, phi lợi nhuận.
      </div>
    </footer>
  );
}
