"use client";
import { clearToken } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function Header({ userName }: { userName?: string }) {
  const router = useRouter();
  const logout = () => {
    clearToken();
    router.push("/login");
  };
  return (
    <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-30">
      <div className="text-sm text-slate-500">
        Recherche globale <kbd className="ml-2 px-1.5 py-0.5 bg-slate-100 rounded text-xs">Ctrl+K</kbd>
      </div>
      <div className="flex items-center gap-4">
        <span className="text-sm text-slate-600">{userName || "Utilisateur"}</span>
        <button
          onClick={logout}
          className="text-sm text-red-600 hover:text-red-800 font-medium"
        >
          Déconnexion
        </button>
      </div>
    </header>
  );
}
