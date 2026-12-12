import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Integer, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class DocumentChunk(Base):
    """Un paragraphe extrait d'une pièce de dossier, prêt pour la recherche RAG."""
    __tablename__ = "document_chunks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    dossier_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossiers.id", ondelete="CASCADE"), nullable=False, index=True)
    piece_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossier_pieces.id", ondelete="CASCADE"), nullable=False, index=True)
    piece_title: Mapped[str] = mapped_column(String(200), nullable=False)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    embedding: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON liste de floats
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    dossier = relationship("Dossier")


class LawChunk(Base):
    """Un paragraphe d'un texte de loi de la bibliothèque juridique (RAG global)."""
    __tablename__ = "law_chunks"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    law_title: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    chunk_index: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    embedding: Mapped[str | None] = mapped_column(Text, nullable=True)  # JSON liste de floats
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
