from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier, DossierPiece
from app.models.client import Client
from app.schemas.dossier import DossierCreate, DossierOut, DossierPieceOut
from app.api.auth import get_current_user

router = APIRouter()

# Checklists de pièces par matière (simplifié pour MVP)
CHECKLISTS = {
    "TRAVAIL": [
        {"order": 1, "fr": "Contrat de travail", "ar": "عقد الشغل"},
        {"order": 2, "fr": "Bulletins de paie", "ar": "أوراق الأداء"},
        {"order": 3, "fr": "Relevé CNSS", "ar": "بيان الصندوق الوطني للضمان الاجتماعي"},
        {"order": 4, "fr": "Lettre de licenciement ou PV", "ar": "رسالة الفصل أو محضر معاينة"},
        {"order": 5, "fr": "Mandat écrit signé (Loi 66.23)", "ar": "توكيل كتابي"},
    ],
    "COMMERCIAL": [
        {"order": 1, "fr": "Extrait RC Modèle 7", "ar": "السجل التجاري نموذج 7"},
        {"order": 2, "fr": "Contrat commercial / Bon de commande", "ar": "العقد التجاري أو سند الطلب"},
        {"order": 3, "fr": "Factures et bons de livraison", "ar": "الفواتير وسندات التسليم"},
        {"order": 4, "fr": "Mise en demeure + AR", "ar": "إنذار بالأداء مع الإشعار بالتوصل"},
        {"order": 5, "fr": "Mandat écrit signé", "ar": "توكيل كتابي"},
    ],
    "DEFAULT": [
        {"order": 1, "fr": "Pièce d'identité", "ar": "بطاقة التعريف"},
        {"order": 2, "fr": "Mandat écrit signé", "ar": "توكيل كتابي"},
        {"order": 3, "fr": "Documents justificatifs", "ar": "وثائق الإثبات"},
    ]
}


def generate_reference(db: Session) -> str:
    year = datetime.now().year
    count = db.query(Dossier).filter(Dossier.reference.like(f"DOS-{year}-%")).count() + 1
    return f"DOS-{year}-{count:03d}"


@router.post("/", response_model=DossierOut)
def create_dossier(dossier_in: DossierCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    client = db.query(Client).filter(Client.id == dossier_in.client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    reference = generate_reference(db)
    dossier = Dossier(
        reference=reference,
        **dossier_in.model_dump()
    )
    db.add(dossier)
    db.flush()
    
    # Générer checklist automatique
    checklist = CHECKLISTS.get(dossier_in.branch.upper(), CHECKLISTS["DEFAULT"])
    for item in checklist:
        piece = DossierPiece(
            dossier_id=dossier.id,
            piece_order=item["order"],
            title_fr=item["fr"],
            title_ar=item["ar"],
            is_mandatory=True,
            status="MANQUANT"
        )
        db.add(piece)
    
    db.commit()
    db.refresh(dossier)
    return dossier


@router.get("/", response_model=list[DossierOut])
def list_dossiers(skip: int = 0, limit: int = 50, status: str | None = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    q = db.query(Dossier)
    if status:
        q = q.filter(Dossier.status == status)
    return q.order_by(Dossier.created_at.desc()).offset(skip).limit(limit).all()


@router.get("/{dossier_id}", response_model=DossierOut)
def get_dossier(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return dossier


@router.get("/{dossier_id}/pieces", response_model=list[DossierPieceOut])
def get_pieces(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    pieces = db.query(DossierPiece).filter(DossierPiece.dossier_id == dossier_id).order_by(DossierPiece.piece_order).all()
    return pieces


@router.patch("/{dossier_id}/pieces/{piece_id}/validate")
def validate_piece(dossier_id: str, piece_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    piece = db.query(DossierPiece).filter(DossierPiece.id == piece_id, DossierPiece.dossier_id == dossier_id).first()
    if not piece:
        raise HTTPException(status_code=404, detail="Pièce introuvable")
    
    piece.status = "VALIDE"
    piece.validated_at = datetime.utcnow()
    
    # Recalcul % pièces
    all_pieces = db.query(DossierPiece).filter(DossierPiece.dossier_id == dossier_id, DossierPiece.is_mandatory == True).all()
    validated = sum(1 for p in all_pieces if p.status == "VALIDE")
    pct = int((validated / len(all_pieces)) * 100) if all_pieces else 0
    
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id).first()
    dossier.pieces_completion_pct = pct
    dossier.updated_at = datetime.utcnow()
    
    db.commit()
    return {"message": "Pièce validée", "pieces_completion_pct": pct}
