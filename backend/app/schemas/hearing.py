from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

EVENT_TYPES = ["AUDIENCE", "DELAI_APPEL", "PRESCRIPTION", "RDV_CLIENT", "DELAI", "AUTRE"]

# Délais indicatifs en jours (à valider selon la procédure applicable)
DEADLINE_DAYS = {
    "DELAI_APPEL": 30,
    "PRESCRIPTION": 365,
}


class HearingCreate(BaseModel):
    dossier_id: str
    event_type: str = Field(..., pattern="^(AUDIENCE|DELAI_APPEL|PRESCRIPTION|RDV_CLIENT|DELAI|AUTRE)$")
    title: str
    event_date: datetime
    court_room: Optional[str] = None
    is_critical: bool = False
    notes: Optional[str] = None


class HearingOut(BaseModel):
    id: str
    dossier_id: str
    event_type: str
    title: str
    event_date: datetime
    court_room: Optional[str] = None
    is_critical: bool
    notes: Optional[str] = None

    class Config:
        from_attributes = True


class DeadlineCalcRequest(BaseModel):
    event_type: str = Field(..., pattern="^(DELAI_APPEL|PRESCRIPTION|DELAI)$")
    base_date: datetime
    days: Optional[int] = Field(None, gt=0)  # sinon délai par défaut selon le type


class DeadlineCalcResult(BaseModel):
    event_type: str
    base_date: datetime
    days_applied: int
    deadline_date: datetime
