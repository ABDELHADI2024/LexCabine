import re
import shutil
from pathlib import Path
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session
from datetime import datetime
from app.db.session import get_db
from app.models.user import User
from app.models.dossier import Dossier, DossierPiece
from app.models.client import Client
from app.schemas.dossier import DossierCreate, DossierOut, DossierPieceOut, DossierUpdate

UPLOAD_ROOT = Path(__file__).resolve().parents[2] / "uploads"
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


def generate_reference(db: Session, cabinet_id=None) -> str:
    year = datetime.now().year
    count = db.query(Dossier).filter(Dossier.reference.like(f"DOS-{year}-%"), Dossier.cabinet_id == cabinet_id).count() + 1
    return f"DOS-{year}-{count:03d}"


@router.post("/", response_model=DossierOut)
def create_dossier(dossier_in: DossierCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    client = db.query(Client).filter(Client.id == dossier_in.client_id, Client.cabinet_id == current_user.cabinet_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Client introuvable")
    
    reference = generate_reference(db, current_user.cabinet_id)
    dossier = Dossier(
        reference=reference,
        cabinet_id=current_user.cabinet_id,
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
    q = db.query(Dossier).filter(Dossier.cabinet_id == current_user.cabinet_id)
    if status:
        q = q.filter(Dossier.status == status)
    return q.order_by(Dossier.created_at.desc()).offset(skip).limit(limit).all()


@router.patch("/{dossier_id}", response_model=DossierOut)
def update_dossier(dossier_id: str, dossier_in: DossierUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    for k, v in dossier_in.model_dump(exclude_unset=True).items():
        setattr(dossier, k, v)
    dossier.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(dossier)
    return dossier


@router.post("/{dossier_id}/pieces/{piece_id}/upload", response_model=DossierPieceOut)
async def upload_piece(dossier_id: str, piece_id: str, file: UploadFile = File(...), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    piece = db.query(DossierPiece).filter(DossierPiece.id == piece_id, DossierPiece.dossier_id == dossier_id).first()
    if not piece:
        raise HTTPException(status_code=404, detail="Piece introuvable")
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", file.filename or "piece")
    dest_dir = UPLOAD_ROOT / dossier_id
    dest_dir.mkdir(parents=True, exist_ok=True)
    dest = dest_dir / f"{piece_id}_{safe_name}"
    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)
    piece.file_url = f"/uploads/{dossier_id}/{dest.name}"
    piece.status = "RECU_A_VERIFIER"
    piece.uploaded_at = datetime.utcnow()
    db.commit()
    db.refresh(piece)
    return piece


@router.delete("/{dossier_id}")
def delete_dossier(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    from app.models.document import DocumentChunk
    from app.models.payment import PaymentReceipt, CourtExpense
    from app.models.hearing import HearingDeadline
    db.query(DocumentChunk).filter(DocumentChunk.dossier_id == dossier_id).delete()
    db.query(PaymentReceipt).filter(PaymentReceipt.dossier_id == dossier_id).delete()
    db.query(CourtExpense).filter(CourtExpense.dossier_id == dossier_id).delete()
    db.query(HearingDeadline).filter(HearingDeadline.dossier_id == dossier_id).delete()
    db.query(DossierPiece).filter(DossierPiece.dossier_id == dossier_id).delete()
    db.delete(dossier)
    db.commit()
    return {"message": "Dossier supprimé"}


@router.get("/{dossier_id}", response_model=DossierOut)
def get_dossier(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not dossier:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
    return dossier


@router.get("/{dossier_id}/pieces", response_model=list[DossierPieceOut])
def get_pieces(dossier_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    _d = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    if not _d:
        raise HTTPException(status_code=404, detail="Dossier introuvable")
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
    
    dossier = db.query(Dossier).filter(Dossier.id == dossier_id, Dossier.cabinet_id == current_user.cabinet_id).first()
    dossier.pieces_completion_pct = pct
    dossier.updated_at = datetime.utcnow()
    
    db.commit()
    return {"message": "Pièce validée", "pieces_completion_pct": pct}
