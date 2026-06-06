from sqlalchemy import (
    Column, Integer, String, Text, DateTime, Date, Time, Boolean,
    ForeignKey, Enum as SAEnum, Float
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
import enum
from .database import Base


class RoleEnum(str, enum.Enum):
    patient = "patient"
    medecin = "medecin"
    infirmier = "infirmier"
    admin = "admin"
    direction = "direction"


class RdvStatut(str, enum.Enum):
    planifie = "planifie"
    confirme = "confirme"
    annule = "annule"
    termine = "termine"


class CandidatureStatut(str, enum.Enum):
    en_attente = "en_attente"
    en_cours = "en_cours"
    accepte = "accepte"
    refuse = "refuse"
    liste_attente = "liste_attente"


class CandidatureCategorie(str, enum.Enum):
    medical = "medical"
    paramedical = "paramedical"
    administratif = "administratif"
    technique = "technique"
    spontane = "spontane"


class HistoriqueType(str, enum.Enum):
    consultation = "consultation"
    hospitalisation = "hospitalisation"
    examen = "examen"
    chirurgie = "chirurgie"
    vaccin = "vaccin"


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(190), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    nom = Column(String(120), nullable=False)
    prenom = Column(String(120), nullable=False)
    telephone = Column(String(40))
    adresse = Column(String(255))
    photo = Column(String(255))
    role = Column(SAEnum(RoleEnum), nullable=False)
    actif = Column(Boolean, default=True)
    derniere_connexion = Column(DateTime)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient", back_populates="user", uselist=False, cascade="all, delete-orphan")
    medecin = relationship("Medecin", back_populates="user", uselist=False, cascade="all, delete-orphan")
    infirmier = relationship("Infirmier", back_populates="user", uselist=False, cascade="all, delete-orphan")


class Service(Base):
    __tablename__ = "services"
    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(120), nullable=False)
    description = Column(Text)
    etage = Column(String(20))
    telephone = Column(String(40))
    capacite_lits = Column(Integer, default=0)
    chef_service_id = Column(Integer, ForeignKey("medecins.id", ondelete="SET NULL"))
    created_at = Column(DateTime, server_default=func.now())

    medecins = relationship("Medecin", back_populates="service", foreign_keys="Medecin.service_id")
    infirmiers = relationship("Infirmier", back_populates="service")
    chef = relationship("Medecin", foreign_keys=[chef_service_id], post_update=True)


class Medecin(Base):
    __tablename__ = "medecins"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    specialite = Column(String(120), nullable=False)
    sous_specialite = Column(String(120))
    biographie = Column(Text)
    diplomes = Column(Text)
    experience_annees = Column(Integer, default=0)
    numero_ordre = Column(String(60))
    horaires = Column(String(255))
    contact_urgence = Column(String(80))
    disponible = Column(Boolean, default=True)
    service_id = Column(Integer, ForeignKey("services.id", ondelete="SET NULL"))

    user = relationship("User", back_populates="medecin")
    service = relationship("Service", back_populates="medecins", foreign_keys=[service_id])


class Patient(Base):
    __tablename__ = "patients"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    date_naissance = Column(Date)
    sexe = Column(String(10))
    groupe_sanguin = Column(String(10))
    allergies = Column(Text)
    antecedents = Column(Text)
    medecin_traitant_id = Column(Integer, ForeignKey("medecins.id", ondelete="SET NULL"))
    ville = Column(String(120))
    medbrain_id = Column(String(50), unique=True)

    user = relationship("User", back_populates="patient")
    medecin_traitant = relationship("Medecin")
    conditions = relationship("PatientCondition", back_populates="patient", cascade="all, delete-orphan")
    medications = relationship("PatientMedication", back_populates="patient", cascade="all, delete-orphan")
    structured_allergies = relationship("PatientAllergy", back_populates="patient", cascade="all, delete-orphan")
    observations = relationship("PatientObservation", back_populates="patient", cascade="all, delete-orphan")


class PatientCondition(Base):
    __tablename__ = "patient_conditions"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    clinical_status = Column(String(50), default="active")
    onset_date = Column(Date)

    patient = relationship("Patient", back_populates="conditions")


class PatientMedication(Base):
    __tablename__ = "patient_medications"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    code = Column(String(50))
    status = Column(String(50), default="active")
    dosage_text = Column(String(255))

    patient = relationship("Patient", back_populates="medications")


class PatientAllergy(Base):
    __tablename__ = "patient_allergies"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    criticality = Column(String(50), default="high")

    patient = relationship("Patient", back_populates="structured_allergies")
    reactions = relationship("PatientAllergyReaction", back_populates="allergy", cascade="all, delete-orphan")


class PatientAllergyReaction(Base):
    __tablename__ = "patient_allergy_reactions"
    id = Column(Integer, primary_key=True, index=True)
    allergy_id = Column(Integer, ForeignKey("patient_allergies.id", ondelete="CASCADE"), nullable=False)
    reaction = Column(String(255), nullable=False)

    allergy = relationship("PatientAllergy", back_populates="reactions")


class PatientObservation(Base):
    __tablename__ = "patient_observations"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(255), nullable=False)
    value = Column(String(100))
    unit = Column(String(100))
    effective_date = Column(Date)
    category = Column(String(50), default="laboratory")

    patient = relationship("Patient", back_populates="observations")


class Infirmier(Base):
    __tablename__ = "infirmiers"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    poste = Column(String(120))
    qualifications = Column(Text)
    service_id = Column(Integer, ForeignKey("services.id", ondelete="SET NULL"))

    user = relationship("User", back_populates="infirmier")
    service = relationship("Service", back_populates="infirmiers")


class RendezVous(Base):
    __tablename__ = "rendez_vous"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    medecin_id = Column(Integer, ForeignKey("medecins.id", ondelete="CASCADE"), nullable=False)
    date_rdv = Column(Date, nullable=False)
    heure_rdv = Column(Time, nullable=False)
    motif = Column(String(255))
    type_consultation = Column(String(30), default="presentiel")
    statut = Column(SAEnum(RdvStatut), default=RdvStatut.planifie)
    notes = Column(Text)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    patient = relationship("Patient")
    medecin = relationship("Medecin")


class Consultation(Base):
    __tablename__ = "consultations"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    medecin_id = Column(Integer, ForeignKey("medecins.id", ondelete="CASCADE"), nullable=False)
    rdv_id = Column(Integer, ForeignKey("rendez_vous.id", ondelete="SET NULL"))
    date_consultation = Column(DateTime, server_default=func.now())
    motif = Column(String(255))
    diagnostic = Column(Text)
    traitement = Column(Text)
    notes = Column(Text)
    compte_rendu = Column(Text)
    created_at = Column(DateTime, server_default=func.now())

    patient = relationship("Patient")
    medecin = relationship("Medecin")
    rdv = relationship("RendezVous")
    ordonnances = relationship("Ordonnance", back_populates="consultation", cascade="all, delete-orphan")


class Ordonnance(Base):
    __tablename__ = "ordonnances"
    id = Column(Integer, primary_key=True, index=True)
    consultation_id = Column(Integer, ForeignKey("consultations.id", ondelete="CASCADE"), nullable=False)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    medecin_id = Column(Integer, ForeignKey("medecins.id", ondelete="CASCADE"), nullable=False)
    date_emission = Column(DateTime, server_default=func.now())
    notes = Column(Text)

    consultation = relationship("Consultation", back_populates="ordonnances")
    medicaments = relationship("OrdonnanceMedicament", back_populates="ordonnance", cascade="all, delete-orphan")


class OrdonnanceMedicament(Base):
    __tablename__ = "ordonnance_medicaments"
    id = Column(Integer, primary_key=True, index=True)
    ordonnance_id = Column(Integer, ForeignKey("ordonnances.id", ondelete="CASCADE"), nullable=False)
    medicament = Column(String(255), nullable=False)
    dosage = Column(String(120))
    duree = Column(String(120))
    instructions = Column(Text)

    ordonnance = relationship("Ordonnance", back_populates="medicaments")


class HistoriqueMedical(Base):
    __tablename__ = "historique_medical"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    medecin_id = Column(Integer, ForeignKey("medecins.id", ondelete="SET NULL"))
    type_evenement = Column(SAEnum(HistoriqueType), nullable=False)
    titre = Column(String(255), nullable=False)
    description = Column(Text)
    date_evenement = Column(Date, nullable=False)
    document_url = Column(String(255))
    created_at = Column(DateTime, server_default=func.now())

    patient = relationship("Patient")
    medecin = relationship("Medecin")


class Hospitalisation(Base):
    __tablename__ = "hospitalisations"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    service_id = Column(Integer, ForeignKey("services.id", ondelete="SET NULL"))
    medecin_id = Column(Integer, ForeignKey("medecins.id", ondelete="SET NULL"))
    chambre = Column(String(40))
    date_entree = Column(Date, nullable=False)
    date_sortie = Column(Date)
    motif = Column(Text)
    statut = Column(String(30), default="en_cours")
    created_at = Column(DateTime, server_default=func.now())

    patient = relationship("Patient")
    service = relationship("Service")
    medecin = relationship("Medecin")


class ConstanteVitale(Base):
    __tablename__ = "constantes_vitales"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    infirmier_id = Column(Integer, ForeignKey("infirmiers.id", ondelete="SET NULL"))
    hospitalisation_id = Column(Integer, ForeignKey("hospitalisations.id", ondelete="SET NULL"))
    tension_arterielle = Column(String(20))
    temperature = Column(Float)
    poids = Column(Float)
    pouls = Column(Integer)
    saturation = Column(Integer)
    notes = Column(Text)
    date_mesure = Column(DateTime, server_default=func.now())

    patient = relationship("Patient")
    infirmier = relationship("Infirmier")
    hospitalisation = relationship("Hospitalisation")


class Transmission(Base):
    __tablename__ = "transmissions"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    infirmier_id = Column(Integer, ForeignKey("infirmiers.id", ondelete="SET NULL"))
    contenu = Column(Text, nullable=False)
    date_transmission = Column(DateTime, server_default=func.now())

    patient = relationship("Patient")
    infirmier = relationship("Infirmier")


class Soin(Base):
    __tablename__ = "soins"
    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id", ondelete="CASCADE"), nullable=False)
    infirmier_id = Column(Integer, ForeignKey("infirmiers.id", ondelete="SET NULL"))
    libelle = Column(String(255), nullable=False)
    description = Column(Text)
    date_planifiee = Column(DateTime, nullable=False)
    date_realisee = Column(DateTime)
    statut = Column(String(30), default="planifie")

    patient = relationship("Patient")
    infirmier = relationship("Infirmier")


class Candidature(Base):
    __tablename__ = "candidatures"
    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(120), nullable=False)
    prenom = Column(String(120), nullable=False)
    email = Column(String(190), nullable=False)
    telephone = Column(String(40))
    date_naissance = Column(Date)
    ville = Column(String(120))
    categorie = Column(SAEnum(CandidatureCategorie), nullable=False)
    poste_souhaite = Column(String(255))
    specialite = Column(String(120))
    niveau_etudes = Column(String(120))
    diplome_principal = Column(String(255))
    annees_experience = Column(Integer, default=0)
    lettre_motivation = Column(Text)
    cv_url = Column(String(255))
    statut = Column(SAEnum(CandidatureStatut), default=CandidatureStatut.en_attente)
    notes_internes = Column(Text)
    admin_responsable_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())


class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    expediteur_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    destinataire_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    sujet = Column(String(255))
    contenu = Column(Text, nullable=False)
    lu = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())


class Notification(Base):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    titre = Column(String(255), nullable=False)
    contenu = Column(Text)
    lu = Column(Boolean, default=False)
    created_at = Column(DateTime, server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    action = Column(String(120), nullable=False)
    entite = Column(String(120))
    entite_id = Column(Integer)
    details = Column(Text)
    created_at = Column(DateTime, server_default=func.now())
