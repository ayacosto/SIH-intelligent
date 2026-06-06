import sys
import os
import time
import json as _json
import requests as _requests
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import or_
from datetime import date, timedelta
from .. import models, schemas
from ..database import get_db
from ..deps import require_role
from ..auth import hash_password

# ── MedBrain path setup ───────────────────────────────────────────────────────
_MEDBRAIN_ROOT  = Path(__file__).resolve().parent.parent.parent.parent / "MedBrain"
_MEDBRAIN_TESTS = _MEDBRAIN_ROOT / "tests"

for _p in (str(_MEDBRAIN_TESTS), str(_MEDBRAIN_ROOT)):
    if _p not in sys.path:
        sys.path.insert(0, _p)

# ── Lab / vital / correlator (local, no external deps) ───────────────────────
try:
    from lab_checker import check_labs
    from vitals_checker import check_vitals
    from vitals_lab_correlator import correlate_alerts
    _MEDBRAIN_OK = True
except ImportError:
    _MEDBRAIN_OK = False

# ── Prescription checker (Groq + FDA APIs) ───────────────────────────────────
try:
    from dotenv import load_dotenv as _load_dotenv
    _load_dotenv(_MEDBRAIN_ROOT / ".env")          # sets GROQ_API_KEY in os.environ
    from prescription_checker_v2 import (
        fetch_all_meds_parallel  as _rx_fetch_meds,
        build_patient_context    as _rx_patient_context,
        build_single_med_prompt  as _rx_single_prompt,
        build_summary_prompt     as _rx_summary_prompt,
        call_groq                as _rx_call_groq,
        calculate_age            as _rx_age,
        get_active_medications   as _rx_active_meds,
    )
    _PRESCRIPTION_OK = True
except Exception:
    _PRESCRIPTION_OK = False

router = APIRouter(prefix="/api/medecin", tags=["medecin"])

_MEDBRAIN_JSON = _MEDBRAIN_ROOT / "tests" / "test_patient.json"


def _sync_medbrain_json(patient_id: int, db: Session) -> None:
    """Upsert one patient into MedBrain test_patient.json (silent on failure)."""
    try:
        p = db.query(models.Patient).filter(models.Patient.id == patient_id).first()
        if not p:
            return
        entry = {
            "patient_id": p.medbrain_id or f"MB-{p.id:05d}",
            "name": p.user.prenom + " " + p.user.nom,
            "birthDate": str(p.date_naissance) if p.date_naissance else None,
            "gender": "male" if p.sexe in ("M", "male") else "female",
            "deceasedDateTime": None,
            "conditions": [
                {"name": c.name, "clinical_status": c.clinical_status,
                 "onset_date": str(c.onset_date) if c.onset_date else None}
                for c in p.conditions
            ],
            "medications": [
                {"name": m.name, "code": m.code or "", "status": m.status,
                 "dosage_text": m.dosage_text or ""}
                for m in p.medications
            ],
            "allergies": [
                {"name": a.name, "criticality": a.criticality,
                 "reactions": [r.reaction for r in a.reactions]}
                for a in p.structured_allergies
            ],
            "observations": [
                {"name": o.name, "value": o.value, "unit": o.unit or "",
                 "effective_date": str(o.effective_date) if o.effective_date else None,
                 "categories": [o.category]}
                for o in p.observations
            ],
            "procedures": [], "encounters": [], "immunizations": [],
            "devices": [], "diagnostic_reports": [], "imaging_studies": [], "clinical_notes": [],
        }

        profiles: list = []
        if _MEDBRAIN_JSON.exists():
            try:
                import json as _j
                profiles = _j.loads(_MEDBRAIN_JSON.read_text(encoding="utf-8"))
            except Exception:
                profiles = []

        updated = False
        for i, prof in enumerate(profiles):
            if prof.get("patient_id") == entry["patient_id"]:
                profiles[i] = entry
                updated = True
                break
        if not updated:
            profiles.append(entry)

        import json as _j
        _MEDBRAIN_JSON.write_text(_j.dumps(profiles, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as exc:
        print(f"⚠  MedBrain JSON sync failed for patient {patient_id}: {exc}")


def _med(db, user):
    m = db.query(models.Medecin).filter(models.Medecin.user_id == user.id).first()
    if not m:
        raise HTTPException(404, "Profil médecin introuvable")
    return m


@router.get("/dashboard")
def dashboard(user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    today = date.today()
    rdv_today = db.query(models.RendezVous).filter(
        models.RendezVous.medecin_id == m.id, models.RendezVous.date_rdv == today).count()
    consult_today = db.query(models.Consultation).filter(
        models.Consultation.medecin_id == m.id,
        models.Consultation.date_consultation >= today,
        models.Consultation.date_consultation < today + timedelta(days=1)).count()
    _rdv_pat_ids = {pid for (pid,) in db.query(models.RendezVous.patient_id)
                   .filter(models.RendezVous.medecin_id == m.id).distinct()}
    _traitant_ids = {p.id for p in db.query(models.Patient)
                     .filter(models.Patient.medecin_traitant_id == m.id).all()}
    nb_patients = len(_rdv_pat_ids | _traitant_ids)
    nb_consult_total = db.query(models.Consultation).filter(models.Consultation.medecin_id == m.id).count()
    prochains = (db.query(models.RendezVous)
                 .filter(models.RendezVous.medecin_id == m.id, models.RendezVous.date_rdv >= today,
                         models.RendezVous.statut != models.RdvStatut.annule)
                 .order_by(models.RendezVous.date_rdv, models.RendezVous.heure_rdv).limit(8).all())
    return {
        "rdv_aujourd_hui": rdv_today,
        "consultations_aujourd_hui": consult_today,
        "nb_patients": nb_patients,
        "nb_consultations_total": nb_consult_total,
        "prochains_rdv": [{
            "id": r.id, "date": str(r.date_rdv), "heure": str(r.heure_rdv)[:5],
            "patient_id": r.patient_id,
            "patient": r.patient.user.nom + " " + r.patient.user.prenom,
            "motif": r.motif, "statut": r.statut.value
        } for r in prochains]
    }


@router.get("/rdv")
def list_rdv(statut: str | None = None, patient_id: int | None = None, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    q = db.query(models.RendezVous).filter(models.RendezVous.medecin_id == m.id)
    if statut:
        q = q.filter(models.RendezVous.statut == statut)
    if patient_id:
        q = q.filter(models.RendezVous.patient_id == patient_id)
    rows = q.order_by(models.RendezVous.date_rdv.desc(), models.RendezVous.heure_rdv).all()
    return [{"id": r.id, "date_rdv": str(r.date_rdv), "heure_rdv": str(r.heure_rdv),
             "patient_id": r.patient_id, "patient": r.patient.user.nom + " " + r.patient.user.prenom,
             "motif": r.motif, "type_consultation": r.type_consultation,
             "statut": r.statut.value, "notes": r.notes} for r in rows]


@router.patch("/rdv/{rdv_id}")
def update_rdv(rdv_id: int, data: schemas.RdvUpdate, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    rdv = db.query(models.RendezVous).filter(models.RendezVous.id == rdv_id, models.RendezVous.medecin_id == m.id).first()
    if not rdv: raise HTTPException(404, "RDV introuvable")
    was_confirmed = rdv.statut == models.RdvStatut.confirme
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(rdv, k, v)
    # Auto-create a consultation draft when RDV is confirmed for the first time
    if data.statut == "confirme" and not was_confirmed:
        already = db.query(models.Consultation).filter(models.Consultation.rdv_id == rdv_id).first()
        if not already:
            db.add(models.Consultation(
                patient_id=rdv.patient_id,
                medecin_id=rdv.medecin_id,
                rdv_id=rdv_id,
                motif=rdv.motif,
            ))
    db.commit()
    return {"message": "RDV mis à jour"}


@router.get("/patients")
def patients(q: str | None = None, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    pat_ids = {pid for (pid,) in db.query(models.RendezVous.patient_id)
               .filter(models.RendezVous.medecin_id == m.id).distinct()}
    pat_ids |= {p.id for p in db.query(models.Patient).filter(models.Patient.medecin_traitant_id == m.id)}
    if not pat_ids: return []
    qry = db.query(models.Patient).filter(models.Patient.id.in_(pat_ids))
    rows = qry.all()
    out = []
    for p in rows:
        full = (p.user.nom + " " + p.user.prenom).lower()
        if q and q.lower() not in full and q.lower() not in p.user.email.lower():
            continue
        out.append({"id": p.id, "nom": p.user.nom, "prenom": p.user.prenom,
                    "email": p.user.email, "telephone": p.user.telephone,
                    "date_naissance": str(p.date_naissance) if p.date_naissance else None,
                    "groupe_sanguin": p.groupe_sanguin})
    return out


@router.post("/patients")
def create_patient(data: schemas.NouveauPatientIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    medecin = _med(db, user)
    if db.query(models.User).filter(models.User.email == data.email).first():
        raise HTTPException(400, "email_taken")
    u = models.User(
        email=data.email,
        password_hash=hash_password(data.password),
        nom=data.nom, prenom=data.prenom,
        telephone=data.telephone, adresse=data.adresse,
        role=models.RoleEnum.patient,
    )
    db.add(u); db.flush()
    p = models.Patient(
        user_id=u.id,
        date_naissance=data.date_naissance,
        sexe=data.sexe,
        groupe_sanguin=data.groupe_sanguin,
        allergies=data.allergies,
        antecedents=data.antecedents,
        ville=data.ville,
        medecin_traitant_id=medecin.id,
    )
    db.add(p); db.flush()
    p.medbrain_id = f"MB-{p.id:05d}"

    # Persist structured MedBrain data immediately
    for c in data.conditions_initiales:
        db.add(models.PatientCondition(
            patient_id=p.id, name=c.name,
            clinical_status=c.clinical_status, onset_date=c.onset_date,
        ))
    for m in data.medications_initiales:
        db.add(models.PatientMedication(
            patient_id=p.id, name=m.name,
            status=m.status, dosage_text=m.dosage_text,
        ))
    for a in data.allergies_initiales:
        allergy = models.PatientAllergy(
            patient_id=p.id, name=a.name, criticality=a.criticality,
        )
        db.add(allergy); db.flush()
        for reaction in a.reactions:
            db.add(models.PatientAllergyReaction(allergy_id=allergy.id, reaction=reaction))

    # Auto-create initial consultation so the dossier is immediately active
    db.add(models.Consultation(
        patient_id=p.id,
        medecin_id=medecin.id,
        motif="Consultation initiale",
    ))
    db.commit(); db.refresh(p)
    _sync_medbrain_json(p.id, db)
    return {
        "id": p.id, "medbrain_id": p.medbrain_id,
        "message": "Patient créé et synchronisé avec MedBrain",
        "nb_conditions": len(data.conditions_initiales),
        "nb_medications": len(data.medications_initiales),
        "nb_allergies": len(data.allergies_initiales),
    }


@router.post("/rdv")
def create_rdv_medecin(data: schemas.RdvMedecinIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    medecin = _med(db, user)
    if not db.query(models.Patient).filter(models.Patient.id == data.patient_id).first():
        raise HTTPException(404, "Patient introuvable")
    rdv = models.RendezVous(
        patient_id=data.patient_id, medecin_id=medecin.id,
        date_rdv=data.date_rdv, heure_rdv=data.heure_rdv,
        motif=data.motif, type_consultation=data.type_consultation,
        notes=data.notes, statut=models.RdvStatut.planifie,
    )
    db.add(rdv); db.commit(); db.refresh(rdv)
    return {"id": rdv.id, "message": "Rendez-vous planifié"}


@router.get("/patients/{pid}/rdv")
def patient_open_rdv(pid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    """Open (planifie/confirme) RDVs for a patient — used by the consultation modal to link RDV→consultation."""
    m = _med(db, user)
    rows = db.query(models.RendezVous).filter(
        models.RendezVous.patient_id == pid,
        models.RendezVous.medecin_id == m.id,
        models.RendezVous.statut.in_([models.RdvStatut.planifie, models.RdvStatut.confirme])
    ).order_by(models.RendezVous.date_rdv, models.RendezVous.heure_rdv).all()
    return [{"id": r.id, "date_rdv": str(r.date_rdv), "heure_rdv": str(r.heure_rdv)[:5],
             "motif": r.motif, "statut": r.statut.value} for r in rows]


@router.get("/patients/{pid}/dossier")
def dossier(pid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    p = db.query(models.Patient).filter(models.Patient.id == pid).first()
    if not p: raise HTTPException(404, "Patient introuvable")
    consultations = db.query(models.Consultation).filter(models.Consultation.patient_id == pid)\
        .order_by(models.Consultation.date_consultation.desc()).all()
    historique = db.query(models.HistoriqueMedical).filter(models.HistoriqueMedical.patient_id == pid)\
        .order_by(models.HistoriqueMedical.date_evenement.desc()).all()
    ords = db.query(models.Ordonnance).filter(models.Ordonnance.patient_id == pid)\
        .order_by(models.Ordonnance.date_emission.desc()).all()
    return {
        "patient": {
            "id": p.id, "nom": p.user.nom, "prenom": p.user.prenom, "email": p.user.email,
            "telephone": p.user.telephone,
            "date_naissance": str(p.date_naissance) if p.date_naissance else None,
            "sexe": p.sexe, "groupe_sanguin": p.groupe_sanguin,
            "allergies": p.allergies, "antecedents": p.antecedents, "ville": p.ville,
            "medbrain_id": p.medbrain_id,
            "conditions": [{"id": c.id, "name": c.name, "clinical_status": c.clinical_status,
                            "onset_date": str(c.onset_date) if c.onset_date else None}
                           for c in p.conditions],
            "medications": [{"id": m.id, "name": m.name, "code": m.code,
                             "status": m.status, "dosage_text": m.dosage_text}
                            for m in p.medications],
            "allergies_structured": [{"id": a.id, "name": a.name, "criticality": a.criticality,
                                      "reactions": [r.reaction for r in a.reactions]}
                                     for a in p.structured_allergies],
            "observations": [{"id": o.id, "name": o.name, "value": o.value, "unit": o.unit,
                              "effective_date": str(o.effective_date) if o.effective_date else None,
                              "category": o.category}
                             for o in p.observations],
        },
        "consultations": [{"id": c.id, "date": str(c.date_consultation), "motif": c.motif,
                           "diagnostic": c.diagnostic, "traitement": c.traitement,
                           "compte_rendu": c.compte_rendu, "notes": c.notes,
                           "rdv_id": c.rdv_id} for c in consultations],
        "historique": [{"id": h.id, "type": h.type_evenement.value, "titre": h.titre,
                        "description": h.description, "date": str(h.date_evenement)} for h in historique],
        "ordonnances": [{"id": o.id, "date": str(o.date_emission),
                         "medicaments": [{"medicament": med.medicament, "dosage": med.dosage,
                                          "duree": med.duree, "instructions": med.instructions}
                                         for med in o.medicaments]} for o in ords]
    }


@router.post("/consultations")
def create_consult(data: schemas.ConsultationIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    c = models.Consultation(medecin_id=m.id, **data.model_dump())
    db.add(c)
    if data.rdv_id:
        rdv = db.query(models.RendezVous).filter(models.RendezVous.id == data.rdv_id).first()
        if rdv: rdv.statut = models.RdvStatut.termine
    db.commit(); db.refresh(c)
    return {"id": c.id, "message": "Consultation créée"}


@router.get("/consultations")
def list_consults(user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    rows = db.query(models.Consultation).filter(models.Consultation.medecin_id == m.id)\
        .order_by(models.Consultation.date_consultation.desc()).all()
    return [{"id": c.id, "date": str(c.date_consultation), "patient_id": c.patient_id,
             "patient": c.patient.user.nom + " " + c.patient.user.prenom,
             "motif": c.motif, "diagnostic": c.diagnostic} for c in rows]


@router.patch("/consultations/{cid}")
def update_consult(cid: int, data: schemas.ConsultationUpdate, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    c = db.query(models.Consultation).filter(
        models.Consultation.id == cid,
        models.Consultation.medecin_id == m.id,
    ).first()
    if not c:
        raise HTTPException(404, "Consultation introuvable")
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(c, k, v)
    # If linked RDV is still open, mark it terminé now that consultation is filled
    if c.rdv_id and (c.diagnostic or c.traitement or c.compte_rendu):
        rdv = db.query(models.RendezVous).filter(models.RendezVous.id == c.rdv_id).first()
        if rdv and rdv.statut == models.RdvStatut.confirme:
            rdv.statut = models.RdvStatut.termine
    db.commit()
    return {"id": c.id, "message": "Consultation mise à jour"}


@router.post("/scribe")
def ambient_scribe(
    audio: UploadFile = File(...),
    language: str = Form("fr"),
    user=Depends(require_role("medecin")),
):
    groq_key = os.environ.get("GROQ_API_KEY", "")
    if not groq_key:
        raise HTTPException(500, "GROQ_API_KEY non configurée")

    audio_bytes = audio.file.read()
    if not audio_bytes:
        raise HTTPException(400, "Fichier audio vide")

    # Whisper /audio/translations traduit vers l'anglais quelle que soit la langue source,
    # on passe language comme hint pour améliorer la précision
    ext = (audio.filename or "recording.webm").rsplit(".", 1)[-1]
    mime = audio.content_type or f"audio/{ext}"
    whisper_data = {"model": "whisper-large-v3", "response_format": "text"}
    try:
        resp = _requests.post(
            "https://api.groq.com/openai/v1/audio/translations",
            headers={"Authorization": f"Bearer {groq_key}"},
            files={"file": (f"recording.{ext}", audio_bytes, mime)},
            data=whisper_data,
            timeout=90,
        )
    except Exception as e:
        raise HTTPException(502, f"Transcription indisponible: {e}")

    if resp.status_code != 200:
        raise HTTPException(502, f"Transcription échouée ({resp.status_code}): {resp.text[:300]}")

    transcription = resp.text.strip()
    if not transcription:
        raise HTTPException(422, "Aucun contenu audio détecté — réenregistrez plus clairement.")

    # ── Step 2: Traduction anglais→français + structuration via LLaMA ─────────
    lang_hint = {"fr": "français", "ar": "arabe / darija", "en": "anglais"}.get(language, "français")
    prompt = f"""Tu es un assistant médical expert. La transcription ci-dessous est une traduction automatique en anglais d'une consultation médicale initialement en {lang_hint}.
Traduis intégralement en français médical professionnel et structure les informations.

<transcription>
{transcription}
</transcription>

Génère UNIQUEMENT un objet JSON valide avec ces champs (tout en français) :
{{
  "motif": "raison principale de la consultation, 1-2 phrases (null si absent)",
  "diagnostic": "diagnostic(s) établi(s) par le médecin (null si absent)",
  "traitement": "traitement prescrit, posologies, durées (null si absent)",
  "notes": "observations cliniques, signes vitaux, examens demandés (null si absent)",
  "compte_rendu": "résumé médical complet et professionnel de la consultation"
}}

Règles : traduis tout vers le français médical professionnel. Ne génère QUE le JSON — aucun texte avant ou après. Si un champ est absent, mets null."""

    try:
        gr = _requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [{"role": "user", "content": prompt}],
                "max_tokens": 1500,
                "temperature": 0.05,
            },
            timeout=30,
        )
        raw = gr.json()["choices"][0]["message"]["content"].strip()
        # Strip markdown fences if present
        if "```" in raw:
            raw = raw.split("```")[1].lstrip("json").strip()
            if "```" in raw:
                raw = raw.split("```")[0].strip()
        structured = _json.loads(raw)
    except Exception as e:
        print(f"Scribe structuring failed: {e}")
        structured = {}

    return {
        "transcription": transcription,
        "motif":         structured.get("motif") or None,
        "diagnostic":    structured.get("diagnostic") or None,
        "traitement":    structured.get("traitement") or None,
        "notes":         structured.get("notes") or None,
        "compte_rendu":  structured.get("compte_rendu") or None,
    }


@router.post("/ordonnances")
def create_ord(data: schemas.OrdonnanceIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    o = models.Ordonnance(consultation_id=data.consultation_id, patient_id=data.patient_id,
                          medecin_id=m.id, notes=data.notes)
    db.add(o); db.flush()
    for med in data.medicaments:
        db.add(models.OrdonnanceMedicament(ordonnance_id=o.id, **med.model_dump()))
    db.commit(); db.refresh(o)
    return {"id": o.id, "message": "Ordonnance créée"}


@router.post("/historique")
def add_hist(data: schemas.HistoriqueIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    h = models.HistoriqueMedical(medecin_id=m.id, **data.model_dump())
    db.add(h); db.commit(); db.refresh(h)
    return {"id": h.id, "message": "Événement ajouté"}


@router.get("/profil")
def get_profil(user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    return {"id": m.id, "specialite": m.specialite, "sous_specialite": m.sous_specialite,
            "biographie": m.biographie, "diplomes": m.diplomes,
            "experience_annees": m.experience_annees, "numero_ordre": m.numero_ordre,
            "horaires": m.horaires, "contact_urgence": m.contact_urgence,
            "disponible": m.disponible,
            "service": m.service.nom if m.service else None}


@router.patch("/profil")
def update_profil(data: schemas.MedecinProfilUpdate, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = _med(db, user)
    for k, v in data.model_dump(exclude_unset=True).items():
        setattr(m, k, v)
    db.commit()
    return {"message": "Profil mis à jour"}


# ── MedBrain Clinical Data CRUD ───────────────────────────────────────────────

@router.post("/patients/{pid}/conditions")
def add_condition(pid: int, data: schemas.ConditionIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    c = models.PatientCondition(patient_id=pid, **data.model_dump())
    db.add(c); db.commit(); db.refresh(c)
    _sync_medbrain_json(pid, db)
    return {"id": c.id}


@router.delete("/patients/{pid}/conditions/{cid}")
def del_condition(pid: int, cid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    c = db.query(models.PatientCondition).filter(
        models.PatientCondition.id == cid, models.PatientCondition.patient_id == pid).first()
    if not c: raise HTTPException(404)
    db.delete(c); db.commit()
    _sync_medbrain_json(pid, db)


@router.post("/patients/{pid}/medications")
def add_medication(pid: int, data: schemas.MedicationIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = models.PatientMedication(patient_id=pid, **data.model_dump())
    db.add(m); db.commit(); db.refresh(m)
    _sync_medbrain_json(pid, db)
    return {"id": m.id}


@router.delete("/patients/{pid}/medications/{mid}")
def del_medication(pid: int, mid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    m = db.query(models.PatientMedication).filter(
        models.PatientMedication.id == mid, models.PatientMedication.patient_id == pid).first()
    if not m: raise HTTPException(404)
    db.delete(m); db.commit()
    _sync_medbrain_json(pid, db)


@router.post("/patients/{pid}/allergies")
def add_allergy(pid: int, data: schemas.AllergyIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    a = models.PatientAllergy(patient_id=pid, name=data.name, criticality=data.criticality)
    db.add(a); db.flush()
    for r in data.reactions:
        db.add(models.PatientAllergyReaction(allergy_id=a.id, reaction=r))
    db.commit()
    _sync_medbrain_json(pid, db)
    return {"id": a.id}


@router.delete("/patients/{pid}/allergies/{aid}")
def del_allergy(pid: int, aid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    a = db.query(models.PatientAllergy).filter(
        models.PatientAllergy.id == aid, models.PatientAllergy.patient_id == pid).first()
    if not a: raise HTTPException(404)
    db.delete(a); db.commit()
    _sync_medbrain_json(pid, db)


@router.post("/patients/{pid}/observations")
def add_observation(pid: int, data: schemas.ObservationIn, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    o = models.PatientObservation(patient_id=pid, **data.model_dump())
    db.add(o); db.commit(); db.refresh(o)
    _sync_medbrain_json(pid, db)
    return {"id": o.id}


@router.delete("/patients/{pid}/observations/{oid}")
def del_observation(pid: int, oid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    o = db.query(models.PatientObservation).filter(
        models.PatientObservation.id == oid, models.PatientObservation.patient_id == pid).first()
    if not o: raise HTTPException(404)
    db.delete(o); db.commit()
    _sync_medbrain_json(pid, db)


# ── MedBrain alert checker ────────────────────────────────────────────────────

@router.get("/patients/{pid}/alerts")
def get_alerts(pid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    if not _MEDBRAIN_OK:
        raise HTTPException(500, "MedBrain non disponible — vérifiez l'installation")

    p = db.query(models.Patient).filter(models.Patient.id == pid).first()
    if not p:
        raise HTTPException(404, "Patient introuvable")

    # Assemble MedBrain-compatible patient dict
    # categories must be a list as MedBrain expects: ["laboratory"] or ["vital-signs"]
    patient_dict = {
        "patient_id": p.medbrain_id or str(p.id),
        "name": p.user.prenom + " " + p.user.nom,
        "birthDate": str(p.date_naissance) if p.date_naissance else None,
        "gender": "male" if p.sexe in ("M", "male") else "female",
        "medications": [
            {"name": m.name, "status": m.status, "dosage_text": m.dosage_text}
            for m in p.medications
        ],
        "conditions": [
            {"name": c.name, "clinical_status": c.clinical_status}
            for c in p.conditions
        ],
        "allergies": [
            {"name": a.name, "criticality": a.criticality,
             "reactions": [r.reaction for r in a.reactions]}
            for a in p.structured_allergies
        ],
        "observations": [
            {"name": o.name, "value": o.value, "unit": o.unit,
             "effective_date": str(o.effective_date) if o.effective_date else None,
             "categories": [o.category]}
            for o in p.observations
        ],
    }

    lab_obs   = [o for o in patient_dict["observations"] if "laboratory"   in o["categories"]]
    vital_obs = [o for o in patient_dict["observations"] if "vital-signs"  in o["categories"]]

    lab_alerts   = check_labs(lab_obs)
    vital_alerts = check_vitals(vital_obs)
    correlations = correlate_alerts(patient_dict, lab_alerts, vital_alerts)

    all_alerts = lab_alerts + vital_alerts + correlations
    return {
        "patient": {
            "id": p.id,
            "nom": p.user.nom,
            "prenom": p.user.prenom,
            "medbrain_id": p.medbrain_id,
        },
        "lab_alerts":   lab_alerts,
        "vital_alerts": vital_alerts,
        "correlations": correlations,
        "summary": {
            "total":    len(all_alerts),
            "critical": sum(1 for a in all_alerts if a.get("severity") == "CRITICAL"),
            "warning":  sum(1 for a in all_alerts if a.get("severity") == "WARNING"),
        },
    }


# ── Alert translation (EN → FR via Groq) ─────────────────────────────────────

class TranslateRequest(BaseModel):
    messages: list[str]

@router.post("/translate-alerts")
def translate_alerts(body: TranslateRequest, user=Depends(require_role("medecin"))):
    import json as _json_mod
    groq_key = os.environ.get("GROQ_API_KEY", "")
    if not groq_key:
        raise HTTPException(500, "GROQ_API_KEY non configurée")
    if not body.messages:
        return {"translations": []}

    # Use JSON format so multi-line texts (prescription analyses) are preserved intact
    prompt = (
        "Tu es un traducteur médical expert. Traduis chaque texte du tableau JSON ci-dessous "
        "de l'anglais vers le français médical professionnel.\n"
        "Réponds UNIQUEMENT avec un tableau JSON valide contenant les traductions dans le même ordre. "
        "Conserve les sauts de ligne internes. Aucun texte avant ou après le JSON.\n\n"
        f"Input: {_json_mod.dumps(body.messages, ensure_ascii=False)}"
    )
    try:
        r = _requests.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
            json={"model": "llama-3.3-70b-versatile",
                  "messages": [{"role": "user", "content": prompt}],
                  "max_tokens": 4096, "temperature": 0.1},
            timeout=60,
        )
        raw = r.json()["choices"][0]["message"]["content"].strip()
        # Strip markdown fences if present
        if "```" in raw:
            raw = raw.split("```")[1].lstrip("json").strip()
            if "```" in raw:
                raw = raw.split("```")[0].strip()
        translations = _json_mod.loads(raw)
        if not isinstance(translations, list):
            raise ValueError("Response is not a JSON array")
        # Pad/trim to match input length
        while len(translations) < len(body.messages):
            translations.append(body.messages[len(translations)])
        return {"translations": translations[:len(body.messages)]}
    except Exception as e:
        raise HTTPException(502, f"Erreur de traduction : {e}")


# ── Prescription AI checker (Groq + FDA) ─────────────────────────────────────

def _build_patient_dict(p):
    """Shared helper: DB patient → MedBrain-compatible dict."""
    return {
        "patient_id": p.medbrain_id or str(p.id),
        "name": p.user.prenom + " " + p.user.nom,
        "birthDate": str(p.date_naissance) if p.date_naissance else None,
        "gender": "male" if p.sexe in ("M", "male") else "female",
        "medications": [
            {"name": m.name, "status": m.status,
             "dosage_text": m.dosage_text, "code": m.code}
            for m in p.medications
        ],
        "conditions": [
            {"name": c.name, "clinical_status": c.clinical_status,
             "onset_date": str(c.onset_date) if c.onset_date else None}
            for c in p.conditions
        ],
        "allergies": [
            {"name": a.name, "criticality": a.criticality,
             "reactions": [r.reaction for r in a.reactions]}
            for a in p.structured_allergies
        ],
        "observations": [
            {"name": o.name, "value": o.value, "unit": o.unit,
             "effective_date": str(o.effective_date) if o.effective_date else None,
             "categories": [o.category]}
            for o in p.observations
        ],
    }


@router.get("/patients/{pid}/prescription-check")
def prescription_check(pid: int, user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    if not _PRESCRIPTION_OK:
        raise HTTPException(500, "Prescription checker non disponible — pip install groq python-dotenv")

    p = db.query(models.Patient).filter(models.Patient.id == pid).first()
    if not p:
        raise HTTPException(404, "Patient introuvable")

    patient_dict = _build_patient_dict(p)
    age          = _rx_age(patient_dict)
    active_meds  = _rx_active_meds(patient_dict)

    if not active_meds:
        return {
            "patient":  {"id": p.id, "nom": p.user.nom, "prenom": p.user.prenom, "medbrain_id": p.medbrain_id},
            "analyses": [],
            "summary":  "",
            "message":  "Aucun médicament actif enregistré pour ce patient.",
        }

    # Parallel FDA label fetch (cached via Redis if available)
    fetch_results   = _rx_fetch_meds(active_meds)
    patient_context = _rx_patient_context(patient_dict, age)
    all_med_names   = [m["name"] for m in active_meds]

    analyses = []
    for med, fda_section, label_type, source in fetch_results:
        if med is None:
            continue
        med_name = med.get("name", "Unknown")
        prompt   = _rx_single_prompt(patient_context, med_name, fda_section, all_med_names)
        response = _rx_call_groq(prompt)
        analyses.append({
            "med":        med_name,
            "label_type": label_type,
            "source":     source,
            "analysis":   response,
        })

    summary = ""
    if len(analyses) > 1:
        summary_prompt = _rx_summary_prompt(
            patient_context,
            [f"MEDICATION: {a['med']}\n{a['analysis']}" for a in analyses],
        )
        summary = _rx_call_groq(summary_prompt)

    return {
        "patient":  {"id": p.id, "nom": p.user.nom, "prenom": p.user.prenom, "medbrain_id": p.medbrain_id},
        "analyses": analyses,
        "summary":  summary,
    }


# ── Patient Prioritization / Triage Engine ───────────────────────────────────

def _score_patient(patient_dict: dict) -> tuple[int, str, dict]:
    """Return (score, category, breakdown) for a patient dict."""
    score = 0
    breakdown = {
        "alertes_labo_critiques": 0,
        "alertes_labo_warnings":  0,
        "alertes_vitales_critiques": 0,
        "alertes_vitales_warnings":  0,
        "correlations":           0,
        "conditions_actives":     0,
        "allergies_critiques":    0,
        "medicaments_actifs":     0,
    }

    if _MEDBRAIN_OK:
        lab_obs   = [o for o in patient_dict["observations"] if "laboratory"  in o.get("categories", [])]
        vital_obs = [o for o in patient_dict["observations"] if "vital-signs" in o.get("categories", [])]
        lab_alerts   = check_labs(lab_obs)
        vital_alerts = check_vitals(vital_obs)
        correlations = correlate_alerts(patient_dict, lab_alerts, vital_alerts)

        lc = sum(1 for a in lab_alerts   if a.get("severity") == "CRITICAL")
        lw = sum(1 for a in lab_alerts   if a.get("severity") == "WARNING")
        vc = sum(1 for a in vital_alerts if a.get("severity") == "CRITICAL")
        vw = sum(1 for a in vital_alerts if a.get("severity") == "WARNING")
        nc = len(correlations)

        breakdown.update(alertes_labo_critiques=lc, alertes_labo_warnings=lw,
                         alertes_vitales_critiques=vc, alertes_vitales_warnings=vw,
                         correlations=nc)
        score += lc * 20 + lw * 8 + vc * 20 + vw * 8 + nc * 12

    # Active conditions
    active_conds = [c for c in patient_dict.get("conditions", []) if c.get("clinical_status") == "active"]
    breakdown["conditions_actives"] = len(active_conds)
    score += min(len(active_conds), 5) * 5

    # High-criticality allergies
    high_allg = [a for a in patient_dict.get("allergies", []) if a.get("criticality") == "high"]
    breakdown["allergies_critiques"] = len(high_allg)
    score += len(high_allg) * 8

    # Polypharmacy risk
    active_meds = [m for m in patient_dict.get("medications", []) if m.get("status") == "active"]
    breakdown["medicaments_actifs"] = len(active_meds)
    if   len(active_meds) >= 5: score += 10
    elif len(active_meds) >= 3: score += 5

    if   score >= 50: category = "CRITIQUE"
    elif score >= 25: category = "URGENTE"
    elif score >= 10: category = "MODÉRÉE"
    else:             category = "STABLE"

    return score, category, breakdown


@router.get("/prioritization")
def prioritization(user=Depends(require_role("medecin")), db: Session = Depends(get_db)):
    from sqlalchemy.orm import joinedload
    m = _med(db, user)

    pat_ids = {pid for (pid,) in db.query(models.RendezVous.patient_id)
               .filter(models.RendezVous.medecin_id == m.id).distinct()}
    pat_ids |= {p.id for p in db.query(models.Patient).filter(models.Patient.medecin_traitant_id == m.id)}

    # Eager-load all relationships in a single query to avoid N+1
    patients = (
        db.query(models.Patient)
        .filter(models.Patient.id.in_(pat_ids))
        .options(
            joinedload(models.Patient.user),
            joinedload(models.Patient.conditions),
            joinedload(models.Patient.medications),
            joinedload(models.Patient.structured_allergies),
            joinedload(models.Patient.observations),
        )
        .all()
    )

    results = []
    for pat in patients:
        pd = {
            "patient_id": pat.medbrain_id or str(pat.id),
            "name": pat.user.prenom + " " + pat.user.nom,
            "birthDate": str(pat.date_naissance) if pat.date_naissance else None,
            "gender": "male" if pat.sexe in ("M", "male") else "female",
            "conditions":  [{"name": c.name,   "clinical_status": c.clinical_status} for c in pat.conditions],
            "medications": [{"name": med.name,  "status": med.status}                for med in pat.medications],
            "allergies":   [{"name": a.name,    "criticality": a.criticality}        for a in pat.structured_allergies],
            "observations": [
                {"name": o.name, "value": o.value, "unit": o.unit,
                 "effective_date": str(o.effective_date) if o.effective_date else None,
                 "categories": [o.category]}
                for o in pat.observations
            ],
        }
        score, category, breakdown = _score_patient(pd)
        age = None
        if pat.date_naissance:
            today = date.today()
            age = today.year - pat.date_naissance.year - (
                (today.month, today.day) < (pat.date_naissance.month, pat.date_naissance.day)
            )
        results.append({
            "patient_id":     pat.id,
            "nom":            pat.user.nom,
            "prenom":         pat.user.prenom,
            "date_naissance": str(pat.date_naissance) if pat.date_naissance else None,
            "age":            age,
            "sexe":           pat.sexe,
            "score":          score,
            "categorie":      category,
            "breakdown":      breakdown,
            "medbrain_ok":    _MEDBRAIN_OK,
        })

    results.sort(key=lambda x: x["score"], reverse=True)
    for rank, r in enumerate(results, start=1):
        r["rang"] = rank

    counts = {"CRITIQUE": 0, "URGENTE": 0, "MODÉRÉE": 0, "STABLE": 0}
    for r in results:
        counts[r["categorie"]] = counts.get(r["categorie"], 0) + 1

    return {
        "patients": results,
        "total": len(results),
        "summary": counts,
        "medbrain_ok": _MEDBRAIN_OK,
    }


# ── General Hospital AI Chatbot (Groq + tool calling) ───────────────────────

import json as _json

_CHAT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "lister_medecins",
            "description": "Liste tous les médecins de l'hôpital avec leur spécialité, disponibilité et service.",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "medecins_disponibles",
            "description": "Retourne uniquement les médecins actuellement marqués comme disponibles (champ disponible=true).",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "rechercher_patients",
            "description": "Recherche des patients par nom, prénom ou email. Retourne leur ID, nom, prénom, date de naissance.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Termes de recherche (nom, prénom ou email)"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "obtenir_dossier_patient",
            "description": (
                "Récupère le dossier complet d'un patient : infos personnelles, conditions actives, "
                "médicaments, allergies, observations biologiques et vitales, dernières consultations."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "patient_id": {"type": "integer", "description": "Identifiant numérique du patient"},
                },
                "required": ["patient_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "rendez_vous",
            "description": "Liste les rendez-vous du médecin connecté pour une date donnée (défaut : aujourd'hui).",
            "parameters": {
                "type": "object",
                "properties": {
                    "date": {"type": "string", "description": "Date au format YYYY-MM-DD (optionnel)"},
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "mes_patients",
            "description": "Liste tous les patients associés au médecin connecté (via rendez-vous ou médecin traitant).",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
    {
        "type": "function",
        "function": {
            "name": "hospitalisations_en_cours",
            "description": "Liste toutes les hospitalisations actuellement en cours dans l'hôpital (statut=en_cours).",
            "parameters": {"type": "object", "properties": {}, "required": []},
        },
    },
]


def _execute_tool(name: str, args: dict, db: Session, medecin: models.Medecin) -> str:
    try:
        if name == "lister_medecins":
            rows = db.query(models.Medecin).join(models.User, models.Medecin.user_id == models.User.id).all()
            return _json.dumps([{
                "id": m.id, "nom": m.user.nom, "prenom": m.user.prenom,
                "specialite": m.specialite, "sous_specialite": m.sous_specialite,
                "disponible": m.disponible, "service": m.service.nom if m.service else None,
                "experience_annees": m.experience_annees,
            } for m in rows], ensure_ascii=False)

        if name == "medecins_disponibles":
            rows = (db.query(models.Medecin)
                    .filter(models.Medecin.disponible == True)
                    .join(models.User, models.Medecin.user_id == models.User.id).all())
            if not rows:
                return _json.dumps({"message": "Aucun médecin marqué comme disponible en ce moment."}, ensure_ascii=False)
            return _json.dumps([{
                "id": m.id, "nom": m.user.nom, "prenom": m.user.prenom,
                "specialite": m.specialite, "service": m.service.nom if m.service else None,
            } for m in rows], ensure_ascii=False)

        if name == "rechercher_patients":
            query = args.get("query", "").strip()
            if not query:
                return _json.dumps({"error": "query vide"}, ensure_ascii=False)
            rows = (db.query(models.Patient)
                    .join(models.User, models.Patient.user_id == models.User.id)
                    .filter(
                        models.User.nom.ilike(f"%{query}%") |
                        models.User.prenom.ilike(f"%{query}%") |
                        models.User.email.ilike(f"%{query}%")
                    ).limit(10).all())
            return _json.dumps([{
                "id": p.id, "nom": p.user.nom, "prenom": p.user.prenom,
                "email": p.user.email,
                "date_naissance": str(p.date_naissance) if p.date_naissance else None,
                "groupe_sanguin": p.groupe_sanguin,
            } for p in rows], ensure_ascii=False)

        if name == "obtenir_dossier_patient":
            pid = args.get("patient_id")
            if not pid:
                return _json.dumps({"error": "patient_id manquant"}, ensure_ascii=False)
            p = db.query(models.Patient).filter(models.Patient.id == pid).first()
            if not p:
                return _json.dumps({"error": f"Patient ID {pid} introuvable"}, ensure_ascii=False)
            consults = (db.query(models.Consultation)
                        .filter(models.Consultation.patient_id == pid)
                        .order_by(models.Consultation.date_consultation.desc()).limit(5).all())
            labs    = [o for o in p.observations if o.category == "laboratory"]
            vitals  = [o for o in p.observations if o.category == "vital-signs"]
            return _json.dumps({
                "id": p.id, "nom": p.user.nom, "prenom": p.user.prenom,
                "date_naissance": str(p.date_naissance) if p.date_naissance else None,
                "sexe": p.sexe, "groupe_sanguin": p.groupe_sanguin,
                "allergies_texte": p.allergies, "antecedents": p.antecedents,
                "conditions": [{"name": c.name, "statut": c.clinical_status,
                                "depuis": str(c.onset_date) if c.onset_date else None}
                               for c in p.conditions],
                "medicaments": [{"name": m.name, "statut": m.status, "dosage": m.dosage_text}
                                for m in p.medications],
                "allergies": [{"name": a.name, "criticite": a.criticality,
                               "reactions": [r.reaction for r in a.reactions]}
                              for a in p.structured_allergies],
                "laboratoire": [{"nom": o.name, "valeur": o.value, "unite": o.unit,
                                 "date": str(o.effective_date) if o.effective_date else None}
                                for o in sorted(labs, key=lambda x: x.effective_date or date.min, reverse=True)[:8]],
                "constantes": [{"nom": o.name, "valeur": o.value, "unite": o.unit,
                                "date": str(o.effective_date) if o.effective_date else None}
                               for o in sorted(vitals, key=lambda x: x.effective_date or date.min, reverse=True)[:8]],
                "consultations": [{"date": str(c.date_consultation), "motif": c.motif,
                                   "diagnostic": c.diagnostic, "traitement": c.traitement}
                                  for c in consults],
            }, ensure_ascii=False)

        if name == "rendez_vous":
            date_str = args.get("date")
            try:
                target = date.fromisoformat(date_str) if date_str else date.today()
            except ValueError:
                target = date.today()
            rows = (db.query(models.RendezVous)
                    .filter(models.RendezVous.medecin_id == medecin.id,
                            models.RendezVous.date_rdv == target)
                    .order_by(models.RendezVous.heure_rdv).all())
            return _json.dumps({
                "date": str(target),
                "total": len(rows),
                "rdv": [{"id": r.id, "heure": str(r.heure_rdv),
                         "patient": r.patient.user.prenom + " " + r.patient.user.nom,
                         "motif": r.motif, "statut": r.statut.value} for r in rows],
            }, ensure_ascii=False)

        if name == "mes_patients":
            pat_ids = {pid for (pid,) in db.query(models.RendezVous.patient_id)
                       .filter(models.RendezVous.medecin_id == medecin.id).distinct()}
            pat_ids |= {p.id for p in db.query(models.Patient)
                        .filter(models.Patient.medecin_traitant_id == medecin.id)}
            rows = db.query(models.Patient).filter(models.Patient.id.in_(pat_ids)).all() if pat_ids else []
            return _json.dumps([{
                "id": p.id, "nom": p.user.nom, "prenom": p.user.prenom,
                "date_naissance": str(p.date_naissance) if p.date_naissance else None,
                "groupe_sanguin": p.groupe_sanguin,
            } for p in rows], ensure_ascii=False)

        if name == "hospitalisations_en_cours":
            rows = (db.query(models.Hospitalisation)
                    .filter(models.Hospitalisation.statut == "en_cours").all())
            return _json.dumps({
                "total": len(rows),
                "hospitalisations": [{
                    "id": h.id,
                    "patient": h.patient.user.prenom + " " + h.patient.user.nom,
                    "service": h.service.nom if h.service else None,
                    "chambre": h.chambre,
                    "date_entree": str(h.date_entree),
                    "motif": h.motif,
                } for h in rows],
            }, ensure_ascii=False)

        return _json.dumps({"error": f"Outil inconnu : {name}"}, ensure_ascii=False)

    except Exception as exc:
        return _json.dumps({"error": str(exc)}, ensure_ascii=False)


def _chat_with_tools(messages: list, db: Session, medecin: models.Medecin, max_rounds: int = 6) -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return ""
    current = list(messages)
    for _ in range(max_rounds):
        try:
            resp = _requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": current,
                    "tools": _CHAT_TOOLS,
                    "tool_choice": "auto",
                    "temperature": 0.3,
                    "max_tokens": 1500,
                },
                timeout=60,
            )
            if resp.status_code == 429:
                time.sleep(10)
                continue
            resp.raise_for_status()
            choice  = resp.json()["choices"][0]
            message = choice["message"]
            reason  = choice["finish_reason"]

            if reason == "tool_calls":
                current.append(message)
                for tc in message.get("tool_calls", []):
                    fn   = tc["function"]["name"]
                    args = _json.loads(tc["function"]["arguments"] or "{}")
                    result = _execute_tool(fn, args, db, medecin)
                    current.append({
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": result,
                    })
            else:
                return message.get("content", "")
        except Exception:
            return ""
    return ""


@router.post("/chat")
def general_chat(
    data: schemas.GeneralChatRequest,
    user=Depends(require_role("medecin")),
    db: Session = Depends(get_db),
):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(500, "GROQ_API_KEY non configurée — chatbot indisponible")

    medecin = _med(db, user)

    # Optional patient context
    patient_ctx = ""
    if data.patient_id:
        p = db.query(models.Patient).filter(models.Patient.id == data.patient_id).first()
        if p:
            consults = (db.query(models.Consultation)
                        .filter(models.Consultation.patient_id == p.id)
                        .order_by(models.Consultation.date_consultation.desc()).limit(5).all())
            hist = (db.query(models.HistoriqueMedical)
                    .filter(models.HistoriqueMedical.patient_id == p.id)
                    .order_by(models.HistoriqueMedical.date_evenement.desc()).limit(5).all())
            patient_ctx = f"""
══════════════════════════════════════════
PATIENT EN COURS DE CONSULTATION : {p.user.prenom} {p.user.nom} (ID {p.id})
══════════════════════════════════════════
""" + _build_chat_system_prompt(p, consults, hist).split("DOSSIER COMPLET DU PATIENT\n══")[-1]

    system = f"""Tu es MedBrain, un assistant IA hospitalier intelligent au service du Dr {user.prenom} {user.nom}.

Tu peux répondre à DEUX types de questions :

1. QUESTIONS CLINIQUES sur un patient — diagnostic différentiel, thérapeutique, interactions médicamenteuses,
   interprétation de résultats biologiques, conseils cliniques.

2. QUESTIONS DE GESTION HOSPITALIÈRE — liste des médecins, disponibilités, rendez-vous, patients, hospitalisations.
   Pour ces questions, utilise les outils mis à ta disposition pour interroger la base de données en temps réel.

Outils disponibles :
- lister_medecins          → tous les médecins de l'hôpital
- medecins_disponibles     → médecins libres en ce moment
- rechercher_patients      → chercher un patient par nom/prénom/email
- obtenir_dossier_patient  → dossier complet d'un patient (par ID)
- rendez_vous              → planning du jour ou d'une date
- mes_patients             → patients du médecin connecté
- hospitalisations_en_cours → hospitalisations actives
{patient_ctx}
DIRECTIVES :
- Interroge TOUJOURS la base via les outils avant de répondre à une question sur les données (médecins, patients, RDV...).
- Ne fabrique pas d'informations. Si les données ne sont pas dans les outils, dis-le clairement.
- Réponds dans la langue du médecin (français ou anglais).
- Pour les questions cliniques, raisonne de façon structurée et rappelle que la décision finale appartient au médecin.
- Sois concis mais complet. Utilise des listes à puces si la réponse contient plusieurs éléments.
- La date d'aujourd'hui est {date.today()}.
"""

    messages = [{"role": "system", "content": system}]
    for msg in data.history:
        if msg.role in ("user", "assistant"):
            messages.append({"role": msg.role, "content": msg.content})
    messages.append({"role": "user", "content": data.message})

    response = _chat_with_tools(messages, db, medecin)
    if not response:
        raise HTTPException(500, "Erreur lors de la communication avec l'IA Groq")

    return {"response": response}


# ── MedBrain Diagnostic Chatbot (Groq multi-turn) ────────────────────────────

def _call_groq_chat(messages: list, max_tokens: int = 1500) -> str:
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        return ""
    for attempt in range(3):
        try:
            resp = _requests.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": "llama-3.3-70b-versatile",
                    "messages": messages,
                    "temperature": 0.3,
                    "max_tokens": max_tokens,
                },
                timeout=60,
            )
            if resp.status_code == 429:
                time.sleep((2 ** attempt) * 5)
                continue
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]
        except Exception:
            if attempt == 2:
                return ""
            time.sleep((2 ** attempt) * 5)
    return ""


def _build_chat_system_prompt(p, consultations, historique) -> str:
    age = _rx_age(_build_patient_dict(p)) if _PRESCRIPTION_OK else None
    age_str = f"{age} ans" if age else "inconnu"

    conditions_str = "\n".join(
        f"  - {c.name} ({c.clinical_status})"
        + (f", depuis {c.onset_date}" if c.onset_date else "")
        for c in p.conditions
    ) or "  Aucune"

    meds_str = "\n".join(
        f"  - {m.name} [{m.status}]" + (f" — {m.dosage_text}" if m.dosage_text else "")
        for m in p.medications
    ) or "  Aucun"

    allergies_str = "\n".join(
        f"  - {a.name} (criticité: {a.criticality})"
        + (f" — réactions: {', '.join(r.reaction for r in a.reactions)}" if a.reactions else "")
        for a in p.structured_allergies
    ) or "  Aucune"

    labs = [o for o in p.observations if o.category == "laboratory"]
    vitals = [o for o in p.observations if o.category == "vital-signs"]

    labs_str = "\n".join(
        f"  - {o.name}: {o.value} {o.unit or ''}" + (f" ({o.effective_date})" if o.effective_date else "")
        for o in sorted(labs, key=lambda x: x.effective_date or date.min, reverse=True)[:8]
    ) or "  Aucun"

    vitals_str = "\n".join(
        f"  - {o.name}: {o.value} {o.unit or ''}" + (f" ({o.effective_date})" if o.effective_date else "")
        for o in sorted(vitals, key=lambda x: x.effective_date or date.min, reverse=True)[:8]
    ) or "  Aucune"

    consult_str = "\n".join(
        f"  - {c.date_consultation}: motif={c.motif or 'N/A'}, diagnostic={c.diagnostic or 'N/A'}, traitement={c.traitement or 'N/A'}"
        for c in consultations[:5]
    ) or "  Aucune"

    hist_str = "\n".join(
        f"  - {h.date_evenement} [{h.type_evenement.value}]: {h.titre}" + (f" — {h.description}" if h.description else "")
        for h in historique[:6]
    ) or "  Aucun"

    return f"""Tu es MedBrain, un assistant IA d'aide à la décision clinique intégré dans un système d'information hospitalier.
Tu assistes un médecin licencié. Ton rôle est l'aide au diagnostic, à la décision thérapeutique et au conseil clinique.

══════════════════════════════════════════
DOSSIER COMPLET DU PATIENT
══════════════════════════════════════════
Nom         : {p.user.prenom} {p.user.nom}
Âge         : {age_str}
Sexe        : {p.sexe or 'N/A'}
Groupe sg.  : {p.groupe_sanguin or 'N/A'}
Antécédents : {p.antecedents or 'N/A'}
Allergies   : {p.allergies or 'N/A'}

PATHOLOGIES / CONDITIONS ACTIVES :
{conditions_str}

MÉDICAMENTS EN COURS :
{meds_str}

ALLERGIES STRUCTURÉES :
{allergies_str}

RÉSULTATS DE LABORATOIRE RÉCENTS :
{labs_str}

CONSTANTES VITALES RÉCENTES :
{vitals_str}

HISTORIQUE DES CONSULTATIONS (5 dernières) :
{consult_str}

ANTÉCÉDENTS MÉDICAUX :
{hist_str}

══════════════════════════════════════════
DIRECTIVES
══════════════════════════════════════════
- Tu t'adresses à un médecin, pas au patient. Utilise un langage médical précis.
- Raisonne de façon structurée : analyse les données, propose des diagnostics différentiels, justifie.
- Signale systématiquement les interactions médicamenteuses, contre-indications et alertes cliniques.
- Propose des examens complémentaires pertinents si nécessaire.
- Exprime clairement l'incertitude lorsqu'elle existe.
- Rappelle que la décision clinique finale appartient au médecin traitant.
- Réponds dans la langue utilisée par le médecin (français ou anglais).
- Sois concis mais exhaustif. Structure tes réponses avec des points clés si la réponse est longue."""


@router.post("/patients/{pid}/chat")
def chat_patient(
    pid: int,
    data: schemas.ChatRequest,
    user=Depends(require_role("medecin")),
    db: Session = Depends(get_db),
):
    api_key = os.getenv("GROQ_API_KEY")
    if not api_key:
        raise HTTPException(500, "GROQ_API_KEY non configurée — chatbot indisponible")

    p = db.query(models.Patient).filter(models.Patient.id == pid).first()
    if not p:
        raise HTTPException(404, "Patient introuvable")

    consultations = (
        db.query(models.Consultation)
        .filter(models.Consultation.patient_id == pid)
        .order_by(models.Consultation.date_consultation.desc())
        .limit(5)
        .all()
    )
    historique = (
        db.query(models.HistoriqueMedical)
        .filter(models.HistoriqueMedical.patient_id == pid)
        .order_by(models.HistoriqueMedical.date_evenement.desc())
        .limit(6)
        .all()
    )

    system_prompt = _build_chat_system_prompt(p, consultations, historique)

    messages = [{"role": "system", "content": system_prompt}]
    for msg in data.history:
        if msg.role in ("user", "assistant"):
            messages.append({"role": msg.role, "content": msg.content})
    messages.append({"role": "user", "content": data.message})

    response = _call_groq_chat(messages)
    if not response:
        raise HTTPException(500, "Erreur lors de la communication avec l'IA Groq")

    return {
        "response": response,
        "patient": {"id": p.id, "nom": p.user.nom, "prenom": p.user.prenom},
    }
