"""Stockage des fichiers téléversés.
- Mode local (défaut) : backend/uploads/<rel_path>, servi par StaticFiles sur /uploads.
- Mode Supabase : upload vers Supabase Storage (bucket privé/public via URL publique),
  retourne l'URL publique complète. Repli local automatique en cas d'échec réseau.
Activation : STORAGE_BACKEND=supabase + SUPABASE_URL + SUPABASE_SERVICE_KEY dans .env
"""
import shutil
from pathlib import Path

from app.core.config import get_settings

UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"


def _supabase_configured(settings) -> bool:
    return bool(getattr(settings, "SUPABASE_URL", "") and getattr(settings, "SUPABASE_SERVICE_KEY", ""))


def save_upload_stream(fileobj, rel_path: str) -> str:
    """Enregistre un flux uploadé sous rel_path (ex: '<dossier_id>/<piece_id>_fichier.pdf').
    Retourne l'URL à stocker en base (file_url)."""
    settings = get_settings()
    data = fileobj.read() if hasattr(fileobj, "read") else fileobj
    if _supabase_configured(settings) and getattr(settings, "STORAGE_BACKEND", "local") == "supabase":
        try:
            import httpx
            base = settings.SUPABASE_URL.rstrip("/")
            bucket = settings.STORAGE_BUCKET
            headers = {
                "apikey": settings.SUPABASE_SERVICE_KEY,
                "Authorization": f"Bearer {settings.SUPABASE_SERVICE_KEY}",
                "Content-Type": "application/octet-stream",
                "x-upsert": "true",
            }
            resp = httpx.post(f"{base}/storage/v1/object/{bucket}/{rel_path}", content=data, headers=headers, timeout=120)
            resp.raise_for_status()
            return f"{base}/storage/v1/object/public/{bucket}/{rel_path}"
        except Exception:
            pass  # repli local ci-dessous
    dest = UPLOAD_ROOT / rel_path
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open("wb") as out:
        if isinstance(data, (bytes, bytearray)):
            out.write(data)
        else:
            shutil.copyfileobj(data, out)
    return f"/uploads/{rel_path}"
