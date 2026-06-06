-- =====================================================================
-- Base de données : sih_db
-- Système d'Information Hospitalier - Clinique Internationale Tarik Ibn Ziad
-- MySQL 8.0+ / utf8mb4
-- =====================================================================

DROP DATABASE IF EXISTS sih_db;
CREATE DATABASE sih_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sih_db;

-- ----------------------- USERS -----------------------
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nom VARCHAR(120) NOT NULL,
  prenom VARCHAR(120) NOT NULL,
  telephone VARCHAR(40),
  adresse VARCHAR(255),
  photo VARCHAR(255),
  role ENUM('patient','medecin','infirmier','admin','direction') NOT NULL,
  actif BOOLEAN DEFAULT TRUE,
  derniere_connexion DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email),
  INDEX idx_role (role)
) ENGINE=InnoDB;

-- ----------------------- SERVICES --------------------
CREATE TABLE services (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(120) NOT NULL,
  description TEXT,
  etage VARCHAR(20),
  telephone VARCHAR(40),
  capacite_lits INT DEFAULT 0,
  chef_service_id INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------- MEDECINS --------------------
CREATE TABLE medecins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  specialite VARCHAR(120) NOT NULL,
  sous_specialite VARCHAR(120),
  biographie TEXT,
  diplomes TEXT,
  experience_annees INT DEFAULT 0,
  numero_ordre VARCHAR(60),
  horaires VARCHAR(255),
  contact_urgence VARCHAR(80),
  disponible BOOLEAN DEFAULT TRUE,
  service_id INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE services
  ADD CONSTRAINT fk_chef_service FOREIGN KEY (chef_service_id) REFERENCES medecins(id) ON DELETE SET NULL;

-- ----------------------- PATIENTS --------------------
CREATE TABLE patients (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  date_naissance DATE,
  sexe VARCHAR(10),
  groupe_sanguin VARCHAR(10),
  allergies TEXT,
  antecedents TEXT,
  medecin_traitant_id INT NULL,
  ville VARCHAR(120),
  medbrain_id VARCHAR(50) UNIQUE NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_traitant_id) REFERENCES medecins(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- PATIENT CONDITIONS (MedBrain) --------
CREATE TABLE patient_conditions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  clinical_status VARCHAR(50) DEFAULT 'active',
  onset_date DATE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  INDEX idx_cond_patient (patient_id)
) ENGINE=InnoDB;

-- ----------------------- PATIENT MEDICATIONS (MedBrain) -------
CREATE TABLE patient_medications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50),
  status VARCHAR(50) DEFAULT 'active',
  dosage_text VARCHAR(255),
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  INDEX idx_med_patient (patient_id)
) ENGINE=InnoDB;

-- ----------------------- PATIENT ALLERGIES (MedBrain) ---------
CREATE TABLE patient_allergies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  criticality VARCHAR(50) DEFAULT 'high',
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  INDEX idx_allergy_patient (patient_id)
) ENGINE=InnoDB;

CREATE TABLE patient_allergy_reactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  allergy_id INT NOT NULL,
  reaction VARCHAR(255) NOT NULL,
  FOREIGN KEY (allergy_id) REFERENCES patient_allergies(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------- PATIENT OBSERVATIONS (MedBrain) ------
CREATE TABLE patient_observations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  name VARCHAR(255) NOT NULL,
  value VARCHAR(100),
  unit VARCHAR(100),
  effective_date DATE,
  category VARCHAR(50) DEFAULT 'laboratory',
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  INDEX idx_obs_patient (patient_id)
) ENGINE=InnoDB;

-- ----------------------- INFIRMIERS ------------------
CREATE TABLE infirmiers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  poste VARCHAR(120),
  qualifications TEXT,
  service_id INT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- RENDEZ-VOUS -----------------
CREATE TABLE rendez_vous (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  date_rdv DATE NOT NULL,
  heure_rdv TIME NOT NULL,
  motif VARCHAR(255),
  type_consultation VARCHAR(30) DEFAULT 'presentiel',
  statut ENUM('planifie','confirme','annule','termine') DEFAULT 'planifie',
  notes TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE,
  INDEX idx_date_rdv (date_rdv),
  INDEX idx_statut (statut)
) ENGINE=InnoDB;

-- ----------------------- CONSULTATIONS ---------------
CREATE TABLE consultations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  rdv_id INT NULL,
  date_consultation DATETIME DEFAULT CURRENT_TIMESTAMP,
  motif VARCHAR(255),
  diagnostic TEXT,
  traitement TEXT,
  notes TEXT,
  compte_rendu TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE,
  FOREIGN KEY (rdv_id) REFERENCES rendez_vous(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- ORDONNANCES -----------------
CREATE TABLE ordonnances (
  id INT AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT NOT NULL,
  patient_id INT NOT NULL,
  medecin_id INT NOT NULL,
  date_emission DATETIME DEFAULT CURRENT_TIMESTAMP,
  notes TEXT,
  FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE ordonnance_medicaments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ordonnance_id INT NOT NULL,
  medicament VARCHAR(255) NOT NULL,
  dosage VARCHAR(120),
  duree VARCHAR(120),
  instructions TEXT,
  FOREIGN KEY (ordonnance_id) REFERENCES ordonnances(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------- HISTORIQUE MEDICAL ----------
CREATE TABLE historique_medical (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  medecin_id INT NULL,
  type_evenement ENUM('consultation','hospitalisation','examen','chirurgie','vaccin') NOT NULL,
  titre VARCHAR(255) NOT NULL,
  description TEXT,
  date_evenement DATE NOT NULL,
  document_url VARCHAR(255),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- HOSPITALISATIONS ------------
CREATE TABLE hospitalisations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  service_id INT NULL,
  medecin_id INT NULL,
  chambre VARCHAR(40),
  date_entree DATE NOT NULL,
  date_sortie DATE,
  motif TEXT,
  statut VARCHAR(30) DEFAULT 'en_cours',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (service_id) REFERENCES services(id) ON DELETE SET NULL,
  FOREIGN KEY (medecin_id) REFERENCES medecins(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- CONSTANTES VITALES ----------
CREATE TABLE constantes_vitales (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  infirmier_id INT NULL,
  hospitalisation_id INT NULL,
  tension_arterielle VARCHAR(20),
  temperature FLOAT,
  poids FLOAT,
  pouls INT,
  saturation INT,
  notes TEXT,
  date_mesure DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (infirmier_id) REFERENCES infirmiers(id) ON DELETE SET NULL,
  FOREIGN KEY (hospitalisation_id) REFERENCES hospitalisations(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- TRANSMISSIONS ---------------
CREATE TABLE transmissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  infirmier_id INT NULL,
  contenu TEXT NOT NULL,
  date_transmission DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (infirmier_id) REFERENCES infirmiers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- SOINS -----------------------
CREATE TABLE soins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id INT NOT NULL,
  infirmier_id INT NULL,
  libelle VARCHAR(255) NOT NULL,
  description TEXT,
  date_planifiee DATETIME NOT NULL,
  date_realisee DATETIME,
  statut VARCHAR(30) DEFAULT 'planifie',
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (infirmier_id) REFERENCES infirmiers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- CANDIDATURES ----------------
CREATE TABLE candidatures (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nom VARCHAR(120) NOT NULL,
  prenom VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  telephone VARCHAR(40),
  date_naissance DATE,
  ville VARCHAR(120),
  categorie ENUM('medical','paramedical','administratif','technique','spontane') NOT NULL,
  poste_souhaite VARCHAR(255),
  specialite VARCHAR(120),
  niveau_etudes VARCHAR(120),
  diplome_principal VARCHAR(255),
  annees_experience INT DEFAULT 0,
  lettre_motivation TEXT,
  cv_url VARCHAR(255),
  statut ENUM('en_attente','en_cours','accepte','refuse','liste_attente') DEFAULT 'en_attente',
  notes_internes TEXT,
  admin_responsable_id INT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (admin_responsable_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------- MESSAGES --------------------
CREATE TABLE messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  expediteur_id INT NOT NULL,
  destinataire_id INT NOT NULL,
  sujet VARCHAR(255),
  contenu TEXT NOT NULL,
  lu BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (expediteur_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (destinataire_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------- NOTIFICATIONS ---------------
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  titre VARCHAR(255) NOT NULL,
  contenu TEXT,
  lu BOOLEAN DEFAULT FALSE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------- AUDIT LOGS ------------------
CREATE TABLE audit_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  action VARCHAR(120) NOT NULL,
  entite VARCHAR(120),
  entite_id INT,
  details TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
