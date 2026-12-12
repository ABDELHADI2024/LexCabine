"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { apiFetch, uploadPiece, API_ORIGIN } from "@/lib/api";
import type { Dossier, DossierPiece } from "@/types";
import Link from "next/link";

export default function DossierDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [pieces, setPieces] = useState<DossierPiece[]>([]);
  const [loading, setLoading] = useState(true);
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({ title: "", status: "", jurisdiction: "", rg_number: "", adverse_name: "", facts_summary: "" });

  const uploadHandler = async (pieceId: string, file?: File) => {
    if (!file) return;
    try { await uploadPiece(id, pieceId, file); await load(); }
    catch (e: any) { alert(e.message); }
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/dossiers/${id}`, { method: "PATCH", body: JSON.stringify(editForm) });
      setShowEdit(false); await load();
    } catch (err: any) { alert(err.message); }
  };

  const load = async () => {
    try {
      const [d, p] = await Promise.all([
        apiFetch(`/dossiers/${id}`),
        apiFetch(`/dossiers/${id}/pieces`),
      ]);
      setDossier(d);
      setPieces(p);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const validatePiece = async (pieceId: string) => {
    try {
      const res = await apiFetch(`/dossiers/${id}/pieces/${pieceId}/validate`, { method: "PATCH" });
      await load();
      if (res.pieces_completion_pct !== undefined) {
        // refreshed via load
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="text-slate-500">Chargement du dossier…</div>
      </AppShell>
    );
  }

  if (!dossier) {
    return (
      <AppShell>
        <div className="text-red-600">Dossier introuvable</div>
        <Link href="/dossiers" className="text-sm text-[#1e3a5f]">← Retour</Link>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mb-4">
        <Link href="/dossiers" className="text-sm text-slate-500 hover:text-[#1e3a5f]">← Retour aux dossiers</Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-sm font-mono text-slate-500">{dossier.reference}</div>
            <h1 className="text-xl font-bold text-slate-900 mt-1">{dossier.title}</h1>
            <button className="mt-2 text-xs bg-slate-100 px-3 py-1.5 rounded-lg" onClick={() => { setEditForm({ title: dossier.title, status: dossier.status, jurisdiction: dossier.jurisdiction || "", rg_number: dossier.rg_number || "", adverse_name: dossier.adverse_name, facts_summary: dossier.facts_summary }); setShowEdit(!showEdit); }}>Modifier le dossier</button>
            {showEdit && (
              <form onSubmit={saveEdit} className="mt-3 space-y-2 max-w-xl">
                <input className="w-full border rounded-lg px-3 py-2 text-sm" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} required />
                <div className="grid grid-cols-2 gap-2">
                  <select className="border rounded-lg px-3 py-2 text-sm" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                    {["OUVERT", "EN_COURS", "MISE_EN_ETAT", "CLOTURE", "ARCHIVE"].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Juridiction" value={editForm.jurisdiction} onChange={(e) => setEditForm({ ...editForm, jurisdiction: e.target.value })} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="N° RG" value={editForm.rg_number} onChange={(e) => setEditForm({ ...editForm, rg_number: e.target.value })} />
                  <input className="border rounded-lg px-3 py-2 text-sm" placeholder="Partie adverse" value={editForm.adverse_name} onChange={(e) => setEditForm({ ...editForm, adverse_name: e.target.value })} />
                </div>
                <textarea className="w-full border rounded-lg px-3 py-2 text-sm" rows={3} value={editForm.facts_summary} onChange={(e) => setEditForm({ ...editForm, facts_summary: e.target.value })} />
                <button className="bg-[#1e3a5f] text-white px-4 py-2 rounded-lg text-sm">Enregistrer</button>
              </form>
            )}
            <div className="flex flex-wrap gap-2 mt-3 text-xs">
              <span className="px-2 py-1 bg-slate-100 rounded">{dossier.branch}</span>
              <span className="px-2 py-1 bg-blue-50 text-blue-800 rounded">{dossier.client_position}</span>
              <span className="px-2 py-1 bg-amber-50 text-amber-800 rounded">{dossier.status}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500">Adverse</div>
            <div className="font-medium">{dossier.adverse_name}</div>
            {dossier.rg_number && (
              <div className="text-xs text-slate-400 mt-1">RG : {dossier.rg_number}</div>
            )}
          </div>
        </div>

        {/* Jauges */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-600">Préparation pièces</span>
              <span className="font-semibold">{dossier.pieces_completion_pct}%</span>
            </div>
            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all"
                style={{ width: `${dossier.pieces_completion_pct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-slate-600">Rédaction plaidoirie</span>
              <span className="font-semibold">{dossier.pleading_completion_pct}%</span>
            </div>
            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#c9a227] rounded-full transition-all"
                style={{ width: `${dossier.pleading_completion_pct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-4 text-sm text-slate-600">
          <strong>Faits :</strong> {dossier.facts_summary}
        </div>
      </div>

      {/* Checklist pièces */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="font-semibold text-slate-800">Checklist des pièces</h2>
          <p className="text-xs text-slate-500 mt-0.5">Générée automatiquement selon la matière</p>
        </div>
        <ul className="divide-y divide-slate-100">
          {pieces.map((p) => (
            <li key={p.id} className="px-5 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-400 w-6">{p.piece_order}.</span>
                <div>
                  <div className="text-sm font-medium text-slate-800">{p.title_fr}</div>
                  <div className="text-xs text-slate-400" dir="rtl">{p.title_ar}</div>
                  {p.file_url && <a href={`${API_ORIGIN}${p.file_url}`} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline">📎 Voir le fichier</a>}
                  <label className="text-xs text-[#1e3a5f] underline cursor-pointer">📎 Téléverser<input type="file" className="hidden" onChange={(e) => uploadHandler(p.id, e.target.files?.[0])} /></label>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {p.status === "VALIDE" ? (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-medium">
                    ✓ Validée
                  </span>
                ) : p.status === "RECU_A_VERIFIER" ? (
                  <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                    À vérifier
                  </span>
                ) : (
                  <>
                    <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                      Manquante
                    </span>
                    <button
                      onClick={() => validatePiece(p.id)}
                      className="text-xs bg-[#1e3a5f] text-white px-3 py-1 rounded-lg hover:bg-[#2d4a6f]"
                    >
                      Valider
                    </button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 text-xs text-slate-400">
        Note : L’atelier de plaidoirie (RAG) et le suivi Mahakim seront ajoutés dans une version ultérieure.
      </div>
    </AppShell>
  );
}
