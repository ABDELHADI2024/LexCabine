"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { login, setToken } from "@/lib/api";
import { useLang } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const { lang, setLang, t } = useLang();
  const [email, setEmail] = useState("admin@lexcabinet.ma");
  const [password, setPassword] = useState("Admin2026!");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await login(email, password);
      setToken(data.access_token);
      localStorage.setItem("cabinet_user", JSON.stringify(data.user));
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Erreur de connexion");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-900 via-[#1e3a5f] to-slate-800">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            <span className="text-[#c9a227]">Cabinet</span> V1
          </h1>
          <p className="text-slate-500 mt-2 text-sm">{t("login.subtitle")}</p>
          <div className="flex justify-center mt-3 rounded-lg overflow-hidden border border-slate-200 text-xs font-medium w-fit mx-auto">
            <button type="button" onClick={() => setLang("fr")} className={`px-3 py-1 ${lang === "fr" ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-600"}`}>FR</button>
            <button type="button" onClick={() => setLang("ar")} className={`px-3 py-1 ${lang === "ar" ? "bg-[#1e3a5f] text-white" : "bg-white text-slate-600"}`}>العربية</button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t("login.email")}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-[#1e3a5f] focus:border-transparent outline-none"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">{t("login.password")}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-[#1e3a5f] focus:border-transparent outline-none"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1e3a5f] hover:bg-[#2d4a6f] text-white font-medium py-2.5 rounded-lg transition disabled:opacity-50"
          >
            {loading ? t("login.connecting") : t("login.button")}
          </button>
        </form>

        <p className="text-center text-xs text-slate-400 mt-6">
          Compte démo : admin@lexcabinet.ma / Admin2026!
        </p>
      </div>
    </div>
  );
}
