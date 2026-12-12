import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Boolean, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class HearingDeadline(Base):
    __tablename__ = "hearings_deadlines"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    dossier_id: Mapped[str] = mapped_column(String(36), ForeignKey("dossiers.id", ondelete="CASCADE"), nullable=False)
    event_type: Mapped[str] = mapped_column(String(30), nullable=False)  # AUDIENCE, DELAI_APPEL, PRESCRIPTION, RDV_CLIENT
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    event_date: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    court_room: Mapped[str | None] = mapped_column(String(50), nullable=True)
    is_critical: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    dossier = relationship("Dossier", back_populates="hearings")
