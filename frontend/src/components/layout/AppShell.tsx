"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { getToken, apiFetch } from "@/lib/api";
import type { User } from "@/types";
import { useLang } from "@/lib/i18n";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { lang, t } = useLang();
  const isRtl = lang === "ar";
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    apiFetch("/auth/me")
      .then((u) => setUser(u))
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500">{t("common.loading")}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar />
      <div className={isRtl ? "mr-64" : "ml-64"}>
        <Header userName={user?.full_name} />
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
