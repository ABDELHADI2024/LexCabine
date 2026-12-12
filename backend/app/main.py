from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from app.core.config import get_settings
from app.db.base import Base
from app.db.session import engine
from app.api import auth, clients, dossiers, dashboard, payments, hearings, rag
from app.models.document import DocumentChunk, LawChunk  # noqa: F401 - enregistre les tables RAG

settings = get_settings()

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="ERP Juridique / LegalTech pour cabinets d'avocats au Maroc - Conforme Loi 66.23, 58.25, 09-08",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
)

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
