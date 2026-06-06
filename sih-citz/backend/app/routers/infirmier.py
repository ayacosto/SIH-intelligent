from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import date, datetime
from .. import models, schemas
from ..database import get_db
from ..deps import require_role

router = APIRouter(prefix="/api/infirmier", tags=["infirmier"])


def _inf(db, user):
    i = db.query(models.Infirmier).filter(models.Infirmier.user_id == user.id).first()
    if not i: raise HTTPException(404, "Profil infirmier introuvable")
    return i


@router.get("/dashboard")
def dashboard(user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    service_id = i.service_id
    hosp_q = db.query(models.Hospitalisation).filter(models.Hospitalisation.statut == "en_cours")
    if service_id:
        hosp_q = hosp_q.filter(models.Hospitalisation.service_id == service_id)
    hosps = hosp_q.all()
    soins_today = db.query(models.Soin).filter(
        models.Soin.infirmier_id == i.id,
        models.Soin.statut == "planifie"
    ).count()
    capacite = i.service.capacite_lits if i.service else 0
    return {
        "service": i.service.nom if i.service else None,
        "patients_hospitalises": len(hosps),
        "capacite_lits": capacite,
        "taux_occupation": round((len(hosps) / capacite * 100) if capacite else 0, 1),
        "soins_a_realiser": soins_today,
    }


@router.get("/patients")
def patients(user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    q = db.query(models.Hospitalisation).filter(models.Hospitalisation.statut == "en_cours")
    if i.service_id:
        q = q.filter(models.Hospitalisation.service_id == i.service_id)
    rows = q.all()
    return [{"hospitalisation_id": h.id, "patient_id": h.patient_id,
             "nom": h.patient.user.nom, "prenom": h.patient.user.prenom,
             "chambre": h.chambre, "date_entree": str(h.date_entree),
             "motif": h.motif, "groupe_sanguin": h.patient.groupe_sanguin,
             "allergies": h.patient.allergies,
             "medecin": (h.medecin.user.nom + " " + h.medecin.user.prenom) if h.medecin else None}
            for h in rows]


@router.post("/constantes")
def add_constante(data: schemas.ConstanteIn, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    c = models.ConstanteVitale(infirmier_id=i.id, **data.model_dump())
    db.add(c); db.commit(); db.refresh(c)
    return {"id": c.id, "message": "Constantes enregistrées"}


@router.get("/constantes/{patient_id}")
def list_constantes(patient_id: int, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    rows = db.query(models.ConstanteVitale).filter(models.ConstanteVitale.patient_id == patient_id)\
        .order_by(models.ConstanteVitale.date_mesure.desc()).limit(50).all()
    return [{"id": c.id, "tension": c.tension_arterielle, "temperature": c.temperature,
             "poids": c.poids, "pouls": c.pouls, "saturation": c.saturation,
             "notes": c.notes, "date": str(c.date_mesure)} for c in rows]


@router.post("/transmissions")
def add_trans(data: schemas.TransmissionIn, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    t = models.Transmission(infirmier_id=i.id, **data.model_dump())
    db.add(t); db.commit(); db.refresh(t)
    return {"id": t.id, "message": "Transmission enregistrée"}


@router.get("/transmissions/{patient_id}")
def list_trans(patient_id: int, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    rows = db.query(models.Transmission).filter(models.Transmission.patient_id == patient_id)\
        .order_by(models.Transmission.date_transmission.desc()).all()
    return [{"id": t.id, "contenu": t.contenu, "date": str(t.date_transmission),
             "infirmier": (t.infirmier.user.nom + " " + t.infirmier.user.prenom) if t.infirmier else None}
            for t in rows]


@router.post("/soins")
def add_soin(data: schemas.SoinIn, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    s = models.Soin(infirmier_id=i.id, **data.model_dump())
    db.add(s); db.commit(); db.refresh(s)
    return {"id": s.id, "message": "Soin planifié"}


@router.get("/soins")
def list_soins(user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    rows = db.query(models.Soin).filter(models.Soin.infirmier_id == i.id)\
        .order_by(models.Soin.date_planifiee.desc()).all()
    return [{"id": s.id, "patient_id": s.patient_id,
             "patient": s.patient.user.nom + " " + s.patient.user.prenom,
             "libelle": s.libelle, "description": s.description,
             "date_planifiee": str(s.date_planifiee),
             "date_realisee": str(s.date_realisee) if s.date_realisee else None,
             "statut": s.statut} for s in rows]


@router.patch("/soins/{soin_id}/realise")
def mark_soin(soin_id: int, user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    s = db.query(models.Soin).filter(models.Soin.id == soin_id).first()
    if not s: raise HTTPException(404, "Soin introuvable")
    s.statut = "realise"; s.date_realisee = datetime.utcnow()
    db.commit()
    return {"message": "Soin marqué comme réalisé"}


@router.get("/profil")
def profil(user=Depends(require_role("infirmier")), db: Session = Depends(get_db)):
    i = _inf(db, user)
    return {"id": i.id, "poste": i.poste, "qualifications": i.qualifications,
            "service": i.service.nom if i.service else None}
