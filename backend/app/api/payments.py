from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier
from app.models.payment import PaymentReceipt, CourtExpense
from app.schemas.payment import (
    PaymentCreate, PaymentOut, CourtExpenseCreate, CourtExpenseOut, CASH_LIMIT_MAD,
)
from app.api.auth import get_current_user

router = APIRouter()


def generate_receipt_number(db: Session) -> str:
    year = datetime.now().year
    count = db.query(PaymentReceipt).filter(
        PaymentReceipt.receipt_number.like(f"REC-{year}-%")
    ).count() + 1
    return f"REC-{year}-{count:04d}"


@router.post("/", response_model=PaymentOut)
def create_payment(payment_in: PaymentCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == payment_in.dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")

    if payment_in.payment_method == "ESPECES" and payment_in.amount_mad > CASH_LIMIT_MAD:
        raise HTTPException(
            status_code=400,
            detail=f"Plafond espèces dépassé : {CASH_LIMIT_MAD} MAD maximum par paiement. Utilisez un virement ou un chèque.",
        )
    if payment_in.payment_method == "CHEQUE" and not payment_in.cheque_number:
        raise HTTPException(status_code=400, detail="Numéro de chèque requis pour un paiement par chèque")

    payment = PaymentReceipt(
        receipt_number=generate_receipt_number(db), cabinet_id=current_user.cabinet_id,
        dossier_id=payment_in.dossier_id,
        client_id=dossier.client_id,
        payment_method=payment_in.payment_method,
        amount_mad=payment_in.amount_mad,
        account_destination=payment_in.account_destination,
        cheque_number=payment_in.cheque_number,
        cheque_bank=payment_in.cheque_bank,
        cheque_due_date=payment_in.cheque_due_date,
        cheque_status=payment_in.cheque_status or ("EN_COFFRE" if payment_in.payment_method == "CHEQUE" else None),
        created_by=current_user.id,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


@router.get("/", response_model=list[PaymentOut])
def list_payments(dossier_id: str | None = None, skip: int = 0, limit: int = 100,
                  db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(PaymentReceipt).filter(PaymentReceipt.cabinet_id == current_user.cabinet_id)
    if dossier_id:
        q = q.filter(PaymentReceipt.dossier_id == dossier_id)
    return q.order_by(PaymentReceipt.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/summary")
def payments_summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    total = db.query(func.coalesce(func.sum(PaymentReceipt.amount_mad), 0)).filter(PaymentReceipt.cabinet_id == current_user.cabinet_id).scalar() or 0
    cash = db.query(func.coalesce(func.sum(PaymentReceipt.amount_mad), 0)).filter(
        PaymentReceipt.payment_method == "ESPECES", PaymentReceipt.cabinet_id == current_user.cabinet_id).scalar() or 0
    by_method = {}
    for method, amount in db.query(PaymentReceipt.payment_method,
                                   func.coalesce(func.sum(PaymentReceipt.amount_mad), 0)).filter(PaymentReceipt.cabinet_id == current_user.cabinet_id).group_by(PaymentReceipt.payment_method).all():
        by_method[method] = float(amount)
    return {"total_mad": float(total), "especes_mad": float(cash), "par_moyen": by_method}


@router.post("/expenses", response_model=CourtExpenseOut)
def create_expense(exp_in: CourtExpenseCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == exp_in.dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    expense = CourtExpense(**exp_in.model_dump(), cabinet_id=current_user.cabinet_id)
    db.add(expense)
    db.commit()
    db.refresh(expense)
    return expense


@router.get("/expenses", response_model=list[CourtExpenseOut])
def list_expenses(dossier_id: str | None = None, db: Session = Depends(get_db),
                  current_user: User = Depends(get_current_user)):
    q = db.query(CourtExpense).filter(CourtExpense.cabinet_id == current_user.cabinet_id)
    if dossier_id:
        q = q.filter(CourtExpense.dossier_id == dossier_id)
    return q.order_by(CourtExpense.expense_date.desc()).all()
