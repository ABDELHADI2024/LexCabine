"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { useLang } from "@/lib/i18n";
import { apiFetch } from "@/lib/api";
import type { Dossier, Client } from "@/types";
import Link from "next/link";

export default function DossiersPage() {
  const { t } = useLang();
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    client_id: "",
    title: "",
    branch: "TRAVAIL",
    sub_category: "Licenciement abusif",
    client_position: "DEMANDEUR",
    client_quality: "Salarié",
    adverse_name: "",
    incident_date: new Date().toISOString().slice(0, 10),
    claim_amount_mad: 0,
    facts_summary: "",
    agreed_fees_mad: 0,
  });

  const load = () => {
    apiFetch("/dossiers/").then(setDossiers).catch(console.error);
    apiFetch("/clients/").then(setClients).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiFetch("/dossiers/", { method: "POST", body: JSON.stringify(form) });
      setShowForm(false);
      load();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("dossiers.title")}</h1>
          <p className="text-slate-500 text-sm">Gestion des affaires & checklist pièces</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="bg-[#1e3a5f] hover:bg-[#2d4a6f] text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          + Nouveau dossier
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl p-6 my-8">
            <h2 className="text-lg font-bold mb-4">Ouvrir un dossier</h2>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-3">{error}</div>}
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Client *</label>
                <select
                  value={form.client_id}
                  onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  required
                >
                  <option value="">— Sélectionner —</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.full_name} ({c.cin_or_ice})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Titre de l’affaire *</label>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  placeholder="Ex: Licenciement abusif – M. Benali c/ Sté Atlas"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Matière</label>
                  <select
                    value={form.branch}
                    onChange={(e) => setForm({ ...form, branch: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="TRAVAIL">Droit du Travail</option>
                    <option value="COMMERCIAL">Commercial</option>
                    <option value="CIVIL">Civil</option>
                    <option value="FAMILLE">Famille</option>
                    <option value="PENAL">Pénal</option>
                    <option value="IMMOBILIER">Immobilier</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Position client</label>
                  <select
                    value={form.client_position}
                    onChange={(e) => setForm({ ...form, client_position: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="DEMANDEUR">Demandeur (المدعي)</option>
                    <option value="DEFENDEUR">Défendeur (المدعى عليه)</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Partie adverse *</label>
                  <input
                    value={form.adverse_name}
                    onChange={(e) => setForm({ ...form, adverse_name: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">Date du fait générateur *</label>
                  <input
                    type="date"
                    value={form.incident_date}
                    onChange={(e) => setForm({ ...form, incident_date: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Résumé des faits *</label>
                <textarea
                  value={form.facts_summary}
                  onChange={(e) => setForm({ ...form, facts_summary: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  rows={3}
                  required
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 border rounded-lg py-2 text-sm">
                  Annuler
                </button>
                <button type="submit" disabled={loading} className="flex-1 bg-[#1e3a5f] text-white rounded-lg py-2 text-sm disabled:opacity-50">
                  {loading ? "Création…" : "Créer & Générer checklist"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Référence</th>
              <th className="text-left px-5 py-3 font-medium">Affaire</th>
              <th className="text-left px-5 py-3 font-medium">Matière</th>
              <th className="text-left px-5 py-3 font-medium">Statut</th>
              <th className="text-left px-5 py-3 font-medium">Pièces %</th>
              <th className="text-left px-5 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {dossiers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  Aucun dossier. Créez d’abord un client puis un dossier.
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
                  <td className="px-5 py-3 text-xs">{d.branch}</td>
                  <td className="px-5 py-3">
                    <span className="px-2 py-0.5 rounded-full text-xs bg-blue-100 text-blue-800">{d.status}</span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${d.pieces_completion_pct}%` }} />
                      </div>
                      <span className="text-xs">{d.pieces_completion_pct}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-3"><button className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded-lg" onClick={async () => { if (confirm(`Supprimer le dossier ${d.reference} ? Toutes ses pièces et paiements seront supprimés.`)) { try { await apiFetch(`/dossiers/${d.id}`, { method: "DELETE" }); load(); } catch (err: any) { alert(err.message); } } }}>Supprimer</button></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}




