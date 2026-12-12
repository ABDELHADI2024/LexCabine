import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Text, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class Client(Base):
    __tablename__ = "clients"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    client_type: Mapped[str] = mapped_column(String(20), nullable=False)  # PARTICULIER, ENTREPRISE
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    cin_or_ice: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    phone_whatsapp: Mapped[str] = mapped_column(String(30), nullable=False)
    email: Mapped[str | None] = mapped_column(String(150), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    kyc_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    kyc_document_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    __table_args__ = (UniqueConstraint("cabinet_id", "cin_or_ice", name="uq_cabinet_cin"),)

    dossiers = relationship("Dossier", back_populates="client")
