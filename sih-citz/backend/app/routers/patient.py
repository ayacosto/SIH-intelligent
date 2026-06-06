from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import date
from .. import models, schemas
from ..database import get_db
from ..deps import require_role

router = APIRouter(prefix="/api/patient", tags=["patient"])


def _patient(db, user):
    p = db.query(models.Patient).filter(models.Patient.user_id == user.id).first()
    if not p:
        raise HTTPException(404, "Profil patient introuvable")
    return p


@router.get("/dashboard")
def dashboard(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    today = date.today()
    prochain = (db.query(models.RendezVous)
                .filter(models.RendezVous.patient_id == p.id, models.RendezVous.date_rdv >= today,
                        models.RendezVous.statut.in_([models.RdvStatut.planifie, models.RdvStatut.confirme]))
                .order_by(models.RendezVous.date_rdv, models.RendezVous.heure_rdv).first())
    derniere_consult = (db.query(models.Consultation)
                        .filter(models.Consultation.patient_id == p.id)
                        .order_by(models.Consultation.date_consultation.desc()).first())
    nb_ord = db.query(models.Ordonnance).filter(models.Ordonnance.patient_id == p.id).count()
    nb_rdv = db.query(models.RendezVous).filter(models.RendezVous.patient_id == p.id).count()
    return {
        "groupe_sanguin": p.groupe_sanguin,
        "allergies": p.allergies,
        "medecin_traitant": (p.medecin_traitant.user.nom + " " + p.medecin_traitant.user.prenom) if p.medecin_traitant else None,
        "prochain_rdv": {
            "id": prochain.id, "date": str(prochain.date_rdv), "heure": str(prochain.heure_rdv),
            "medecin": prochain.medecin.user.nom + " " + prochain.medecin.user.prenom,
            "motif": prochain.motif, "type": prochain.type_consultation,
        } if prochain else None,
        "derniere_consultation": {
            "date": str(derniere_consult.date_consultation), "diagnostic": derniere_consult.diagnostic
        } if derniere_consult else None,
        "nb_ordonnances": nb_ord,
        "nb_rdv": nb_rdv,
    }


@router.get("/rdv")
def my_rdv(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rows = db.query(models.RendezVous).filter(models.RendezVous.patient_id == p.id)\
        .order_by(models.RendezVous.date_rdv.desc()).all()
    return [{"id": r.id, "date_rdv": str(r.date_rdv), "heure_rdv": str(r.heure_rdv),
             "medecin": r.medecin.user.nom + " " + r.medecin.user.prenom,
             "specialite": r.medecin.specialite, "motif": r.motif,
             "type_consultation": r.type_consultation, "statut": r.statut.value, "notes": r.notes} for r in rows]


@router.post("/rdv")
def create_rdv(data: schemas.RdvIn, user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rdv = models.RendezVous(patient_id=p.id, medecin_id=data.medecin_id,
                            date_rdv=data.date_rdv, heure_rdv=data.heure_rdv,
                            motif=data.motif, type_consultation=data.type_consultation)
    db.add(rdv); db.commit(); db.refresh(rdv)
    db.add(models.Notification(user_id=user.id, titre="Rendez-vous créé",
                               contenu=f"Votre rendez-vous du {data.date_rdv} a été enregistré."))
    db.commit()
    return {"id": rdv.id, "message": "Rendez-vous créé"}


@router.patch("/rdv/{rdv_id}/annuler")
def annuler_rdv(rdv_id: int, user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rdv = db.query(models.RendezVous).filter(models.RendezVous.id == rdv_id, models.RendezVous.patient_id == p.id).first()
    if not rdv: raise HTTPException(404, "RDV introuvable")
    rdv.statut = models.RdvStatut.annule
    db.commit()
    return {"message": "RDV annulé"}


@router.get("/dossier")
def dossier(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    return {
        "id": p.id,
        "nom": user.nom, "prenom": user.prenom, "email": user.email, "telephone": user.telephone,
        "date_naissance": str(p.date_naissance) if p.date_naissance else None,
        "sexe": p.sexe, "groupe_sanguin": p.groupe_sanguin,
        "allergies": p.allergies, "antecedents": p.antecedents, "ville": p.ville,
        "medecin_traitant": (p.medecin_traitant.user.nom + " " + p.medecin_traitant.user.prenom) if p.medecin_traitant else None,
    }


@router.patch("/profil")
def update_profil(data: schemas.PatientProfilUpdate, user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(p, k, v)
    db.commit()
    return {"message": "Profil mis à jour"}


@router.get("/ordonnances")
def my_ord(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rows = db.query(models.Ordonnance).filter(models.Ordonnance.patient_id == p.id)\
        .order_by(models.Ordonnance.date_emission.desc()).all()
    out = []
    for o in rows:
        out.append({
            "id": o.id, "date_emission": str(o.date_emission), "notes": o.notes,
            "medecin": o.consultation.medecin.user.nom + " " + o.consultation.medecin.user.prenom,
            "medicaments": [{"medicament": m.medicament, "dosage": m.dosage,
                             "duree": m.duree, "instructions": m.instructions} for m in o.medicaments]
        })
    return out


@router.get("/historique")
def my_hist(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rows = db.query(models.HistoriqueMedical).filter(models.HistoriqueMedical.patient_id == p.id)\
        .order_by(models.HistoriqueMedical.date_evenement.desc()).all()
    return [{"id": h.id, "type": h.type_evenement.value, "titre": h.titre,
             "description": h.description, "date_evenement": str(h.date_evenement)} for h in rows]


@router.get("/consultations")
def my_consults(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    p = _patient(db, user)
    rows = db.query(models.Consultation).filter(models.Consultation.patient_id == p.id)\
        .order_by(models.Consultation.date_consultation.desc()).all()
    return [{"id": c.id, "date": str(c.date_consultation), "motif": c.motif,
             "diagnostic": c.diagnostic, "traitement": c.traitement, "compte_rendu": c.compte_rendu,
             "medecin": c.medecin.user.nom + " " + c.medecin.user.prenom} for c in rows]


@router.get("/notifications")
def notifs(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    rows = db.query(models.Notification).filter(models.Notification.user_id == user.id)\
        .order_by(models.Notification.created_at.desc()).limit(50).all()
    return [{"id": n.id, "titre": n.titre, "contenu": n.contenu, "lu": n.lu, "date": str(n.created_at)} for n in rows]


@router.post("/messages")
def send_msg(data: schemas.MessageIn, user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    msg = models.Message(expediteur_id=user.id, destinataire_id=data.destinataire_id,
                         sujet=data.sujet, contenu=data.contenu)
    db.add(msg); db.commit()
    return {"message": "Message envoyé"}


@router.get("/messages")
def list_msg(user=Depends(require_role("patient")), db: Session = Depends(get_db)):
    rows = db.query(models.Message).filter(
        (models.Message.destinataire_id == user.id) | (models.Message.expediteur_id == user.id)
    ).order_by(models.Message.created_at.desc()).all()
    return [{"id": m.id, "sujet": m.sujet, "contenu": m.contenu, "lu": m.lu,
             "date": str(m.created_at), "envoye": m.expediteur_id == user.id} for m in rows]
