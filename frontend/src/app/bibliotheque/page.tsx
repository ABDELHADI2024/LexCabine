"use client";
import { useEffect, useRef, useState } from "react";
import AppShell from "@/components/layout/AppShell";
import { useLang } from "@/lib/i18n";
import { apiFetch } from "@/lib/api";

type Law = { title: string; chunks: number; source_url?: string };
type Official = { title: string; url: string; note: string; indexed: boolean };

export default function BibliothequePage() {
  const { t } = useLang();
  const [laws, setLaws] = useState<Law[]>([]);
  const [officials, setOfficials] = useState<Official[]>([]);
  const [info, setInfo] = useState("");
  const [error, setError] = useState("");
  const [uploadTitle, setUploadTitle] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [citations, setCitations] = useState<any[]>([]);

  const load = () => {
    apiFetch("/rag/laws")
      .then((r) => { setLaws(r.laws || []); setOfficials(r.official_available || []); })
      .catch(console.error);
  };
  useEffect(() => { load(); }, []);

  const importOfficials = async () => {
    setError(""); setInfo("Téléchargement et indexation des textes officiels (Adala) en cours...");
    try {
      const res = await apiFetch("/rag/laws/import-officials", { method: "POST" });
      const summary = (res.results || []).map((x: any) => `${x.title} : ${x.status === "ok" ? x.chunks + " paragraphes" : "ERREUR " + x.detail}`).join("\n");
      setInfo(summary);
      load();
    } catch (err: any) { setError(err.message); setInfo(""); }
  };

  const uploadLaw = async (e: React.FormEvent) => {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return;
    setError("");
    try {
      const form = new FormData();
      form.append("title", uploadTitle);
      form.append("file", file);
      const res = await apiFetch("/rag/laws/upload", { method: "POST", body: form });
      setInfo(`« ${res.title} » indexé : ${res.chunks} paragraphes.`);
      setUploadTitle("");
      if (fileRef.current) fileRef.current.value = "";
      load();
    } catch (err: any) { setError(err.message); }
  };

  const ask = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      const res = await apiFetch("/rag/laws/ask", { method: "POST", body: JSON.stringify({ question }) });
      setAnswer(res.answer);
      setCitations(res.citations || []);
    } catch (err: any) { setError(err.message); }
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t("biblio.title")}</h1>
        <p className="text-slate-500 text-sm">Textes officiels indexés pour le RAG — les réponses citent l’article/texte et la page.</p>
      </div>

      {error && <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200 mb-4">{error}</div>}
      {info && <div className="bg-emerald-50 text-emerald-700 text-sm p-3 rounded-lg border border-emerald-200 mb-4 whitespace-pre-wrap">{info}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-1">Textes officiels publics (Adala)</h2>
          <p className="text-xs text-slate-400 mb-3">Sources : portail Adala du ministère de la Justice. Le texte arabe fait foi ; pensez à déposer le PDF du nouveau CPC loi 58.25 (BO 7485, 2026) pour remplacer l’ancienne version consolidée.</p>
          <button onClick={importOfficials} className="bg-[#1e3a5f] text-white px-4 py-2 rounded-lg text-sm">Importer les textes officiels</button>
          <div className="mt-4 space-y-2">
            {officials.map((o) => (
              <div key={o.title} className="text-xs border border-slate-200 rounded-lg p-3">
                <div className="font-medium text-slate-700">{o.title}</div>
                <div className="text-slate-400 mt-1">{o.note}</div>
                <a href={o.url} target="_blank" rel="noreferrer" className="text-blue-700 underline">Voir la source officielle</a>
              </div>
            ))}
            {officials.length === 0 && <p className="text-sm text-slate-400">Tous les textes officiels proposés sont déjà indexés ci-dessous.</p>}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="font-semibold text-slate-800 mb-3">Ajouter un texte (PDF / DOCX / TXT)</h2>
          <form onSubmit={uploadLaw} className="space-y-3">
            <div>
              <label className="text-xs font-medium text-slate-600">Titre du texte *</label>
              <input value={uploadTitle} onChange={(e) => setUploadTitle(e.target.value)} placeholder="Ex : Nouveau CPC — Loi 58.25 (BO 7485)" className="w-full border rounded-lg px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-600">Fichier *</label>
              <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.md" className="w-full border rounded-lg px-3 py-2 text-sm" required />
            </div>
            <button type="submit" className="w-full border border-[#1e3a5f] text-[#1e3a5f] rounded-lg py-2 text-sm">Indexer ce texte</button>
          </form>
          <p className="text-xs text-slate-400 mt-3">Après l’indexation, les questions posées depuis un dossier croiseront pièces du dossier + textes de cette bibliothèque.</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6">
        <h2 className="font-semibold text-slate-800 mb-3">Textes indexés</h2>
        {laws.length === 0 ? (
          <p className="text-sm text-slate-400 py-4 text-center">Aucun texte indexé pour le moment. Importez les textes officiels ou ajoutez un PDF ci-dessus.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {laws.map((l) => (
              <li key={l.title} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-slate-800">📚 {l.title}</div>
                  {l.source_url && <a href={l.source_url} target="_blank" rel="noreferrer" className="text-xs text-blue-700 underline">Source officielle</a>}
                </div>
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">{l.chunks} paragraphes</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="font-semibold text-slate-800 mb-1">🤖 Interroger les textes</h2>
        <p className="text-xs text-slate-400 mb-3">Ex : « Quel est le délai d’appel ? » ou « Quelle est la durée du préavis de licenciement ? »</p>
        <form onSubmit={ask} className="flex gap-2">
          <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Posez votre question de droit..." className="flex-1 border rounded-lg px-3 py-2 text-sm" required />
          <button type="submit" className="bg-[#c9a227] text-white px-4 py-2 rounded-lg text-sm font-medium">Poser la question</button>
        </form>
        {answer && (
          <div className="mt-4">
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm whitespace-pre-wrap">{answer}</div>
            {citations.length > 0 && (
              <div className="mt-3 space-y-2">
                <div className="text-xs font-medium text-slate-600">Sources ({citations.length}) :</div>
                {citations.map((cc: any, i: number) => (
                  <div key={i} className="text-xs bg-blue-50 border border-blue-100 rounded-lg p-2">
                    <strong>{cc.piece_title}</strong>{cc.page ? ` — page ${cc.page}` : ""} : <span className="text-slate-600">{cc.extrait}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}


