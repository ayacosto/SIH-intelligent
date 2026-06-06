from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import date, timedelta
from .. import models, schemas
from ..database import get_db
from ..deps import require_role
from ..auth import hash_password

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.get("/dashboard")
def dashboard(user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    today = date.today()
    week_ago = today - timedelta(days=7)
    return {
        "total_users": db.query(models.User).count(),
        "total_patients": db.query(models.Patient).count(),
        "total_medecins": db.query(models.Medecin).count(),
        "total_infirmiers": db.query(models.Infirmier).count(),
        "total_services": db.query(models.Service).count(),
        "rdv_total": db.query(models.RendezVous).count(),
        "rdv_today": db.query(models.RendezVous).filter(models.RendezVous.date_rdv == today).count(),
        "rdv_planifies": db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.planifie).count(),
        "rdv_termines": db.query(models.RendezVous).filter(models.RendezVous.statut == models.RdvStatut.termine).count(),
        "candidatures_attente": db.query(models.Candidature).filter(models.Candidature.statut == models.CandidatureStatut.en_attente).count(),
        "consultations_7j": db.query(models.Consultation).filter(models.Consultation.date_consultation >= week_ago).count(),
        "hospitalisations_en_cours": db.query(models.Hospitalisation).filter(models.Hospitalisation.statut == "en_cours").count(),
    }


@router.get("/users")
def list_users(role: str | None = None, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    q = db.query(models.User)
    if role: q = q.filter(models.User.role == role)
    rows = q.order_by(models.User.created_at.desc()).all()
    return [{"id": u.id, "email": u.email, "nom": u.nom, "prenom": u.prenom,
             "role": u.role.value, "telephone": u.telephone, "actif": u.actif,
             "derniere_connexion": str(u.derniere_connexion) if u.derniere_connexion else None,
             "created_at": str(u.created_at)} for u in rows]


@router.post("/users")
def create_user(data: schemas.UserCreate, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == data.email).first():
        raise HTTPException(400, "Email déjà utilisé")
    if data.role not in ["patient", "medecin", "infirmier", "admin", "direction"]:
        raise HTTPException(400, "Rôle invalide")
    u = models.User(email=data.email, password_hash=hash_password(data.password),
                    nom=data.nom, prenom=data.prenom, telephone=data.telephone,
                    adresse=data.adresse, role=models.RoleEnum(data.role))
    db.add(u); db.flush()
    if data.role == "medecin":
        db.add(models.Medecin(user_id=u.id, specialite=data.specialite or "Médecine générale",
                              service_id=data.service_id))
    elif data.role == "patient":
        db.add(models.Patient(user_id=u.id))
    elif data.role == "infirmier":
        db.add(models.Infirmier(user_id=u.id, poste=data.poste or "Infirmier(e)",
                                service_id=data.service_id))
    db.commit()
    return {"id": u.id, "message": "Utilisateur créé"}


@router.patch("/users/{user_id}")
def update_user(user_id: int, data: schemas.UserUpdate, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u: raise HTTPException(404, "Utilisateur introuvable")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(u, k, v)
    db.commit()
    return {"message": "Mis à jour"}


@router.patch("/users/{user_id}/toggle")
def toggle_user(user_id: int, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u: raise HTTPException(404, "Utilisateur introuvable")
    u.actif = not u.actif
    db.commit()
    return {"actif": u.actif}


@router.post("/users/{user_id}/reset-password")
def reset_pwd(user_id: int, new_password: str, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u: raise HTTPException(404, "Utilisateur introuvable")
    u.password_hash = hash_password(new_password)
    db.commit()
    return {"message": "Mot de passe réinitialisé"}


@router.delete("/users/{user_id}")
def delete_user(user_id: int, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    u = db.query(models.User).filter(models.User.id == user_id).first()
    if not u: raise HTTPException(404, "Introuvable")
    db.delete(u); db.commit()
    return {"message": "Supprimé"}


@router.get("/services")
def list_services(user=Depends(require_role("admin", "direction")), db: Session = Depends(get_db)):
    rows = db.query(models.Service).all()
    out = []
    for s in rows:
        nb_med = db.query(models.Medecin).filter(models.Medecin.service_id == s.id).count()
        nb_inf = db.query(models.Infirmier).filter(models.Infirmier.service_id == s.id).count()
        nb_hosp = db.query(models.Hospitalisation).filter(
            models.Hospitalisation.service_id == s.id,
            models.Hospitalisation.statut == "en_cours").count()
        out.append({"id": s.id, "nom": s.nom, "description": s.description,
                    "etage": s.etage, "telephone": s.telephone,
                    "capacite_lits": s.capacite_lits, "nb_medecins": nb_med,
                    "nb_infirmiers": nb_inf, "occupation": nb_hosp,
                    "taux_occupation": round((nb_hosp / s.capacite_lits * 100) if s.capacite_lits else 0, 1),
                    "chef_service_id": s.chef_service_id})
    return out


@router.post("/services")
def create_service(data: schemas.ServiceIn, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    s = models.Service(**data.model_dump())
    db.add(s); db.commit(); db.refresh(s)
    return {"id": s.id, "message": "Service créé"}


@router.patch("/services/{sid}")
def update_service(sid: int, data: schemas.ServiceIn, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    s = db.query(models.Service).filter(models.Service.id == sid).first()
    if not s: raise HTTPException(404, "Introuvable")
    for k, v in data.model_dump().items():
        setattr(s, k, v)
    db.commit()
    return {"message": "Mis à jour"}


@router.delete("/services/{sid}")
def delete_service(sid: int, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    s = db.query(models.Service).filter(models.Service.id == sid).first()
    if not s: raise HTTPException(404, "Introuvable")
    db.delete(s); db.commit()
    return {"message": "Supprimé"}


@router.get("/candidatures")
def list_cand(statut: str | None = None, categorie: str | None = None,
              user=Depends(require_role("admin", "direction")), db: Session = Depends(get_db)):
    q = db.query(models.Candidature)
    if statut: q = q.filter(models.Candidature.statut == statut)
    if categorie: q = q.filter(models.Candidature.categorie == categorie)
    rows = q.order_by(models.Candidature.created_at.desc()).all()
    return [{"id": c.id, "nom": c.nom, "prenom": c.prenom, "email": c.email,
             "telephone": c.telephone, "categorie": c.categorie.value,
             "poste_souhaite": c.poste_souhaite, "specialite": c.specialite,
             "annees_experience": c.annees_experience, "lettre_motivation": c.lettre_motivation,
             "niveau_etudes": c.niveau_etudes, "diplome_principal": c.diplome_principal,
             "ville": c.ville, "statut": c.statut.value, "notes_internes": c.notes_internes,
             "created_at": str(c.created_at)} for c in rows]


@router.patch("/candidatures/{cid}")
def update_cand(cid: int, data: schemas.CandidatureUpdate,
                user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    c = db.query(models.Candidature).filter(models.Candidature.id == cid).first()
    if not c: raise HTTPException(404, "Introuvable")
    for k, v in data.model_dump(exclude_unset=True).items():
        if k == "statut" and v: setattr(c, k, models.CandidatureStatut(v))
        else: setattr(c, k, v)
    db.commit()
    return {"message": "Candidature mise à jour"}


@router.get("/patients")
def list_patients(user=Depends(require_role("admin", "direction")), db: Session = Depends(get_db)):
    rows = db.query(models.Patient).all()
    return [{"id": p.id, "nom": p.user.nom, "prenom": p.user.prenom,
             "email": p.user.email, "telephone": p.user.telephone,
             "ville": p.ville, "groupe_sanguin": p.groupe_sanguin,
             "medecin_traitant": (p.medecin_traitant.user.nom + " " + p.medecin_traitant.user.prenom) if p.medecin_traitant else None,
             "actif": p.user.actif} for p in rows]


@router.get("/hospitalisations")
def list_hosp(user=Depends(require_role("admin", "direction")), db: Session = Depends(get_db)):
    rows = db.query(models.Hospitalisation).order_by(models.Hospitalisation.date_entree.desc()).all()
    return [{"id": h.id, "patient": h.patient.user.nom + " " + h.patient.user.prenom,
             "service": h.service.nom if h.service else None,
             "chambre": h.chambre, "date_entree": str(h.date_entree),
             "date_sortie": str(h.date_sortie) if h.date_sortie else None,
             "statut": h.statut, "motif": h.motif} for h in rows]


@router.post("/hospitalisations")
def create_hosp(data: schemas.HospitalisationIn, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    h = models.Hospitalisation(**data.model_dump())
    db.add(h); db.commit(); db.refresh(h)
    return {"id": h.id, "message": "Hospitalisation créée"}


@router.get("/audit-logs")
def audit(limit: int = 100, user=Depends(require_role("admin")), db: Session = Depends(get_db)):
    rows = db.query(models.AuditLog).order_by(models.AuditLog.created_at.desc()).limit(limit).all()
    return [{"id": a.id, "action": a.action, "entite": a.entite, "entite_id": a.entite_id,
             "details": a.details, "date": str(a.created_at), "user_id": a.user_id} for a in rows]
