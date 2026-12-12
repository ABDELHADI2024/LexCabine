import uuid
from datetime import datetime, date
from sqlalchemy import String, DateTime, Date, Numeric, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class PaymentReceipt(Base):
    __tablename__ = "payments_receipts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    receipt_number: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)  # REC-2026-0001
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    dossier_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossiers.id"), nullable=False)
    client_id: Mapped[str] = mapped_column(String(36), ForeignKey("clients.id"), nullable=False)
    
    payment_method: Mapped[str] = mapped_column(String(20), nullable=False)  # ESPECES, CHEQUE, VIREMENT, CARPA_BARREAU
    amount_mad: Mapped[float] = mapped_column(Numeric(12, 2), nullable=False)
    account_destination: Mapped[str] = mapped_column(String(20), default="CABINET")  # CABINET, CARPA_BARREAU
    
    # Chèque specific
    cheque_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    cheque_bank: Mapped[str | None] = mapped_column(String(100), nullable=True)
    cheque_due_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    cheque_status: Mapped[str | None] = mapped_column(String(25), nullable=True)  # EN_COFFRE, REMIS_BANQUE, ENCAISSE, REJETE_IMPAYE
    cheque_scan_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    created_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    dossier = relationship("Dossier", back_populates="payments")


class CourtExpense(Base):
    __tablename__ = "court_expenses"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    dossier_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossiers.id", ondelete="CASCADE"), nullable=False)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    amount_mad: Mapped[float] = mapped_column(Numeric(10, 2), nullable=False)
    expense_date: Mapped[date] = mapped_column(Date, nullable=False)
    proof_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_billed_to_client: Mapped[bool] = mapped_column(default=False)
