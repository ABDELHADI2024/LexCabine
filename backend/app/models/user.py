import uuid
from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Numeric, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False)  # ASSOCIE_ADMIN, AVOCAT_COLLAB, SECRETAIRE, COMPTABLE, CLIENT_PORTAIL
    hourly_rate_mad: Mapped[float] = mapped_column(Numeric(10, 2), default=0)
    cabinet_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("cabinets.id"), nullable=True, index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    cabinet = relationship("Cabinet", back_populates="users")
    dossiers = relationship("Dossier", back_populates="assigned_lawyer", foreign_keys="Dossier.assigned_lawyer_id")

    @property
    def cabinet_name(self):
        return self.cabinet.name if self.cabinet else None
