"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { useLang } from "@/lib/i18n";
import { apiFetch } from "@/lib/api";
import type { Dossier, Hearing } from "@/types";

export default function AgendaPage() {
  const { t } = useLang();
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [events, setEvents] = useState<Hearing[]>([]);
  const [upcoming, setUpcoming] = useState<Hearing[]>([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    dossier_id: "", event_type: "AUDIENCE", title: "", event_date: "",
    court_room: "", is_critical: false, notes: "",
  });
  const [calc, setCalc] = useState({ event_type: "DELAI_APPEL", base_date: "", days: "" });
  const [calcResult, setCalcResult] = useState("");

  const load = () => {
    apiFetch("/dossiers/?limit=100").then(setDossiers).catch(console.error);
    apiFetch("/hearings/").then(setEvents).catch(console.error);
    apiFetch("/hearings/?upcoming_days=30").then(setUpcoming).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const dossierRef = (id: string) => dossiers.find((d) => d.id === id)?.reference || id.slice(0, 8);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/hearings/", {
        method: "POST",
        body: JSON.stringify({
          dossier_id: form.dossier_id,
          event_type: form.event_type,
          title: form.title,
          event_date: new Date(form.event_date).toISOString(),
          court_room: form.court_room || null,
          is_critical: form.is_critical,
          notes: form.notes || null,
        }),
      });
      setForm({ dossier_id: "", event_type: "AUDIENCE", title: "", event_date: "", court_room: "", is_critical: false, notes: "" });
      load();
    } catch (err: any) { setError(err.message); }
  };

  const runCalc = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiFetch("/hearings/calculate-deadline", {
        method: "POST",
        body: JSON.stringify({
          event_type: calc.event_type,
          base_date: new Date(calc.base_date).toISOString(),
          days: calc.days ? parseInt(calc.days) : null,
        }),
      });
      setCalcResult(`Échéance calculée : ${new Date(res.deadline_date).toLocaleString()} (+${res.days_applied} jours)`);
    } catch (err: any) { setError(err.message); }
  };

  const remove = async (id: string) => {
    try { await apiFetch(`/hearings/${id}`, { method: "DELETE" }); load(); }
    catch (err: any) { setError(err.message); }
  };

  const renderRow = (h: Hearing) => (
    <tr key={h.id} className={`border-t border-slate-100 hover:bg-slate-50 ${h.is_critical ? "bg-red-50/50" : ""}`}>
      <td className="px-5 py-3 text-xs">{new Date(h.event_date).toLocaleString()}</td>
      <td className="px-5 py-3">
        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">{h.event_type}</span>
        {h.is_critical && <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-medium">CRITIQUE</span>}
      </td>
      <td className="px-5 py-3">{h.title}</td>
      <td className="px-5 py-3 text-xs">{dossierRef(h.dossier_id)}</td>
      <td className="px-5 py-3 text-xs">{h.court_room || "-"}</td>
      <td className="px-5 py-3"><button onClick={() => remove(h.id)} className="text-xs text-red-600 hover:underline">Supprimer</button></td>
    </tr>
  );

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("agenda.title")}</h1>
        <p className="text-slate-500 text-sm">Audiences, délais d’appel et prescriptions — suivi des échéances critiques</p>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200 mb-4">{error}</div>}

      {upcoming.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
          <div className="font-semibold text-amber-800 text-sm mb-1">⏰ Prochaines échéances (30 jours) : {upcoming.length}</div>
          <div className="text-sm text-amber-700">
            {upcoming.slice(0, 5).map((h) => (
              <div key={h.id}>{new Date(h.event_date).toLocaleDateString()} — {h.title} ({dossierRef(h.dossier_id)}){h.is_critical ? " 🔴" : ""}</div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Nouvelle échéance</h2>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Dossier *</label>
              <select value={form.dossier_id} onChange={(e) => setForm({ ...form, dossier_id: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required>
                <option value="">- Sélectionner -</option>
                {dossiers.map((d) => <option key={d.id} value={d.id}>{d.reference} — {d.title}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-slate-600">Type *</label>
                <select value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="AUDIENCE">Audience</option>
                  <option value="DELAI_APPEL">Délai d’appel</option>
                  <option value="PRESCRIPTION">Prescription</option>
                  <option value="RDV_CLIENT">RDV client</option>
                  <option value="DELAI">Délai</option>
                  <option value="AUTRE">Autre</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Date & heure *</label>
                <input type="datetime-local" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required />
              </div>
            </div>
            <div><label className="text-xs font-medium text-slate-600">Titre *</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Ex: Audience mise en état - chambre 3" required /></div>
            <div><label className="text-xs font-medium text-slate-600">Salle / lieu</label><input value={form.court_room} onChange={(e) => setForm({ ...form, court_room: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={form.is_critical} onChange={(e) => setForm({ ...form, is_critical: e.target.checked })} />
              Échéance critique 🔴
            </label>
            <button type="submit" className="w-full bg-[#1e3a5f] text-white rounded-lg py-2 text-sm">Ajouter à l’agenda</button>
          </form>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-1">Calculateur de délai</h2>
          <p className="text-xs text-slate-400 mb-3">Délais indicatifs — à valider selon la procédure applicable (délai d’appel par défaut : 30 jours).</p>
          <form onSubmit={runCalc} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Type de délai *</label>
              <select value={calc.event_type} onChange={(e) => setCalc({ ...calc, event_type: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="DELAI_APPEL">Délai d’appel (30 jours par défaut)</option>
                <option value="PRESCRIPTION">Prescription (365 jours par défaut)</option>
                <option value="DELAI">Délai personnalisé</option>
              </select>
            </div>
            <div><label className="text-xs font-medium text-slate-600">Date de départ (ex : notification) *</label><input type="datetime-local" value={calc.base_date} onChange={(e) => setCalc({ ...calc, base_date: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required /></div>
            <div><label className="text-xs font-medium text-slate-600">Nombre de jours (optionnel)</label><input type="number" min="1" value={calc.days} onChange={(e) => setCalc({ ...calc, days: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Laisser vide = délai par défaut" /></div>
            <button type="submit" className="w-full border border-[#1e3a5f] text-[#1e3a5f] rounded-lg py-2 text-sm">Calculer l’échéance</button>
          </form>
          {calcResult && <div className="mt-3 bg-emerald-50 text-emerald-700 text-sm p-3 rounded-lg border border-emerald-200">{calcResult}</div>}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 font-semibold text-slate-800">Toutes les échéances</div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Date</th>
              <th className="text-left px-5 py-3 font-medium">Type</th>
              <th className="text-left px-5 py-3 font-medium">Titre</th>
              <th className="text-left px-5 py-3 font-medium">Dossier</th>
              <th className="text-left px-5 py-3 font-medium">Salle</th>
              <th className="text-left px-5 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Aucune échéance. Ajoutez votre première audience ci-dessus.</td></tr>
            ) : events.map(renderRow)}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}


