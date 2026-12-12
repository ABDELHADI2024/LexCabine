"use client";
import { useEffect, useState } from "react";
import { clearToken, apiFetch } from "@/lib/api";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

export default function Header({ userName }: { userName?: string }) {
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ clients: any[]; dossiers: any[] }>({ clients: [], dossiers: [] });

  const logout = () => {
    clearToken();
    router.push("/login");
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen(true); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (!open || q.trim().length < 2) { setResults({ clients: [], dossiers: [] }); return; }
    const timer = setTimeout(() => {
      apiFetch(`/dashboard/search?q=${encodeURIComponent(q)}`)
        .then(setResults)
        .catch(() => setResults({ clients: [], dossiers: [] }));
    }, 300);
    return () => clearTimeout(timer);
  }, [q, open]);

  const go = (path: string) => { setOpen(false); setQ(""); router.push(path); };

  return (
    <>
      <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-30">
        <button onClick={() => setOpen(true)} className="text-sm text-slate-500 hover:text-slate-700">
          {t("header.search")} <kbd className="mx-2 px-1.5 py-0.5 bg-slate-100 rounded text-xs">Ctrl+K</kbd>
        </button>
        <div className="flex items-center gap-4">
          <div className="flex rounded-lg overflow-hidden border border-slate-200 text-xs font-medium">
            <button onClick={() => setLang("fr")} className={`px-2.5 py-1 ${lang === "fr" ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-600"}`}>FR</button>
            <button onClick={() => setLang("ar")} className={`px-2.5 py-1 ${lang === "ar" ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-600"}`}>العربية</button>
          </div>
          <span className="text-sm text-slate-600">{userName || t("header.user")}</span>
          <button
            onClick={logout}
            className="text-sm text-red-600 hover:text-red-800 font-medium"
          >
            {t("header.logout")}
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center p-4 pt-24" onClick={() => setOpen(false)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-xl p-4" onClick={(e) => e.stopPropagation()}>
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={lang === "ar" ? "ابحث عن زبون، ملف، مرجع DOS-..." : "Rechercher un client, un dossier, une référence DOS-..."}
              className="w-full border rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#1e3a5f]"
            />
            <div className="mt-3 max-h-80 overflow-y-auto space-y-1">
              {q.trim().length >= 2 && results.clients.length === 0 && results.dossiers.length === 0 && (
                <p className="text-sm text-slate-400 px-2 py-3">{lang === "ar" ? "لا توجد نتائج" : "Aucun résultat"}</p>
              )}
              {results.clients.map((cl: any) => (
                <button key={cl.id} onClick={() => go("/clients")} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-sm">
                  👥 <strong>{cl.full_name}</strong> <span className="text-slate-400 font-mono text-xs">{cl.cin_or_ice}</span>
                </button>
              ))}
              {results.dossiers.map((d: any) => (
                <button key={d.id} onClick={() => go(`/dossiers/${d.id}`)} className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-50 text-sm">
                  📁 <strong className="text-[#1e3a5f]">{d.reference}</strong> — {d.title} <span className="text-slate-400 text-xs">({d.status})</span>
                </button>
              ))}
              <p className="text-[11px] text-slate-300 px-2 pt-2"><Link href="/clients" onClick={() => setOpen(false)} className="hover:underline">{lang === "ar" ? "إغلاق : Esc" : "Fermer : Esc"}</Link></p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
