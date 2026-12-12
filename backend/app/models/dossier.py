import uuid
from datetime import datetime, date
from sqlalchemy import String, DateTime, Date, Numeric, Integer, Text, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Dossier(Base):
    __tablename__ = "dossiers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    reference: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)  # DOS-2026-089
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    client_id: Mapped[str] = mapped_column(String(36), ForeignKey("clients.id"), nullable=False)
    assigned_lawyer_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    
    branch: Mapped[str] = mapped_column(String(50), nullable=False)  # TRAVAIL, COMMERCIAL, CIVIL, FAMILLE, PENAL, IMMOBILIER
    sub_category: Mapped[str] = mapped_column(String(100), nullable=False)
    client_position: Mapped[str] = mapped_column(String(20), nullable=False)  # DEMANDEUR, DEFENDEUR
    client_quality: Mapped[str | None] = mapped_column(String(100), nullable=True)
    
    adverse_name: Mapped[str] = mapped_column(String(200), nullable=False)
    adverse_cin_ice: Mapped[str | None] = mapped_column(String(50), nullable=True)
    adverse_lawyer: Mapped[str | None] = mapped_column(String(150), nullable=True)
    
    jurisdiction: Mapped[str | None] = mapped_column(String(150), nullable=True)
    rg_number: Mapped[str | None] = mapped_column(String(50), nullable=True)  # Numéro tribunal Mahakim
    
    incident_date: Mapped[date] = mapped_column(Date, nullable=False)
    claim_amount_mad: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, default=dict)
    facts_summary: Mapped[str] = mapped_column(Text, nullable=False)
    
    status: Mapped[str] = mapped_column(String(30), default="OUVERT")
    pieces_completion_pct: Mapped[int] = mapped_column(Integer, default=0)
    pleading_completion_pct: Mapped[int] = mapped_column(Integer, default=0)
    agreed_fees_mad: Mapped[float] = mapped_column(Numeric(12, 2), default=0)
    
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    client = relationship("Client", back_populates="dossiers")
    assigned_lawyer = relationship("User", back_populates="dossiers", foreign_keys=[assigned_lawyer_id])
    pieces = relationship("DossierPiece", back_populates="dossier", cascade="all, delete-orphan")
    payments = relationship("PaymentReceipt", back_populates="dossier")
    hearings = relationship("HearingDeadline", back_populates="dossier", cascade="all, delete-orphan")


class DossierPiece(Base):
    __tablename__ = "dossier_pieces"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    dossier_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossiers.id", ondelete="CASCADE"), nullable=False)
    piece_order: Mapped[int] = mapped_column(Integer, nullable=False)
    title_fr: Mapped[str] = mapped_column(String(200), nullable=False)
    title_ar: Mapped[str] = mapped_column(String(200), nullable=False)
    is_mandatory: Mapped[bool] = mapped_column(default=True)
    status: Mapped[str] = mapped_column(String(25), default="MANQUANT")  # MANQUANT, RECU_A_VERIFIER, VALIDE
    file_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    uploaded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    validated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    dossier = relationship("Dossier", back_populates="pieces")
