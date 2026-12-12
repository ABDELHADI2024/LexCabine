from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.models.user import User
from app.models.client import Client
from app.models.dossier import Dossier
from app.schemas.client import ClientCreate, ClientOut, ClientUpdate, ConflictCheckResult
from app.api.auth import get_current_user

router = APIRouter()


@router.post("/check-conflict", response_model=ConflictCheckResult)
def check_conflict(cin_or_ice: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Détection automatique de conflit d'intérêts (CIN / ICE)."""
    # Check existing clients
    client = db.query(Client).filter(Client.cin_or_ice == cin_or_ice).first()
    conflicting = []
    
    if client:
        dossiers = db.query(Dossier).filter(Dossier.client_id == client.id).all()
        conflicting = [d.reference for d in dossiers]
    
    # Also check adverse parties
    adverse_dossiers = db.query(Dossier).filter(Dossier.adverse_cin_ice == cin_or_ice).all()
    for d in adverse_dossiers:
        if d.reference not in conflicting:
            conflicting.append(d.reference)
    
    if conflicting:
        return ConflictCheckResult(
            has_conflict=True,
            message=f"Conflit d'intérêts détecté ! Cette personne apparaît dans {len(conflicting)} dossier(s).",
            conflicting_dossiers=conflicting
        )
    return ConflictCheckResult(has_conflict=False, message="Aucun conflit détecté.")


@router.post("/", response_model=ClientOut)
def create_client(client_in: ClientCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    existing = db.query(Client).filter(Client.cin_or_ice == client_in.cin_or_ice).first()
    if existing:
        raise HTTPException(status_code=400, detail="Un client avec ce CIN/ICE existe déjà")
    
    client = Client(**client_in.model_dump())
    db.add(client)
    db.commit()
    db.refresh(client)
    return client


@router.get("/", response_model=list[ClientOut])
def list_clients(skip: int = 0, limit: int = 50, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Client).offset(skip).limit(limit).all()


@router.patch("/{client_id}", response_model=ClientOut)
def update_client(client_id: str, client_in: ClientUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    data = client_in.model_dump(exclude_unset=True)
    if "cin_or_ice" in data and data["cin_or_ice"] != client.cin_or_ice:
        existing = db.query(Client).filter(Client.cin_or_ice == data["cin_or_ice"]).first()
        if existing:
            raise HTTPException(status_code=400, detail="Un client avec ce CIN/ICE existe deja")
    for k, v in data.items():
        setattr(client, k, v)
    db.commit()
    db.refresh(client)
    return client


@router.get("/{client_id}", response_model=ClientOut)
def get_client(client_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    return client
