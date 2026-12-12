"use client";
import { clearToken } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useLang } from "@/lib/i18n";

export default function Header({ userName }: { userName?: string }) {
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const logout = () => {
    clearToken();
    router.push("/login");
  };
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-30">
      <div className="text-sm text-slate-500">
        {t("header.search")} <kbd className="mx-2 px-1.5 py-0.5 bg-slate-100 rounded text-xs">Ctrl+K</kbd>
      </div>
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
  );
}
