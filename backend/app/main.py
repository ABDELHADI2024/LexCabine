from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import engine
from app.api import auth, clients, dossiers, dashboard, payments, hearings, rag
from app.models.document import DocumentChunk, LawChunk  # noqa: F401 - enregistre les tables RAG
from app.models.cabinet import Cabinet  # noqa: F401

settings = get_settings()

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="ERP Juridique / LegalTech pour cabinets d'avocats au Maroc - Conforme Loi 66.23, 58.25, 09-08",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
)

from fastapi import Request
from app.db.session import SessionLocal
from app.models.audit import AuditLog
from app.core.security import decode_token


@app.middleware("http")
async def audit_middleware(request: Request, call_next):
    response = await call_next(request)
    if request.method in ("POST", "PATCH", "PUT", "DELETE") and response.status_code < 400:
        try:
            auth = request.headers.get("Authorization", "")
            user_id = decode_token(auth.replace("Bearer ", "")) if auth.startswith("Bearer ") else None
            parts = [p for p in request.url.path.split("/") if p]
            # /api/v1/<entity>/<id>/...
            entity_type = parts[2] if len(parts) > 2 else "root"
            entity_id = parts[3] if len(parts) > 3 else "-"
            db = SessionLocal()
            try:
                from app.models.user import User as _U
                _u = db.query(_U).filter(_U.id == user_id).first() if user_id else None
                db.add(AuditLog(user_id=user_id, cabinet_id=_u.cabinet_id if _u else None, action=request.method, entity_type=entity_type,
                                entity_id=entity_id, ip_address=request.client.host if request.client else None))
                db.commit()
            finally:
                db.close()
        except Exception:
            pass
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/auth", tags=["Auth"])
app.include_router(clients.router, prefix=f"{settings.API_V1_STR}/clients", tags=["Clients"])
app.include_router(dossiers.router, prefix=f"{settings.API_V1_STR}/dossiers", tags=["Dossiers"])
app.include_router(dashboard.router, prefix=f"{settings.API_V1_STR}/dashboard", tags=["Dashboard"])
app.include_router(payments.router, prefix=f"{settings.API_V1_STR}/payments", tags=["Caisse"])
app.include_router(hearings.router, prefix=f"{settings.API_V1_STR}/hearings", tags=["Agenda"])
app.include_router(rag.router, prefix=f"{settings.API_V1_STR}/rag", tags=["RAG"])


UPLOAD_DIR = Path(__file__).resolve().parents[1] / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/")
def root():
    return {
        "message": "LexCabinet.ma API",
        "version": settings.VERSION,
        "docs": "/docs",
        "status": "running"
    }


@app.get("/health")
def health():
    return {"status": "ok"}
