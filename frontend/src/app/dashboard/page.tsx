"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";
import type { KPIs, Dossier } from "@/types";
import Link from "next/link";
import { useLang } from "@/lib/i18n";

export default function DashboardPage() {
  const { t } = useLang();
  const [kpis, setKpis] = useState<KPIs | null>(null);
  const [dossiers, setDossiers] = useState<Dossier[]>([]);

  useEffect(() => {
    apiFetch("/dashboard/kpis").then(setKpis).catch(console.error);
    apiFetch("/dossiers/?limit=5").then(setDossiers).catch(console.error);
  }, []);

  const cards = [
    { label: t("dashboard.active"), value: kpis?.dossiers_actifs ?? "—", color: "bg-blue-50 text-blue-800" },
    { label: t("dashboard.incomplete"), value: kpis?.dossiers_incomplets ?? "—", color: "bg-amber-50 text-amber-800" },
    { label: t("dashboard.clients"), value: kpis?.clients_total ?? "—", color: "bg-emerald-50 text-emerald-800" },
    { label: t("dashboard.cash"), value: kpis ? `${kpis.solde_caisse_especes.toLocaleString("fr-MA")} MAD` : "—", color: "bg-slate-100 text-slate-800" },
  ];

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("dashboard.title")}</h1>
        <p className="text-slate-500 text-sm">{t("dashboard.subtitle")}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-xl p-5 ${c.color} border border-transparent`}>
            <div className="text-sm font-medium opacity-80">{c.label}</div>
            <div className="text-2xl font-bold mt-1">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex justify-between items-center">
          <h2 className="font-semibold text-slate-800">{t("dashboard.latest")}</h2>
          <Link href="/dossiers" className="text-sm text-[#1e3a5f] hover:underline">
            Voir tout →
          </Link>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Référence</th>
              <th className="text-left px-5 py-3 font-medium">Titre</th>
              <th className="text-left px-5 py-3 font-medium">Statut</th>
              <th className="text-left px-5 py-3 font-medium">Pièces</th>
            </tr>
          </thead>
          <tbody>
            {dossiers.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                  Aucun dossier pour le moment
                </td>
              </tr>
            ) : (
              dossiers.map((d) => (
                <tr key={d.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-5 py-3">
                    <Link href={`/dossiers/${d.id}`} className="text-[#1e3a5f] font-medium hover:underline">
                      {d.reference}
                    </Link>
                  </td>
                  <td className="px-5 py-3">{d.title}</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800">
                      {d.status}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${d.pieces_completion_pct}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-500">{d.pieces_completion_pct}%</span>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
