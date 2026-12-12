"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { useLang } from "@/lib/i18n";
import { apiFetch, uploadKyc, API_ORIGIN, resolveFileUrl } from "@/lib/api";
import type { Client } from "@/types";

export default function ClientsPage() {
  const { t } = useLang();
  const [clients, setClients] = useState<Client[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    client_type: "PARTICULIER",
    full_name: "",
    cin_or_ice: "",
    phone_whatsapp: "",
    email: "",
    address: "",
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [conflictMsg, setConflictMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = () => apiFetch("/clients/").then(setClients).catch(console.error);
  useEffect(() => { load(); }, []);

  const checkConflict = async () => {
    if (!form.cin_or_ice) return;
    try {
      const res = await apiFetch(`/clients/check-conflict?cin_or_ice=${encodeURIComponent(form.cin_or_ice)}`, { method: "POST" });
      setConflictMsg(res.has_conflict ? `⚠️ ${res.message}` : `✅ ${res.message}`);
    } catch (e: any) {
      setConflictMsg(e.message);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (editingId) {
        await apiFetch(`/clients/${editingId}`, { method: "PATCH", body: JSON.stringify(form) });
      } else {
        await apiFetch("/clients/", { method: "POST", body: JSON.stringify(form) });
      }
      setEditingId(null);
      setShowForm(false);
      setForm({ client_type: "PARTICULIER", full_name: "", cin_or_ice: "", phone_whatsapp: "", email: "", address: "" });
      setConflictMsg("");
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
          <h1 className="text-2xl font-bold text-slate-900">{t("clients.title")}</h1>
          <p className="text-slate-500 text-sm">Gestion des clients et détection de conflits</p>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher (nom, CIN/ICE, WhatsApp)..." className="border rounded-lg px-3 py-2 text-sm w-72" />
        <button
          onClick={() => { setEditingId(null); setShowForm(true); }}
          className="bg-[#1e3a5f] hover:bg-[#2d4a6f] text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          + Nouveau client
        </button>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6">
            <h2 className="text-lg font-bold mb-4">{editingId ? "Modifier le client" : "Nouveau client"}</h2>
            {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded mb-3">{error}</div>}
            <form onSubmit={submit} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-slate-600">Type</label>
                  <select
                    value={form.client_type}
                    onChange={(e) => setForm({ ...form, client_type: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                  >
                    <option value="PARTICULIER">Particulier</option>
                    <option value="ENTREPRISE">Entreprise</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-slate-600">CIN / ICE</label>
                  <div className="flex gap-1">
                    <input
                      value={form.cin_or_ice}
                      onChange={(e) => setForm({ ...form, cin_or_ice: e.target.value })}
                      className="flex-1 border rounded-lg px-3 py-2 text-sm"
                      required
                    />
                    <button type="button" onClick={checkConflict} className="text-xs bg-slate-100 px-2 rounded-lg">
                      Vérifier
                    </button>
                  </div>
                </div>
              </div>
              {conflictMsg && (
                <div className={`text-sm p-2 rounded ${conflictMsg.startsWith("⚠️") ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>
                  {conflictMsg}
                </div>
              )}
              <div>
                <label className="text-xs font-medium text-slate-600">Nom complet / Raison sociale</label>
                <input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">WhatsApp</label>
                <input
                  value={form.phone_whatsapp}
                  onChange={(e) => setForm({ ...form, phone_whatsapp: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="flex-1 border rounded-lg py-2 text-sm">
                  Annuler
                </button>
                <button type="submit" disabled={loading} className="flex-1 bg-[#1e3a5f] text-white rounded-lg py-2 text-sm disabled:opacity-50">
                  {loading ? "Enregistrement…" : "Enregistrer"}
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
              <th className="text-left px-5 py-3 font-medium">Nom</th>
              <th className="text-left px-5 py-3 font-medium">Type</th>
              <th className="text-left px-5 py-3 font-medium">CIN / ICE</th>
              <th className="text-left px-5 py-3 font-medium">WhatsApp</th>
              <th className="text-left px-5 py-3 font-medium">Actions</th>
            <th className="text-left px-5 py-3 font-medium">KYC</th>
            </tr>
          </thead>
          <tbody>
            {clients.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  Aucun client. Cliquez sur « Nouveau client ».
                </td>
              </tr>
            ) : (
              clients.filter((c) => !search || `${c.full_name} ${c.cin_or_ice} ${c.phone_whatsapp}`.toLowerCase().includes(search.toLowerCase())).map((c) => (
                <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-5 py-3 font-medium">{c.full_name}</td>
                  <td className="px-5 py-3">
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100">{c.client_type}</span>
                  </td>
                  <td className="px-5 py-3 font-mono text-xs">{c.cin_or_ice}</td>
                  <td className="px-5 py-3">{c.phone_whatsapp}</td>
                  <td className="px-5 py-3 whitespace-nowrap"><button className="text-xs bg-slate-100 px-2 py-1 rounded-lg" onClick={() => { setEditingId(c.id); setForm({ client_type: c.client_type, full_name: c.full_name, cin_or_ice: c.cin_or_ice, phone_whatsapp: c.phone_whatsapp, email: c.email || "", address: c.address || "" }); setShowForm(true); }}>Modifier</button>{" "}<button className="text-xs bg-red-50 text-red-600 px-2 py-1 rounded-lg" onClick={async () => { if (confirm("Supprimer ce client ? Impossible s'il a des dossiers.")) { try { await apiFetch(`/clients/${c.id}`, { method: "DELETE" }); load(); } catch (err: any) { alert(err.message); } } }}>Supprimer</button></td>
                  <td className="px-5 py-3">
                    {c.kyc_verified ? (
                      <span className="text-emerald-600 text-xs">✓ Vérifié</span>
                    ) : (
                      <span className="text-amber-600 text-xs">En attente</span>
                    )}
                    <div className="flex flex-col gap-1 mt-1">
                      {c.kyc_document_url && <a href={resolveFileUrl(c.kyc_document_url)} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline">📎 Voir le document</a>}
                      <label className="text-xs text-[#1e3a5f] underline cursor-pointer">📎 Téléverser un document KYC<input type="file" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { await uploadKyc(c.id, f); load(); } catch (err: any) { alert(err.message); } } }} /></label>
                      {!c.kyc_verified && c.kyc_document_url && <button className="text-xs bg-emerald-100 text-emerald-800 px-2 py-1 rounded-lg w-fit" onClick={async () => { try { await apiFetch(`/clients/${c.id}`, { method: "PATCH", body: JSON.stringify({ kyc_verified: true }) }); load(); } catch (err: any) { alert(err.message); } }}>Valider le KYC</button>}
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




