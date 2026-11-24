from pydantic import BaseModel, Field
from typing import Optional, Any
from datetime import datetime, date


class DossierBase(BaseModel):
    title: str
    branch: str
    sub_category: str
    client_position: str = Field(..., pattern="^(DEMANDEUR|DEFENDEUR)$")
    client_quality: Optional[str] = None
    adverse_name: str
    adverse_cin_ice: Optional[str] = None
    adverse_lawyer: Optional[str] = None
    jurisdiction: Optional[str] = None
    rg_number: Optional[str] = None
    incident_date: date
    claim_amount_mad: float = 0
    metadata_json: Optional[dict[str, Any]] = None
    facts_summary: str
    agreed_fees_mad: float = 0


class DossierCreate(DossierBase):
    client_id: str
    assigned_lawyer_id: Optional[str] = None


class DossierOut(DossierBase):
    id: str
    reference: str
    client_id: str
    assigned_lawyer_id: Optional[str] = None
    status: str
    pieces_completion_pct: int
    pleading_completion_pct: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class DossierPieceOut(BaseModel):
    id: str
    piece_order: int
    title_fr: str
    title_ar: str
    is_mandatory: bool
    status: str
    file_url: Optional[str] = None

    class Config:
        from_attributes = True
