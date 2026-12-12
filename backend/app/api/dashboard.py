from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier
from app.models.client import Client
from app.models.payment import PaymentReceipt
from app.api.auth import get_current_user
from app.models.audit import AuditLog

router = APIRouter()


@router.get("/kpis")
def get_kpis(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    total_dossiers = db.query(Dossier).filter(Dossier.cabinet_id == current_user.cabinet_id, Dossier.cabinet_id == current_user.cabinet_id).count()
    active_dossiers = db.query(Dossier).filter(Dossier.status.in_(["OUVERT", "EN_COURS", "MISE_EN_ETAT"]), Dossier.cabinet_id == current_user.cabinet_id).count()
    incomplete = db.query(Dossier).filter(Dossier.pieces_completion_pct < 100, Dossier.cabinet_id == current_user.cabinet_id).count()
    total_clients = db.query(Client).filter(Client.cabinet_id == current_user.cabinet_id, Client.cabinet_id == current_user.cabinet_id).count()
    
    total_cash = db.query(func.coalesce(func.sum(PaymentReceipt.amount_mad), 0)).filter(
        PaymentReceipt.payment_method == "ESPECES", PaymentReceipt.cabinet_id == current_user.cabinet_id
    ).scalar() or 0
    
    return {
        "dossiers_total": total_dossiers,
        "dossiers_actifs": active_dossiers,
        "dossiers_incomplets": incomplete,
        "clients_total": total_clients,
        "solde_caisse_especes": float(total_cash),
    }


@router.get("/search")
def global_search(q: str = "", db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = q.strip()
    if len(q) < 2:
        return {"clients": [], "dossiers": []}
    like = f"%{q}%"
    clients = db.query(Client).filter(
        Client.cabinet_id == current_user.cabinet_id,
        (Client.full_name.ilike(like)) | (Client.cin_or_ice.ilike(like)) | (Client.phone_whatsapp.ilike(like))
    ).limit(8).all()
    dossiers = db.query(Dossier).filter(
        Dossier.cabinet_id == current_user.cabinet_id,
        (Dossier.reference.ilike(like)) | (Dossier.title.ilike(like)) | (Dossier.adverse_name.ilike(like))
    ).limit(8).all()
    return {
        "clients": [{"id": c.id, "full_name": c.full_name, "cin_or_ice": c.cin_or_ice} for c in clients],
        "dossiers": [{"id": d.id, "reference": d.reference, "title": d.title, "status": d.status} for d in dossiers],
    }


@router.get("/audit-logs")
def list_audit_logs(limit: int = 100, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    rows = db.query(AuditLog).filter(AuditLog.cabinet_id == current_user.cabinet_id).order_by(AuditLog.created_at.desc()).limit(limit).all()
    out = []
    for r in rows:
        user = db.query(User).filter(User.id == r.user_id).first() if r.user_id else None
        out.append({
            "id": r.id, "user_email": user.email if user else r.user_id,
            "action": r.action, "entity_type": r.entity_type, "entity_id": r.entity_id,
            "ip_address": r.ip_address, "created_at": str(r.created_at),
        })
    return out
