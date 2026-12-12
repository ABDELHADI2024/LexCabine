"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { useLang } from "@/lib/i18n";
import { apiFetch } from "@/lib/api";
import type { Dossier, Payment, CourtExpense } from "@/types";

const CASH_LIMIT = 10000;

export default function CaissePage() {
  const { t } = useLang();
  const [dossiers, setDossiers] = useState<Dossier[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<CourtExpense[]>([]);
  const [summary, setSummary] = useState<{ total_mad: number; especes_mad: number; par_moyen: Record<string, number> } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    dossier_id: "", payment_method: "VIREMENT", amount_mad: "",
    account_destination: "CABINET", cheque_number: "", cheque_bank: "", cheque_due_date: "",
  });
  const [expForm, setExpForm] = useState({ dossier_id: "", description: "", amount_mad: "", expense_date: "", is_billed_to_client: false });

  const load = () => {
    apiFetch("/dossiers/?limit=100").then(setDossiers).catch(console.error);
    apiFetch("/payments/").then(setPayments).catch(console.error);
    apiFetch("/payments/expenses").then(setExpenses).catch(console.error);
    apiFetch("/payments/summary").then(setSummary).catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const amount = parseFloat(form.amount_mad) || 0;
  const cashExceeded = form.payment_method === "ESPECES" && amount > CASH_LIMIT;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (cashExceeded) { setError(`Plafond espèces dépassé : ${CASH_LIMIT.toLocaleString()} MAD maximum. Utilisez un virement ou un chèque.`); return; }
    setLoading(true);
    try {
      await apiFetch("/payments/", {
        method: "POST",
        body: JSON.stringify({
          dossier_id: form.dossier_id,
          payment_method: form.payment_method,
          amount_mad: amount,
          account_destination: form.account_destination,
          cheque_number: form.payment_method === "CHEQUE" ? form.cheque_number : null,
          cheque_bank: form.payment_method === "CHEQUE" ? form.cheque_bank : null,
          cheque_due_date: form.cheque_due_date || null,
        }),
      });
      setForm({ dossier_id: "", payment_method: "VIREMENT", amount_mad: "", account_destination: "CABINET", cheque_number: "", cheque_bank: "", cheque_due_date: "" });
      load();
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  };

  const submitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/payments/expenses", {
        method: "POST",
        body: JSON.stringify({ ...expForm, amount_mad: parseFloat(expForm.amount_mad) || 0 }),
      });
      setExpForm({ dossier_id: "", description: "", amount_mad: "", expense_date: "", is_billed_to_client: false });
      load();
    } catch (err: any) { setError(err.message); }
  };

  const dossierRef = (id: string) => dossiers.find((d) => d.id === id)?.reference || id.slice(0, 8);

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("caisse.title")}</h1>
        <p className="text-slate-500 text-sm">Reçus numérotés, chèques & frais de justice — plafond espèces {CASH_LIMIT.toLocaleString()} MAD</p>
      </div>

      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Total encaissé</div>
            <div className="text-xl font-bold mt-1">{summary.total_mad.toLocaleString()} MAD</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">En espèces (caisse)</div>
            <div className="text-xl font-bold mt-1">{summary.especes_mad.toLocaleString()} MAD</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="text-xs text-slate-500">Par moyen de paiement</div>
            <div className="text-sm mt-1 space-y-0.5">
              {Object.entries(summary.par_moyen).map(([m, v]) => <div key={m}>{m} : <strong>{v.toLocaleString()} MAD</strong></div>)}
              {Object.keys(summary.par_moyen).length === 0 && <div className="text-slate-400">Aucun paiement</div>}
            </div>
          </div>
        </div>
      )}

      {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200 mb-4">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Nouveau paiement</h2>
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
                <label className="text-xs font-medium text-slate-600">Moyen de paiement *</label>
                <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="VIREMENT">Virement</option>
                  <option value="CHEQUE">Chèque</option>
                  <option value="ESPECES">Espèces</option>
                  <option value="CARPA_BARREAU">CARPA / Barreau</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-slate-600">Montant (MAD) *</label>
                <input type="number" min="0" step="0.01" value={form.amount_mad} onChange={(e) => setForm({ ...form, amount_mad: e.target.value })} className={`w-full border rounded-lg px-3 py-2 text-sm ${cashExceeded ? "border-red-400 bg-red-50" : ""}`} required />
                {cashExceeded && <p className="text-xs text-red-600 mt-1">⚠️ Plafond espèces {CASH_LIMIT.toLocaleString()} MAD dépassé</p>}
              </div>
            </div>
            {form.payment_method === "CHEQUE" && (
              <div className="grid grid-cols-3 gap-3">
                <div><label className="text-xs font-medium text-slate-600">N° chèque *</label><input value={form.cheque_number} onChange={(e) => setForm({ ...form, cheque_number: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required /></div>
                <div><label className="text-xs font-medium text-slate-600">Banque</label><input value={form.cheque_bank} onChange={(e) => setForm({ ...form, cheque_bank: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                <div><label className="text-xs font-medium text-slate-600">Échéance</label><input type="date" value={form.cheque_due_date} onChange={(e) => setForm({ ...form, cheque_due_date: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-slate-600">Destination</label>
              <select value={form.account_destination} onChange={(e) => setForm({ ...form, account_destination: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="CABINET">Cabinet</option>
                <option value="CARPA_BARREAU">CARPA / Barreau</option>
              </select>
            </div>
            <button type="submit" disabled={loading || cashExceeded} className="w-full bg-[#1e3a5f] text-white rounded-lg py-2 text-sm disabled:opacity-50">
              {loading ? "Enregistrement..." : "Enregistrer le paiement"}
            </button>
          </form>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Frais de justice</h2>
          <form onSubmit={submitExpense} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Dossier *</label>
              <select value={expForm.dossier_id} onChange={(e) => setExpForm({ ...expForm, dossier_id: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required>
                <option value="">- Sélectionner -</option>
                {dossiers.map((d) => <option key={d.id} value={d.id}>{d.reference} — {d.title}</option>)}
              </select>
            </div>
            <div><label className="text-xs font-medium text-slate-600">Description *</label><input value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Ex: Frais de greffe, expertise..." required /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-medium text-slate-600">Montant (MAD) *</label><input type="number" min="0" step="0.01" value={expForm.amount_mad} onChange={(e) => setExpForm({ ...expForm, amount_mad: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required /></div>
              <div><label className="text-xs font-medium text-slate-600">Date *</label><input type="date" value={expForm.expense_date} onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" required /></div>
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={expForm.is_billed_to_client} onChange={(e) => setExpForm({ ...expForm, is_billed_to_client: e.target.checked })} />
              Facturé au client
            </label>
            <button type="submit" className="w-full border border-[#1e3a5f] text-[#1e3a5f] rounded-lg py-2 text-sm">Ajouter le frais</button>
          </form>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-slate-100 font-semibold text-slate-800">Historique des paiements</div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Reçu</th>
              <th className="text-left px-5 py-3 font-medium">Dossier</th>
              <th className="text-left px-5 py-3 font-medium">Moyen</th>
              <th className="text-left px-5 py-3 font-medium">Montant</th>
              <th className="text-left px-5 py-3 font-medium">Destination</th>
              <th className="text-left px-5 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-400">Aucun paiement enregistré.</td></tr>
            ) : payments.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-5 py-3 font-mono text-xs">{p.receipt_number}</td>
                <td className="px-5 py-3 text-xs">{dossierRef(p.dossier_id)}</td>
                <td className="px-5 py-3 text-xs">{p.payment_method}{p.cheque_number ? ` N° ${p.cheque_number}` : ""}{p.cheque_status ? ` (${p.cheque_status})` : ""}</td>
                <td className="px-5 py-3 font-medium">{Number(p.amount_mad).toLocaleString()} MAD</td>
                <td className="px-5 py-3 text-xs">{p.account_destination}</td>
                <td className="px-5 py-3 text-xs">{new Date(p.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 font-semibold text-slate-800">Frais de justice enregistrés</div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="text-left px-5 py-3 font-medium">Description</th>
              <th className="text-left px-5 py-3 font-medium">Dossier</th>
              <th className="text-left px-5 py-3 font-medium">Montant</th>
              <th className="text-left px-5 py-3 font-medium">Facturé au client</th>
            </tr>
          </thead>
          <tbody>
            {expenses.length === 0 ? (
              <tr><td colSpan={4} className="px-5 py-10 text-center text-slate-400">Aucun frais enregistré.</td></tr>
            ) : expenses.map((x) => (
              <tr key={x.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-5 py-3">{x.description}</td>
                <td className="px-5 py-3 text-xs">{dossierRef(x.dossier_id)}</td>
                <td className="px-5 py-3 font-medium">{Number(x.amount_mad).toLocaleString()} MAD</td>
                <td className="px-5 py-3 text-xs">{x.is_billed_to_client ? "Oui" : "Non"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}


