from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import date, time, datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    nom: str
    prenom: str


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class RegisterPatient(BaseModel):
    nom: str
    prenom: str
    email: EmailStr
    password: str
    telephone: Optional[str] = None
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    ville: Optional[str] = None


class UserOut(BaseModel):
    id: int
    email: str
    nom: str
    prenom: str
    role: str
    telephone: Optional[str] = None
    adresse: Optional[str] = None
    actif: bool

    class Config:
        from_attributes = True


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    nom: str
    prenom: str
    role: str
    telephone: Optional[str] = None
    adresse: Optional[str] = None
    specialite: Optional[str] = None
    service_id: Optional[int] = None
    poste: Optional[str] = None


class UserUpdate(BaseModel):
    nom: Optional[str] = None
    prenom: Optional[str] = None
    telephone: Optional[str] = None
    adresse: Optional[str] = None
    actif: Optional[bool] = None


class ServiceIn(BaseModel):
    nom: str
    description: Optional[str] = None
    etage: Optional[str] = None
    telephone: Optional[str] = None
    capacite_lits: int = 0
    chef_service_id: Optional[int] = None


class ServiceOut(ServiceIn):
    id: int

    class Config:
        from_attributes = True


class MedecinPublic(BaseModel):
    id: int
    nom: str
    prenom: str
    specialite: str
    sous_specialite: Optional[str] = None
    biographie: Optional[str] = None
    photo: Optional[str] = None
    disponible: bool
    service: Optional[str] = None


class RdvIn(BaseModel):
    medecin_id: int
    date_rdv: date
    heure_rdv: time
    motif: Optional[str] = None
    type_consultation: str = "presentiel"


class RdvUpdate(BaseModel):
    date_rdv: Optional[date] = None
    heure_rdv: Optional[time] = None
    statut: Optional[str] = None
    notes: Optional[str] = None


class RdvOut(BaseModel):
    id: int
    patient_id: int
    medecin_id: int
    patient_nom: Optional[str] = None
    medecin_nom: Optional[str] = None
    date_rdv: date
    heure_rdv: time
    motif: Optional[str] = None
    type_consultation: str
    statut: str
    notes: Optional[str] = None


class MedicamentIn(BaseModel):
    medicament: str
    dosage: Optional[str] = None
    duree: Optional[str] = None
    instructions: Optional[str] = None


class OrdonnanceIn(BaseModel):
    consultation_id: int
    patient_id: int
    notes: Optional[str] = None
    medicaments: List[MedicamentIn]


class ConsultationIn(BaseModel):
    patient_id: int
    rdv_id: Optional[int] = None
    motif: Optional[str] = None
    diagnostic: Optional[str] = None
    traitement: Optional[str] = None
    notes: Optional[str] = None
    compte_rendu: Optional[str] = None


class ConsultationUpdate(BaseModel):
    motif: Optional[str] = None
    diagnostic: Optional[str] = None
    traitement: Optional[str] = None
    notes: Optional[str] = None
    compte_rendu: Optional[str] = None


class HistoriqueIn(BaseModel):
    patient_id: int
    type_evenement: str
    titre: str
    description: Optional[str] = None
    date_evenement: date


class CandidatureIn(BaseModel):
    nom: str
    prenom: str
    email: EmailStr
    telephone: Optional[str] = None
    date_naissance: Optional[date] = None
    ville: Optional[str] = None
    categorie: str
    poste_souhaite: Optional[str] = None
    specialite: Optional[str] = None
    niveau_etudes: Optional[str] = None
    diplome_principal: Optional[str] = None
    annees_experience: int = 0
    lettre_motivation: Optional[str] = None


class CandidatureUpdate(BaseModel):
    statut: Optional[str] = None
    notes_internes: Optional[str] = None
    admin_responsable_id: Optional[int] = None


class HospitalisationIn(BaseModel):
    patient_id: int
    service_id: Optional[int] = None
    medecin_id: Optional[int] = None
    chambre: Optional[str] = None
    date_entree: date
    date_sortie: Optional[date] = None
    motif: Optional[str] = None
    statut: str = "en_cours"


class ConstanteIn(BaseModel):
    patient_id: int
    hospitalisation_id: Optional[int] = None
    tension_arterielle: Optional[str] = None
    temperature: Optional[float] = None
    poids: Optional[float] = None
    pouls: Optional[int] = None
    saturation: Optional[int] = None
    notes: Optional[str] = None


class TransmissionIn(BaseModel):
    patient_id: int
    contenu: str


class SoinIn(BaseModel):
    patient_id: int
    libelle: str
    description: Optional[str] = None
    date_planifiee: datetime


class MessageIn(BaseModel):
    destinataire_id: int
    sujet: Optional[str] = None
    contenu: str


class MedecinProfilUpdate(BaseModel):
    biographie: Optional[str] = None
    sous_specialite: Optional[str] = None
    diplomes: Optional[str] = None
    experience_annees: Optional[int] = None
    horaires: Optional[str] = None
    contact_urgence: Optional[str] = None
    disponible: Optional[bool] = None


class PatientProfilUpdate(BaseModel):
    groupe_sanguin: Optional[str] = None
    allergies: Optional[str] = None
    antecedents: Optional[str] = None
    ville: Optional[str] = None
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None


# ── MedBrain structured schemas ──────────────────────────────────────────────

class ConditionIn(BaseModel):
    name: str
    clinical_status: str = "active"
    onset_date: Optional[date] = None


class ConditionOut(ConditionIn):
    id: int

    class Config:
        from_attributes = True


class MedicationIn(BaseModel):
    name: str
    code: Optional[str] = None
    status: str = "active"
    dosage_text: Optional[str] = None


class MedicationOut(MedicationIn):
    id: int

    class Config:
        from_attributes = True


class AllergyReactionOut(BaseModel):
    id: int
    reaction: str

    class Config:
        from_attributes = True


class AllergyIn(BaseModel):
    name: str
    criticality: str = "high"
    reactions: List[str] = []


class AllergyOut(BaseModel):
    id: int
    name: str
    criticality: str
    reactions: List[AllergyReactionOut] = []

    class Config:
        from_attributes = True


class ObservationIn(BaseModel):
    name: str
    value: Optional[str] = None
    unit: Optional[str] = None
    effective_date: Optional[date] = None
    category: str = "laboratory"


class ObservationOut(ObservationIn):
    id: int

    class Config:
        from_attributes = True


class ChatMessageItem(BaseModel):
    role: str   # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessageItem] = []


class GeneralChatRequest(BaseModel):
    message: str
    history: List[ChatMessageItem] = []
    patient_id: Optional[int] = None


class ConditionInitiale(BaseModel):
    name: str
    clinical_status: str = "active"
    onset_date: Optional[date] = None


class MedicationInitiale(BaseModel):
    name: str
    status: str = "active"
    dosage_text: Optional[str] = None


class AllergyInitiale(BaseModel):
    name: str
    criticality: str = "high"
    reactions: List[str] = []


class NouveauPatientIn(BaseModel):
    # Identity
    nom: str
    prenom: str
    email: EmailStr
    password: str
    telephone: Optional[str] = None
    adresse: Optional[str] = None
    ville: Optional[str] = None
    date_naissance: Optional[date] = None
    sexe: Optional[str] = None
    # Medical baseline (free text)
    groupe_sanguin: Optional[str] = None
    allergies: Optional[str] = None
    antecedents: Optional[str] = None
    # Structured MedBrain data (saved to DB + JSON immediately)
    conditions_initiales: List[ConditionInitiale] = []
    medications_initiales: List[MedicationInitiale] = []
    allergies_initiales: List[AllergyInitiale] = []


class RdvMedecinIn(BaseModel):
    patient_id: int
    date_rdv: date
    heure_rdv: time
    motif: Optional[str] = None
    type_consultation: str = "presentiel"
    notes: Optional[str] = None


class MedBrainPatientOut(BaseModel):
    patient_id: str
    name: str
    birthDate: Optional[date] = None
    gender: str
    deceasedDateTime: None = None
    conditions: List[ConditionOut] = []
    medications: List[MedicationOut] = []
    allergies: List[AllergyOut] = []
    observations: List[ObservationOut] = []
    procedures: List = []
    encounters: List = []
    immunizations: List = []
    devices: List = []
    diagnostic_reports: List = []
    imaging_studies: List = []
    clinical_notes: List = []

    class Config:
        from_attributes = True
