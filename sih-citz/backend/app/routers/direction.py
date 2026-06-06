from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from datetime import date, timedelta
from .. import models
from ..database import get_db
from ..deps import require_role

router = APIRouter(prefix="/api/direction", tags=["direction"])


@router.get("/dashboard")
def dashboard(user=Depends(require_role("direction", "admin")), db: Session = Depends(get_db)):
    today = date.today()
    week_ago = today - timedelta(days=7)
    month_ago = today - timedelta(days=30)
    services = db.query(models.Service).all()
    total_lits = sum(s.capacite_lits for s in services) or 1
    occupation = db.query(models.Hospitalisation).filter(models.Hospitalisation.statut == "en_cours").count()
    rdv_honores = db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.termine).count()
    rdv_annules = db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.annule).count()
    rdv_total = db.query(models.RendezVous).count() or 1
    return {
        "kpi": {
            "taux_occupation_lits": round(occupation / total_lits * 100, 1),
            "consultations_jour": db.query(models.Consultation).filter(models.Consultation.date_consultation >= today).count(),
            "consultations_7j": db.query(models.Consultation).filter(models.Consultation.date_consultation >= week_ago).count(),
            "consultations_30j": db.query(models.Consultation).filter(models.Consultation.date_consultation >= month_ago).count(),
            "nouveaux_patients_7j": db.query(models.Patient).join(models.User).filter(models.User.created_at >= week_ago).count(),
            "rdv_jour": db.query(models.RendezVous).filter(models.RendezVous.date_rdv == today).count(),
            "taux_rdv_honores": round(rdv_honores / rdv_total * 100, 1),
            "taux_rdv_annules": round(rdv_annules / rdv_total * 100, 1),
            "hospitalisations_en_cours": occupation,
            "candidatures_pipeline": db.query(models.Candidature).filter(
                models.Candidature.statut.in_([models.CandidatureStatut.en_attente, models.CandidatureStatut.en_cours])).count(),
        },
        "effectifs": {
            "medecins": db.query(models.Medecin).count(),
            "infirmiers": db.query(models.Infirmier).count(),
            "patients": db.query(models.Patient).count(),
            "admin": db.query(models.User).filter(models.User.role == models.RoleEnum.admin).count(),
        }
    }


@router.get("/statistiques/services")
def stats_services(user=Depends(require_role("direction", "admin")), db: Session = Depends(get_db)):
    services = db.query(models.Service).all()
    out = []
    for s in services:
        nb_pat = db.query(models.Hospitalisation).filter(
            models.Hospitalisation.service_id == s.id,
            models.Hospitalisation.statut == "en_cours").count()
        nb_consult = db.query(models.Consultation).join(models.Medecin, models.Consultation.medecin_id == models.Medecin.id)\
            .filter(models.Medecin.service_id == s.id).count()
        out.append({
            "id": s.id, "nom": s.nom, "capacite": s.capacite_lits,
            "patients_hospitalises": nb_pat,
            "taux_occupation": round((nb_pat / s.capacite_lits * 100) if s.capacite_lits else 0, 1),
            "nb_consultations": nb_consult,
            "nb_medecins": db.query(models.Medecin).filter(models.Medecin.service_id == s.id).count(),
            "nb_infirmiers": db.query(models.Infirmier).filter(models.Infirmier.service_id == s.id).count(),
        })
    return out


@router.get("/statistiques/journalieres")
def stats_jour(jours: int = 14, user=Depends(require_role("direction", "admin")), db: Session = Depends(get_db)):
    today = date.today()
    out = []
    for i in range(jours - 1, -1, -1):
        d = today - timedelta(days=i)
        out.append({
            "date": str(d),
            "consultations": db.query(models.Consultation).filter(
                func.date(models.Consultation.date_consultation) == d).count(),
            "rdv": db.query(models.RendezVous).filter(models.RendezVous.date_rdv == d).count(),
            "nouveaux_patients": db.query(models.Patient).join(models.User).filter(
                func.date(models.User.created_at) == d).count(),
            "hospitalisations": db.query(models.Hospitalisation).filter(
                models.Hospitalisation.date_entree == d).count(),
        })
    return out


@router.get("/rh/medecins")
def rh_medecins(user=Depends(require_role("direction", "admin")), db: Session = Depends(get_db)):
    meds = db.query(models.Medecin).all()
    out = []
    for m in meds:
        nb_consult = db.query(models.Consultation).filter(models.Consultation.medecin_id == m.id).count()
        nb_rdv = db.query(models.RendezVous).filter(models.RendezVous.medecin_id == m.id).count()
        out.append({
            "id": m.id, "nom": m.user.nom, "prenom": m.user.prenom,
            "specialite": m.specialite, "service": m.service.nom if m.service else None,
            "disponible": m.disponible, "nb_consultations": nb_consult, "nb_rdv": nb_rdv,
            "actif": m.user.actif
        })
    return out


@router.get("/qualite")
def qualite(user=Depends(require_role("direction", "admin")), db: Session = Depends(get_db)):
    rdv_honores = db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.termine).count()
    rdv_annules = db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.annule).count()
    rdv_total = db.query(models.RendezVous).count() or 1
    finished_hosp = db.query(models.Hospitalisation).filter(models.Hospitalisation.date_sortie.isnot(None)).all()
    durees = [(h.date_sortie - h.date_entree).days for h in finished_hosp if h.date_sortie and h.date_entree]
    return {
        "taux_rdv_honores": round(rdv_honores / rdv_total * 100, 1),
        "taux_rdv_annules": round(rdv_annules / rdv_total * 100, 1),
        "duree_moyenne_hospitalisation": round(sum(durees) / len(durees), 1) if durees else 0,
        "satisfaction_moyenne": 4.3,
    }
