from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, date

CASH_LIMIT_MAD = 10000


class PaymentCreate(BaseModel):
    dossier_id: str
    payment_method: str = Field(..., pattern="^(ESPECES|CHEQUE|VIREMENT|CARPA_BARREAU)$")
    amount_mad: float = Field(..., gt=0)
    account_destination: str = Field("CABINET", pattern="^(CABINET|CARPA_BARREAU)$")
    cheque_number: Optional[str] = None
    cheque_bank: Optional[str] = None
    cheque_due_date: Optional[date] = None
    cheque_status: Optional[str] = Field(None, pattern="^(EN_COFFRE|REMIS_BANQUE|ENCAISSE|REJETE_IMPAYE)$")


class PaymentOut(BaseModel):
    id: str
    receipt_number: str
    dossier_id: str
    client_id: str
    payment_method: str
    amount_mad: float
    account_destination: str
    cheque_number: Optional[str] = None
    cheque_bank: Optional[str] = None
    cheque_due_date: Optional[date] = None
    cheque_status: Optional[str] = None
    created_by: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class CourtExpenseCreate(BaseModel):
    dossier_id: str
    description: str
    amount_mad: float = Field(..., gt=0)
    expense_date: date
    proof_url: Optional[str] = None
    is_billed_to_client: bool = False


class CourtExpenseOut(BaseModel):
    id: str
    dossier_id: str
    description: str
    amount_mad: float
    expense_date: date
    proof_url: Optional[str] = None
    is_billed_to_client: bool

    class Config:
        from_attributes = True
