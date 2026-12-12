"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";

const nav = [
  { href: "/dashboard", key: "nav.dashboard" as const, icon: "🏠", disabled: false },
  { href: "/clients", key: "nav.clients" as const, icon: "👥", disabled: false },
  { href: "/dossiers", key: "nav.dossiers" as const, icon: "📁", disabled: false },
  { href: "/agenda", key: "nav.agenda" as const, icon: "📅", disabled: false },
  { href: "/caisse", key: "nav.caisse" as const, icon: "💵", disabled: false },
  { href: "/bibliotheque", key: "nav.bibliotheque" as const, icon: "📚", disabled: false },
  { href: "/parametres", key: "nav.settings" as const, icon: "⚙️", disabled: false },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { lang, t } = useLang();
  const isRtl = lang === "ar";
  return (
    <aside className={`w-64 min-h-screen bg-[#0f172a] text-white flex flex-col fixed top-0 z-40 ${isRtl ? "right-0" : "left-0"}`}>
      <div className="px-5 py-6 border-b border-slate-700">
        <div className="text-xl font-bold tracking-tight">
          <span className="text-[#c9a227]">Cabinet</span> V1
        </div>
        <div className="text-xs text-slate-400 mt-1">{t("brand.tagline")}</div>
      </div>
      <nav className="flex-1 py-4">
        {nav.map((item) => {
          const active = pathname.startsWith(item.href) && !item.disabled;
          return (
            <Link
              key={item.key}
              href={item.disabled ? "#" : item.href}
              className={`flex items-center gap-3 px-5 py-3 text-sm transition ${
                active
                  ? `bg-[#1e3a5f] text-white ${isRtl ? "border-l-4" : "border-r-4"} border-[#c9a227]`
                  : item.disabled
                  ? "text-slate-500 cursor-not-allowed"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {t(item.key)}
              {item.disabled && (
                <span className="ms-auto text-[10px] bg-slate-700 px-1.5 py-0.5 rounded">{t("nav.coming_soon")}</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-700 text-xs text-slate-500">
        {t("brand.footer")}
      </div>
    </aside>
  );
}

