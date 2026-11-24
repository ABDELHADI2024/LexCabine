from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class ClientBase(BaseModel):
    client_type: str = Field(..., pattern="^(PARTICULIER|ENTREPRISE)$")
    full_name: str
    cin_or_ice: str
    phone_whatsapp: str
    email: Optional[str] = None
    address: Optional[str] = None


class ClientCreate(ClientBase):
    pass


class ClientOut(ClientBase):
    id: str
    kyc_verified: bool
    kyc_document_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ConflictCheckResult(BaseModel):
    has_conflict: bool
    message: str
    conflicting_dossiers: list[str] = []
