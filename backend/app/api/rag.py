"""RAG local (sans clé API externe) :
1. Ingestion : extraction du texte des pièces téléversées (PDF, TXT, DOCX) -> découpage en paragraphes stockés en base.
2. Recherche : similarité TF-IDF (cosinus) entre la question et les paragraphes.
3. Réponse : synthèse extractive des passages pertinents, avec citations (pièce + page).
   Si OPENAI_API_KEY est définie dans l'environnement, les passages sont envoyés au LLM pour une réponse rédigée.
"""
import io
import math
import os
import re
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier, DossierPiece
from app.models.document import DocumentChunk
from app.api.auth import get_current_user

router = APIRouter()
UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"
CHUNK_SIZE = 800

STOPWORDS = set("""le la les de des du un une et est à au aux en sur pour par qui que quoi dont où dans ce cet cette ces il elle ils elles nous vous on se sa son ses leur leurs être avoir a sont été aux avec sans plus très aussi mais ou donc alors comme ne pas plus si quand comment quel quelle quels quelles""".split())


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-zàâäéèêëîïôöùûüç0-9]+", text.lower())
    return [w for w in words if len(w) > 2 and w not in STOPWORDS]


def extract_text(path: Path) -> list[tuple[str, int | None]]:
    """Retourne une liste (texte, page) selon l'extension du fichier."""
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        try:
            from pypdf import PdfReader
            reader = PdfReader(str(path))
            return [(page.extract_text() or "", i + 1) for i, page in enumerate(reader.pages)]
        except Exception:
            return []
    if suffix in (".txt", ".md"):
        try:
            return [(path.read_text(encoding="utf-8", errors="ignore"), 1)]
        except Exception:
            return []
    if suffix == ".docx":
        try:
            with zipfile.ZipFile(path) as z:
                xml = z.read("word/document.xml")
            root = ElementTree.fromstring(xml)
            ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
            paras = ["".join(t.text or "" for t in p.findall(".//w:t", ns)) for p in root.findall(".//w:p", ns)]
            return [("\n".join(paras), 1)]
        except Exception:
            return []
    return []


def chunk_text(text: str, size: int = CHUNK_SIZE) -> list[str]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks: list[str] = []
    current = ""
    for p in paras:
        if len(current) + len(p) + 1 <= size:
            current = f"{current}\n{p}".strip()
        else:
            if current:
                chunks.append(current)
            while len(p) > size:
                chunks.append(p[:size])
                p = p[size:]
            current = p
    if current:
        chunks.append(current)
    return chunks


@router.post("/dossiers/{dossier_id}/ingest")
def ingest_dossier(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    pieces = db.query(DossierPiece).filter(
        DossierPiece.dossier_id == dossier_id,
        DossierPiece.file_url.isnot(None),
    ).all()
    db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).delete()
    db.commit()

    total_chunks = 0
    ingested = []
    for piece in pieces:
        rel = (piece.file_url or "").lstrip("/")
        path = UPLOAD_ROOT.parent / rel if rel.startswith("uploads/") else UPLOAD_ROOT / rel
        if not path.exists():
            continue
        count = 0
        for text, page in extract_text(path):
            for chunk in chunk_text(text):
                db.add(DocumentChunk(
                    dossier_id=dossier_id, piece_id=piece.id, piece_title=piece.title_fr,
                    chunk_index=count, content=chunk, page_number=page,
                ))
                count += 1
        if count:
            ingested.append({"piece_id": piece.id, "title": piece.title_fr, "chunks": count})
            total_chunks += count
    db.commit()
    return {"dossier_id": dossier_id, "pieces_ingerées": ingested, "total_chunks": total_chunks}


class AskRequest(BaseModel):
    question: str
    top_k: int = 5


def search_chunks(db: Session, dossier_id: str, question: str, top_k: int):
    chunks = db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).all()
    if not chunks:
        return [], []
    q_tokens = Counter(tokenize(question))
    if not q_tokens:
        return [], list(chunks[:top_k])
    # TF-IDF simple
    docs_tokens = [Counter(tokenize(ch.content)) for ch in chunks]
    df = Counter()
    for dt in docs_tokens:
        for tok in dt:
            df[tok] += 1
    n = len(chunks)
    def idf(tok):
        return math.log((n + 1) / (df.get(tok, 0) + 1)) + 1
    scored = []
    for ch, dt in zip(chunks, docs_tokens):
        score = 0.0
        for tok, qf in q_tokens.items():
            if tok in dt:
                score += qf * (dt[tok] / max(len(dt), 1)) * idf(tok)
        scored.append((score, ch))
    scored.sort(key=lambda x: x[0], reverse=True)
    top = [(s, ch) for s, ch in scored[:top_k] if s > 0]
    return top, chunks


@router.post("/dossiers/{dossier_id}/ask")
def ask_dossier(dossier_id: str, req: AskRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    top, all_chunks = search_chunks(db, dossier_id, req.question, req.top_k)
    if not all_chunks:
        return {"answer": "Aucun document ingéré pour ce dossier. Cliquez d'abord sur « Indexer les documents ».",
                "citations": [], "mode": "extractif"}
    if not top:
        return {"answer": "Aucun passage pertinent trouvé dans les documents de ce dossier pour cette question.",
                "citations": [], "mode": "extractif"}

    citations = [
        {"piece_title": ch.piece_title, "page": ch.page_number, "extrait": ch.content[:400]}
        for _, ch in top
    ]
    api_key = os.environ.get("OPENAI_API_KEY")
    if api_key:
        try:
            import httpx
            context = "\n\n".join(
                f"[{ch.piece_title}, page {ch.page_number}]\n{ch.content}" for _, ch in top
            )
            r = httpx.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": os.environ.get("OPENAI_MODEL", "gpt-4o-mini"),
                    "messages": [
                        {"role": "system", "content": "Tu es un assistant juridique. Réponds uniquement à partir des extraits fournis, en français, et cite tes sources (pièce et page)."},
                        {"role": "user", "content": f"Extraits:\n{context}\n\nQuestion: {req.question}"},
                    ],
                },
                timeout=60,
            )
            answer = r.json()["choices"][0]["message"]["content"]
            return {"answer": answer, "citations": citations, "mode": "llm"}
        except Exception:
            pass  # repli extractif ci-dessous

    parts = []
    for _, ch in top:
        parts.append(f"• {ch.content.strip()[:500]}")
    answer = "Passages les plus pertinents dans vos documents :\n\n" + "\n\n".join(parts)
    return {"answer": answer, "citations": citations, "mode": "extractif"}


@router.get("/dossiers/{dossier_id}/summary")
def dossier_summary(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    chunks = db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).order_by(DocumentChunk.chunk_index).all()
    if not chunks:
        return {"summary": "Aucun document ingéré. Indexez d'abord les pièces du dossier.", "mode": "extractif"}
    # Passage le plus représentatif par pièce (premiers paragraphes)
    seen = set()
    parts = []
    for ch in chunks:
        if ch.piece_id not in seen:
            seen.add(ch.piece_id)
            parts.append(f"[{ch.piece_title}] {ch.content.strip()[:350]}")
    summary = (
        f"Dossier {dossier.reference} — {dossier.title} ({dossier.branch}, {dossier.client_position}). "
        f"Partie adverse : {dossier.adverse_name}. Faits : {dossier.facts_summary}\n\n"
        + "\n\n".join(parts)
    )
    return {"summary": summary, "mode": "extractif", "pieces": len(seen)}
