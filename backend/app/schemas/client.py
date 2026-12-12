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


class ClientUpdate(BaseModel):
    client_type: Optional[str] = Field(None, pattern="^(PARTICULIER|ENTREPRISE)$")
    full_name: Optional[str] = None
    cin_or_ice: Optional[str] = None
    phone_whatsapp: Optional[str] = None
    email: Optional[str] = None
    address: Optional[str] = None
    kyc_verified: Optional[bool] = None
    kyc_document_url: Optional[str] = None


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
