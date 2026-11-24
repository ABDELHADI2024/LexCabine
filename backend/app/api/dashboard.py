from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier
from app.models.client import Client
from app.models.payment import PaymentReceipt
from app.api.auth import get_current_user

router = APIRouter()


@router.get("/kpis")
def get_kpis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    total_dossiers = db.query(Dossier).count()
    active_dossiers = db.query(Dossier).filter(Dossier.status.in_(["OUVERT", "EN_COURS", "MISE_EN_ETAT"])).count()
    incomplete = db.query(Dossier).filter(Dossier.pieces_completion_pct < 100).count()
    total_clients = db.query(Client).count()
    
    total_cash = db.query(func.coalesce(func.sum(PaymentReceipt.amount_mad), 0)).filter(
        PaymentReceipt.payment_method == "ESPECES"
    ).scalar() or 0
    
    return {
        "dossiers_total": total_dossiers,
        "dossiers_actifs": active_dossiers,
        "dossiers_incomplets": incomplete,
        "clients_total": total_clients,
        "solde_caisse_especes": float(total_cash),
    }
