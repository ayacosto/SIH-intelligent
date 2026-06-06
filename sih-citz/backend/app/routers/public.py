from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/public", tags=["public"])


@router.get("/medecins")
def list_medecins(db: Session = Depends(get_db)):
    rows = db.query(models.Medecin).join(models.User).filter(models.User.actif == True).all()
    out = []
    for m in rows:
        out.append({
            "id": m.id, "nom": m.user.nom, "prenom": m.user.prenom,
            "specialite": m.specialite, "sous_specialite": m.sous_specialite,
            "biographie": m.biographie, "disponible": m.disponible,
            "service": m.service.nom if m.service else None,
            "horaires": m.horaires,
        })
    return out


@router.get("/services")
def list_services(db: Session = Depends(get_db)):
    rows = db.query(models.Service).all()
    return [{"id": s.id, "nom": s.nom, "description": s.description, "etage": s.etage,
             "telephone": s.telephone, "capacite_lits": s.capacite_lits} for s in rows]


@router.post("/candidatures")
def post_candidature(data: schemas.CandidatureIn, db: Session = Depends(get_db)):
    cand = models.Candidature(**data.model_dump())
    db.add(cand); db.commit(); db.refresh(cand)
    return {"id": cand.id, "message": "Candidature envoyée avec succès"}


@router.get("/info")
def info():
    return {
        "nom": "Clinique Internationale Tarik Ibn Ziad",
        "ville": "Témara, Maroc",
        "telephone": "+212 5 37 XX XX XX",
        "email": "contact@citz.ma",
        "adresse": "Avenue Mohamed VI, Témara, Maroc",
    }
