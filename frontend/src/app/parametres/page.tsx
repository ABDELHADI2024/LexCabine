"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";

type AuditRow = { id: number; user_email: string; action: string; entity_type: string; entity_id: string; ip_address: string; created_at: string };

export default function ParametresPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [me, setMe] = useState<any>(null);

  useEffect(() => {
    apiFetch("/dashboard/audit-logs").then(setLogs).catch(console.error);
    apiFetch("/auth/me").then(setMe).catch(console.error);
  }, []);

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Paramètres & journal d’audit</h1>
        <p className="text-slate-500 text-sm">Qui a fait quoi dans le système — chaque création, modification et suppression est enregistrée automatiquement.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Plateforme</div>
          <div className="font-semibold mt-1">LexCabine — SaaS multi-cabinets</div>
          {me?.cabinet_name && <div className="text-sm text-[#1e3a5f] font-medium mt-1">🏛️ {me.cabinet_name}</div>}
          <div className="text-xs text-slate-400 mt-1">Aujourd’hui : installation locale mono-cabinet. Cible : un serveur central, un compte par avocat/cabinet, données isolées par cabinet, accès PC/tablette partout.</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Moteur RAG / IA (serveur)</div>
          <div className="font-semibold mt-1">Embeddings multilingues FR/AR + OCR locaux</div>
          <div className="text-xs text-slate-400 mt-1">Le modèle tourne sur le serveur (pas sur la machine de l’avocat) ; les vecteurs de chaque cabinet restent dans sa base privée. Réponses rédigées via LLM uniquement si une clé API est configurée.</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Langues</div>
          <div className="font-semibold mt-1">Français ⇄ العربية (bascule en haut à droite)</div>
          <div className="text-xs text-slate-400 mt-1">Interface bilingue, direction RTL automatique en arabe — langue de plaidoirie devant les tribunaux marocains.</div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 font-semibold text-slate-800">Journal d’audit (derniers événements)</div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Date</th>
              <th className="text-left px-5 py-3 font-medium">Utilisateur</th>
              <th className="text-left px-5 py-3 font-medium">Action</th>
              <th className="text-left px-5 py-3 font-medium">Entité</th>
              <th className="text-left px-5 py-3 font-medium">ID</th>
              <th className="text-left px-5 py-3 font-medium">IP</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Aucun événement enregistré pour le moment. Créez un client ou un dossier pour voir la première ligne.</td></tr>
            ) : logs.map((l) => (
              <tr key={l.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-5 py-3 text-xs">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-5 py-3 text-xs">{l.user_email || "-"}</td>
                <td className="px-5 py-3"><span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 font-mono">{l.action}</span></td>
                <td className="px-5 py-3 text-xs">{l.entity_type}</td>
                <td className="px-5 py-3 text-xs font-mono">{String(l.entity_id).slice(0, 12)}</td>
                <td className="px-5 py-3 text-xs">{l.ip_address || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
