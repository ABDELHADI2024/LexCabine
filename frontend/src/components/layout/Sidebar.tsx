"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const nav = [
  { href: "/dashboard", label: "Tableau de bord", icon: "🏠" },
  { href: "/clients", label: "Clients & KYC", icon: "👥" },
  { href: "/dossiers", label: "Dossiers", icon: "📁" },
  { href: "/agenda", label: "Agenda", icon: "📅" },
  { href: "/caisse", label: "Caisse", icon: "💵" },
  { href: "/bibliotheque", label: "Bibliothèque & lois", icon: "📚" },
  { href: "/dashboard", label: "Paramètres", icon: "⚙️", disabled: true },
];

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className="w-64 min-h-screen bg-[#0f172a] text-white flex flex-col fixed left-0 top-0 z-40">
      <div className="px-5 py-6 border-b border-slate-700">
        <div className="text-xl font-bold tracking-tight">
          <span className="text-[#c9a227]">Cabinet</span> V1
        </div>
        <div className="text-xs text-slate-400 mt-1">LegalTech Maroc</div>
      </div>
      <nav className="flex-1 py-4">
        {nav.map((item) => {
          const active = pathname.startsWith(item.href) && !item.disabled;
          return (
            <Link
              key={item.label}
              href={item.disabled ? "#" : item.href}
              className={`flex items-center gap-3 px-5 py-3 text-sm transition ${
                active
                  ? "bg-[#1e3a5f] text-white border-r-4 border-[#c9a227]"
                  : item.disabled
                  ? "text-slate-500 cursor-not-allowed"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {item.label}
              {item.disabled && (
                <span className="ml-auto text-[10px] bg-slate-700 px-1.5 py-0.5 rounded">bientôt</span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-700 text-xs text-slate-500">
        Conforme Loi 66.23 • 58.25 • 09-08
      </div>
    </aside>
  );
}
