"""RAG local (sans clé API externe) :
1. Ingestion : extraction du texte des pièces téléversées (PDF, TXT, DOCX) -> découpage en paragraphes stockés en base.
2. Recherche : similarité TF-IDF (cosinus) entre la question et les paragraphes.
3. Réponse : synthèse extractive des passages pertinents, avec citations (pièce + page).
   Si OPENAI_API_KEY est définie dans l'environnement, les passages sont envoyés au LLM pour une réponse rédigée.
"""
import io
import json
import math
import os
import re
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier, DossierPiece
from app.models.document import DocumentChunk, LawChunk
from app.api.auth import get_current_user

router = APIRouter()
UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"
CHUNK_SIZE = 800

STOPWORDS = set("""le la les de des du un une et est à au aux en sur pour par qui que quoi dont où dans ce cet cette ces il elle ils elles nous vous on se sa son ses leur leurs être avoir a sont été aux avec sans plus très aussi mais ou donc alors comme ne pas plus si quand comment quel quelle quels quelles""".split())


def tokenize(text: str) -> list[str]:
    words = re.findall(r"[a-zàâäéèêëîïôöùûüç0-9\u0600-\u06FF]+", text.lower())
    return [w for w in words if len(w) > 2 and w not in STOPWORDS]


# --- Embeddings sémantiques multilingues FR/AR via NVIDIA NIM (API externe, zéro modèle local) ---
# Gratuit via integrate.api.nvidia.com (compatible OpenAI). Repli TF-IDF si pas de clé.
NVIDIA_BASE_URL = os.environ.get("NVIDIA_BASE_URL", "https://integrate.api.nvidia.com/v1").rstrip("/")
NVIDIA_EMBED_MODEL = os.environ.get("NVIDIA_EMBED_MODEL", "nvidia/nemotron-3.5-embed-1b")
NVIDIA_EMBED_FALLBACK = "nvidia/llama-3.2-nv-embedqa-1b-v2"
EMBED_BATCH = 32


def _nvidia_headers():
    key = os.environ.get("NVIDIA_API_KEY", "")
    return {"Authorization": f"Bearer {key}", "Content-Type": "application/json", "Accept": "application/json"}


def _embed_batch_nvidia(batch: list[str]) -> list[list[float]] | None:
    import httpx
    for attempt in range(3):
        for model in (NVIDIA_EMBED_MODEL, NVIDIA_EMBED_FALLBACK):
            try:
                r = httpx.post(
                    f"{NVIDIA_BASE_URL}/embeddings",
                    json={"model": model, "input": batch, "encoding_format": "float"},
                    headers=_nvidia_headers(), timeout=60,
                )
                if r.status_code == 429:
                    continue  # rate limit : on réessaie (avec le délai ci-dessous)
                r.raise_for_status()
                data = sorted(r.json()["data"], key=lambda d: d["index"])
                return [[round(float(x), 6) for x in d["embedding"]] for d in data]
            except Exception as e:
                if os.environ.get("EMBED_DEBUG"):
                    print("NVIDIA EMBED ERROR:", model, repr(e)[:200])
        import time
        time.sleep(2 * (attempt + 1))  # backoff 429/rate-limit
    return None


def embed_texts(texts: list[str]) -> list[list[float] | None]:
    if not texts:
        return []
    if not os.environ.get("NVIDIA_API_KEY"):
        return [None] * len(texts)  # pas de clé -> repli TF-IDF dans semantic_top/chercheurs
    out: list[list[float] | None] = []
    for i in range(0, len(texts), EMBED_BATCH):  # batching : petits lots compatibles Vercel/timeouts
        vecs = _embed_batch_nvidia(texts[i:i + EMBED_BATCH])
        if vecs is None:
            out.extend([None] * len(texts[i:i + EMBED_BATCH]))
        else:
            out.extend(vecs)
    return out


def semantic_top(chunks, question: str, top_k: int):
    """Retourne [(score, chunk)] par cosinus d'embeddings, ou None si pas d'embeddings."""
    with_emb = [ch for ch in chunks if getattr(ch, "embedding", None)]
    if not with_emb:
        return None
    q_vec = embed_texts([question])[0]
    if q_vec is None:
        return None
    q_norm = math.sqrt(sum(x * x for x in q_vec)) or 1.0
    scored = []
    for ch in with_emb:
        try:
            vec = json.loads(ch.embedding)
        except Exception:
            continue
        dot = sum(a * b for a, b in zip(q_vec, vec))
        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        scored.append((dot / (q_norm * norm), ch))
    if not scored:
        return None
    scored.sort(key=lambda x: x[0], reverse=True)
    return scored[:top_k]


def ocr_image(path: Path) -> str:
    """OCR image (photo/scan) via NVIDIA NIM (modèle vision, image en base64).
    Repli local optionnel si RapidOCR/pytesseract sont installés (requirements-ai.txt)."""
    if os.environ.get("NVIDIA_API_KEY"):
        try:
            import base64
            import httpx
            model = os.environ.get("NVIDIA_OCR_MODEL", "meta/llama-3.2-90b-vision-instruct")
            mime = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                    ".webp": "image/webp", ".bmp": "image/bmp"}.get(path.suffix.lower(), "image/png")
            b64 = base64.b64encode(path.read_bytes()).decode()
            r = httpx.post(
                f"{NVIDIA_BASE_URL}/chat/completions",
                json={
                    "model": model,
                    "messages": [{
                        "role": "user",
                        "content": [
                            {"type": "text", "text": "Extrais tout le texte de ce document scanné, fidèlement, dans sa langue d'origine. Réponds uniquement avec le texte extrait, sans commentaire."},
                            {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                        ],
                    }],
                    "max_tokens": 2048,
                    "temperature": 0.0,
                },
                headers=_nvidia_headers(), timeout=90,
            )
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"].strip()
        except Exception as e:
            if os.environ.get("EMBED_DEBUG"):
                print("NVIDIA OCR ERROR:", repr(e)[:200])
    # Replis locaux optionnels (dev local uniquement, voir requirements-ai.txt)
    try:
        from rapidocr_onnxruntime import RapidOCR
        engine = RapidOCR()
        result, _elapsed = engine(str(path))
        if not result:
            return ""
        items = [(box[0][1], box[0][0], txt) for box, txt, _conf in result]
        items.sort(key=lambda x: (round(x[0] / 10), x[1]))
        return "\n".join(txt for _y, _x, txt in items)
    except Exception:
        try:
            import pytesseract
            from PIL import Image
            return pytesseract.image_to_string(Image.open(path))
        except Exception:
            return ""


def extract_text(path: Path) -> list[tuple[str, int | None]]:
    """Retourne une liste (texte, page) selon l'extension du fichier."""
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        pages: list[tuple[str, int | None]] = []
        try:
            from pypdf import PdfReader
            reader = PdfReader(str(path))
            pages = [(page.extract_text() or "", i + 1) for i, page in enumerate(reader.pages)]
        except Exception:
            pages = []
        # PDF scanné (aucun texte) -> rendu PyMuPDF + OCR si disponible
        if pages and all(not t.strip() for t, _ in pages):
            try:
                import fitz  # PyMuPDF
                doc = fitz.open(str(path))
                ocr_pages = []
                for i, page in enumerate(doc):
                    pix = page.get_pixmap(dpi=200)
                    tmp = path.with_suffix(f".p{i}.png")
                    pix.save(str(tmp))
                    try:
                        ocr_pages.append((ocr_image(tmp), i + 1))
                    finally:
                        tmp.unlink(missing_ok=True)
                if any(t.strip() for t, _ in ocr_pages):
                    return ocr_pages
            except Exception:
                pass
        return pages
    if suffix in (".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"):
        text = ocr_image(path)
        return [(text, 1)] if text.strip() else []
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


def embed_chunk_rows(rows) -> int:
    rows = [r for r in rows if not getattr(r, "embedding", None)]
    if not rows:
        return 0
    vecs = embed_texts([r.content for r in rows])
    n = 0
    for r, v in zip(rows, vecs):
        if v is not None:
            r.embedding = json.dumps(v)
            n += 1
    return n


@router.post("/dossiers/{dossier_id}/ingest")
def ingest_dossier(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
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
        raw_url = piece.file_url or ""
        tmp_download = None
        if raw_url.startswith("http://") or raw_url.startswith("https://"):
            # Fichier stocké sur Supabase Storage : téléchargement temporaire pour extraction
            try:
                import httpx as _httpx
                _resp = _httpx.get(raw_url, timeout=120)
                _resp.raise_for_status()
                tmp_dir = UPLOAD_ROOT / "_tmp"; tmp_dir.mkdir(parents=True, exist_ok=True)
                tmp_download = tmp_dir / Path(raw_url.split("?")[0]).name
                tmp_download.write_bytes(_resp.content)
                path = tmp_download
            except Exception:
                continue
        else:
            rel = raw_url.lstrip("/")
            path = UPLOAD_ROOT.parent / rel if rel.startswith("uploads/") else UPLOAD_ROOT / rel
        if not path.exists():
            continue
        count = 0
        for text, page in extract_text(path):
            for chunk in chunk_text(text):
                db.add(DocumentChunk(
                    cabinet_id=current_user.cabinet_id, dossier_id=dossier_id, piece_id=piece.id, piece_title=piece.title_fr,
                    chunk_index=count, content=chunk, page_number=page,
                ))
                count += 1
        if tmp_download is not None:
            tmp_download.unlink(missing_ok=True)
        if count:
            ingested.append({"piece_id": piece.id, "title": piece.title_fr, "chunks": count})
            total_chunks += count
    db.flush()
    embed_chunk_rows(db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).all())
    db.commit()
    return {"dossier_id": dossier_id, "pieces_ingerées": ingested, "total_chunks": total_chunks}


class AskRequest(BaseModel):
    question: str
    top_k: int = 5


def search_chunks(db: Session, dossier_id: str, question: str, top_k: int):
    chunks = db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).all()
    if not chunks:
        return [], []
    sem = semantic_top(chunks, question, top_k)
    if sem is not None:
        return sem, chunks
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


def _llm_chat(messages: list[dict]) -> str | None:
    """Chat LLM : NVIDIA NIM en priorité (gratuit), sinon OpenAI. None si aucun disponible."""
    import httpx
    providers = []
    if os.environ.get("NVIDIA_API_KEY"):
        providers.append((f"{NVIDIA_BASE_URL}/chat/completions", _nvidia_headers(),
                          os.environ.get("NVIDIA_CHAT_MODEL", "meta/llama-3.3-70b-instruct")))
    if os.environ.get("OPENAI_API_KEY"):
        providers.append(("https://api.openai.com/v1/chat/completions",
                          {"Authorization": f"Bearer {os.environ['OPENAI_API_KEY']}"},
                          os.environ.get("OPENAI_MODEL", "gpt-4o-mini")))
    for url, headers, model in providers:
        try:
            r = httpx.post(url, json={"model": model, "messages": messages}, headers=headers, timeout=120)
            r.raise_for_status()
            return r.json()["choices"][0]["message"]["content"]
        except Exception as e:
            if os.environ.get("EMBED_DEBUG"):
                print("LLM ERROR:", model, repr(e)[:200])
    return None


@router.post("/dossiers/{dossier_id}/ask")
def ask_dossier(dossier_id: str, req: AskRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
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
        {"piece_title": ch.piece_title, "page": ch.page_number, "extrait": ch.content[:400], "source": "dossier"}
        for _, ch in top
    ]
    law_top = search_law_chunks(db, req.question, 3)
    for _, ch in law_top:
        citations.append({"piece_title": ch.law_title, "page": ch.page_number,
                            "extrait": ch.content[:400], "source": "loi"})
    context = "\n\n".join(f"[{ch.piece_title}, page {ch.page_number}]\n{ch.content}" for _, ch in top)
    if law_top:
        context += "\n\nTextes de loi pertinents :\n" + "\n\n".join(
            f"[{ch.law_title}, page {ch.page_number}]\n{ch.content}" for _, ch in law_top
        )
    llm_answer = _llm_chat([
        {"role": "system", "content": "Tu es un assistant juridique. Réponds uniquement à partir des extraits fournis, en français, et cite tes sources (pièce et page)."},
        {"role": "user", "content": f"Extraits:\n{context}\n\nQuestion: {req.question}"},
    ])
    if llm_answer:
        return {"answer": llm_answer, "citations": citations, "mode": "llm"}

    parts = []
    for _, ch in top:
        parts.append(f"• {ch.content.strip()[:500]}")
    answer = "Passages les plus pertinents dans vos documents :\n\n" + "\n\n".join(parts)
    if law_top:
        answer += "\n\nTextes de loi pertinents (bibliothèque) :\n\n" + "\n\n".join(
            f"• [{ch.law_title}, page {ch.page_number}] {ch.content.strip()[:400]}" for _, ch in law_top
        )
    return {"answer": answer, "citations": citations, "mode": "extractif"}


@router.get("/dossiers/{dossier_id}/summary")
def dossier_summary(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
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


# ---------------------------------------------------------------- Bibliothèque juridique (lois & textes officiels)

OFFICIAL_LAWS = [
    {
        "title": "Code de procédure civile (version consolidée FR, 2 février 2023)",
        "url": "https://adala.justice.gov.ma/api/uploads/2024/02/28/Code%20de%20proc%C3%A9dure%20civile-1709129409071.pdf",
        "note": "Ancien CPC 1974 consolidé. Le nouveau CPC loi 58.25 (BO 7485 du 23/02/2026) entre en vigueur 6 mois après publication : déposer son PDF officiel (Adala, arabe) pour remplacer cette version.",
    },
    {
        "title": "Code du travail — Loi 65-99 (version consolidée FR, 26 octobre 2011)",
        "url": "https://adala.justice.gov.ma/api/uploads/2024/04/30/code%20du%20travail-1714463246806.pdf",
        "note": "Version FR consolidée 2011 (Adala). Le texte arabe officiel fait foi et intègre les modifications postérieures.",
    },
]

LAW_ROOT = UPLOAD_ROOT / "laws"


def search_law_chunks(db: Session, question: str, top_k: int):
    chunks = db.query(LawChunk).all()
    if not chunks:
        return []
    sem = semantic_top(chunks, question, top_k)
    if sem is not None:
        return sem
    q_tokens = Counter(tokenize(question))
    if not q_tokens:
        return []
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
    return [(s, ch) for s, ch in scored[:top_k] if s > 0]


def ingest_law_path(db: Session, path: Path, title: str, source_url: str | None) -> int:
    db.query(LawChunk).filter(LawChunk.law_title == title).delete()
    db.flush()
    count = 0
    for text, page in extract_text(path):
        for chunk in chunk_text(text):
            db.add(LawChunk(law_title=title, source_url=source_url, chunk_index=count,
                            content=chunk, page_number=page))
            count += 1
    db.flush()
    embed_chunk_rows(db.query(LawChunk).filter(LawChunk.law_title == title).all())
    db.commit()
    return count


@router.get("/laws")
def list_laws(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    from sqlalchemy import func as _func
    rows = db.query(LawChunk.law_title, _func.count(LawChunk.id), _func.max(LawChunk.source_url)).group_by(LawChunk.law_title).all()
    laws = [{"title": t, "chunks": c, "source_url": s} for t, c, s in rows]
    officials = []
    for off in OFFICIAL_LAWS:
        if not any(l["title"] == off["title"] for l in laws):
            officials.append({"title": off["title"], "url": off["url"], "note": off["note"], "indexed": False})
    return {"laws": laws, "official_available": officials}


@router.post("/laws/upload")
async def upload_law(title: str = Form(...), file: UploadFile = File(...),
                     db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    safe = re.sub(r"[^A-Za-z0-9._-]", "_", file.filename or "texte.pdf")
    LAW_ROOT.mkdir(parents=True, exist_ok=True)
    dest = LAW_ROOT / safe
    with dest.open("wb") as out:
        import shutil as _sh
        _sh.copyfileobj(file.file, out)
    count = ingest_law_path(db, dest, title, None)
    return {"title": title, "chunks": count}


@router.post("/laws/import-officials")
def import_officials(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    import httpx
    LAW_ROOT.mkdir(parents=True, exist_ok=True)
    results = []
    for off in OFFICIAL_LAWS:
        try:
            resp = httpx.get(off["url"], timeout=120, follow_redirects=True)
            resp.raise_for_status()
            dest = LAW_ROOT / re.sub(r"[^A-Za-z0-9._-]", "_", off["title"][:60] + ".pdf")
            dest.write_bytes(resp.content)
            count = ingest_law_path(db, dest, off["title"], off["url"])
            results.append({"title": off["title"], "chunks": count, "status": "ok"})
        except Exception as e:
            results.append({"title": off["title"], "status": "error", "detail": str(e)[:200]})
    return {"results": results}


class PleadingRequest(BaseModel):
    language: str = "fr"  # "fr" ou "ar" (arabe = langue de plaidoirie au tribunal marocain)


@router.post("/dossiers/{dossier_id}/pleading")
def generate_pleading(dossier_id: str, req: PleadingRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    lang = req.language if req.language in ("fr", "ar") else "fr"
    query = f"{dossier.title} {dossier.facts_summary} {dossier.branch} {dossier.adverse_name}"
    top, all_chunks = search_chunks(db, dossier_id, query, 8)
    law_top = search_law_chunks(db, query, 5)
    if not all_chunks and not law_top:
        return {"pleading": "Aucun document indexé. Téléversez des pièces puis cliquez sur « Indexer les documents » avant de générer la plaidoirie.",
                "citations": [], "mode": "extractif", "language": lang}

    citations = [
        {"piece_title": ch.piece_title, "page": ch.page_number, "extrait": ch.content[:300], "source": "dossier"}
        for _, ch in top
    ] + [
        {"piece_title": ch.law_title, "page": ch.page_number, "extrait": ch.content[:300], "source": "loi"}
        for _, ch in law_top
    ]

    # Brouillon généré -> jauge plaidoirie à 50% (l'avocat finalise ensuite)
    dossier.pleading_completion_pct = max(dossier.pleading_completion_pct or 0, 50)
    db.commit()

    ctx_pieces = "\n\n".join(f"[PIECE {ch.piece_title} p.{ch.page_number}]\n{ch.content}" for _, ch in top)
    ctx_laws = "\n\n".join(f"[LOI {ch.law_title} p.{ch.page_number}]\n{ch.content}" for _, ch in law_top)
    lang_name = "arabe" if lang == "ar" else "français"
    llm_text = _llm_chat([
        {"role": "system", "content": f"Tu es un avocat marocain expérimenté. Rédige un projet de plaidoirie structuré en {lang_name} (si arabe : arabe juridique moderne, texte RTL propre) : 1) Faits 2) Discussion juridique avec les articles cités 3) Demandes. Utilise uniquement les extraits fournis et cite les sources entre crochets. C'est un brouillon que l'avocat reliera."},
        {"role": "user", "content": f"Dossier {dossier.reference} — {dossier.title}\nFaits: {dossier.facts_summary}\nMontant réclamé: {dossier.claim_amount_mad} DH\n\nPIÈCES:\n{ctx_pieces}\n\nTEXTES DE LOI:\n{ctx_laws}"},
    ])
    if llm_text:
        return {"pleading": llm_text, "citations": citations, "mode": "llm", "language": lang}

    facts_bits = "\n".join(f"- {ch.content.strip()[:350]}" for _, ch in top[:5]) or "- (aucun passage)"
    law_bits = "\n".join(f"- [{ch.law_title}, p.{ch.page_number}] {ch.content.strip()[:300]}" for _, ch in law_top[:5]) or "- (aucun texte)"
    if lang == "ar":
        text = (
            "المملكة المغربية\nمحكمة: " + (dossier.jurisdiction or "…") + "\n"
            "مذكرة دفاع — مشروع أولي (يجب مراجعته من طرف الأستاذ المحامي)\n\n"
            f"الملف: {dossier.reference} — {dossier.title}\n"
            f"الطرف المدعى عليه: {dossier.adverse_name}\n\n"
            "أولاً: الوقائع\n" + dossier.facts_summary + "\n\nمن الوثائق:\n" + facts_bits + "\n\n"
            "ثانياً: المناقشة القانونية\nاستناداً إلى النصوص التالية:\n" + law_bits + "\n\n"
            "ثالثاً: الطلبات\n"
            f"بناءً على ما سبق، يلتمس الدفاع الحكم بـ {dossier.claim_amount_mad} درهم، مع ما يترتب قانوناً عن ذلك.\n\n"
            "— مشروع مولّد آلياً من وثائق الملف والنصوص القانونية المفهرسة، للمراجعة والتصحيح من طرف الأستاذ المحامي قبل الإيداع. —"
        )
    else:
        text = (
            "ROYAUME DU MAROC\nTribunal : " + (dossier.jurisdiction or "…") + "\n"
            "PLAIDOIRE — PROJET (à relire et finaliser par l'avocat)\n\n"
            f"Dossier : {dossier.reference} — {dossier.title}\n"
            f"Partie adverse : {dossier.adverse_name}\n\n"
            "I. EXPOSÉ DES FAITS\n" + dossier.facts_summary + "\n\nD'après les pièces :\n" + facts_bits + "\n\n"
            "II. DISCUSSION JURIDIQUE\nAu vu des textes suivants :\n" + law_bits + "\n\n"
            "III. DEMANDES\n"
            f"Par ces motifs, il est demandé de condamner la partie adverse à payer {dossier.claim_amount_mad} MAD, avec toutes conséquences de droit.\n\n"
            "— Projet généré automatiquement à partir des pièces du dossier et des textes indexés, à relire et corriger par l'avocat avant dépôt. —"
        )
    return {"pleading": text, "citations": citations, "mode": "extractif", "language": lang}


@router.post("/laws/ask")
def ask_laws(req: AskRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    top = search_law_chunks(db, req.question, req.top_k)
    if not top:
        return {"answer": "Aucun texte indexé dans la bibliothèque, ou aucun passage pertinent trouvé. Importez d'abord les textes officiels.", "citations": [], "mode": "extractif"}
    citations = [
        {"piece_title": ch.law_title, "page": ch.page_number, "extrait": ch.content[:400], "source": "loi"}
        for _, ch in top
    ]
    context = "\n\n".join(f"[{ch.law_title}, page {ch.page_number}]\n{ch.content}" for _, ch in top)
    llm_answer = _llm_chat([
        {"role": "system", "content": "Tu es un assistant juridique marocain. Réponds uniquement à partir des extraits de textes fournis, en français, avec citations (texte et page)."},
        {"role": "user", "content": f"Extraits:\n{context}\n\nQuestion: {req.question}"},
    ])
    if llm_answer:
        return {"answer": llm_answer, "citations": citations, "mode": "llm"}
    parts = [f"• {ch.content.strip()[:500]}" for _, ch in top]
    return {"answer": "Passages de textes officiels les plus pertinents :\n\n" + "\n\n".join(parts),
            "citations": citations, "mode": "extractif"}
