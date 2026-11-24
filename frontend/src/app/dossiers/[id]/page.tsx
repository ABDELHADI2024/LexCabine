"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";
import type { Dossier, DossierPiece } from "@/types";
import Link from "next/link";

export default function DossierDetailPage() {
  const params = useParams();
  const id = params.id as string;
  const [dossier, setDossier] = useState<Dossier | null>(null);
  const [pieces, setPieces] = useState<DossierPiece[]>([]);
  const [loading, setLoading] = useState(true);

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
