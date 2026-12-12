from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier
from app.models.hearing import HearingDeadline
from app.schemas.hearing import (
    HearingCreate, HearingOut, DeadlineCalcRequest, DeadlineCalcResult, DEADLINE_DAYS,
)
from app.api.auth import get_current_user

router = APIRouter()


@router.post("/calculate-deadline", response_model=DeadlineCalcResult)
def calculate_deadline(req: DeadlineCalcRequest, current_user: User = Depends(get_current_user)):
    days = req.days or DEADLINE_DAYS.get(req.event_type, 30)
    return DeadlineCalcResult(
        event_type=req.event_type,
        base_date=req.base_date,
        days_applied=days,
        deadline_date=req.base_date + timedelta(days=days),
    )


@router.post("/", response_model=HearingOut)
def create_hearing(h_in: HearingCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == h_in.dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    hearing = HearingDeadline(**h_in.model_dump(), cabinet_id=current_user.cabinet_id)
    db.add(hearing)
    db.commit()
    db.refresh(hearing)
    return hearing


@router.get("/", response_model=list[HearingOut])
def list_hearings(dossier_id: str | None = None, upcoming_days: int | None = None,
                  db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(HearingDeadline).filter(HearingDeadline.cabinet_id == current_user.cabinet_id)
    if dossier_id:
        q = q.filter(HearingDeadline.dossier_id == dossier_id)
    if upcoming_days is not None:
        now = datetime.utcnow()
        q = q.filter(HearingDeadline.event_date >= now,
                     HearingDeadline.event_date <= now + timedelta(days=upcoming_days))
    return q.order_by(HearingDeadline.event_date.asc()).all()


@router.delete("/{hearing_id}")
def delete_hearing(hearing_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    hearing = db.query(HearingDeadline).filter(HearingDeadline.id == hearing_id, HearingDeadline.cabinet_id == current_user.cabinet_id).first()
    if not hearing:
        raise HTTPException(status_code=404, detail="Échéance introuvable")
    db.delete(hearing)
    db.commit()
    return {"message": "Échéance supprimée"}
