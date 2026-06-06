-- ============================================================
-- Données de démonstration - SIH CITZ
-- Mot de passe par défaut pour tous les comptes : Citz@2025
-- Hash bcrypt correspondant : $2b$12$KIXp0J7l5gG5z3Q8X7cZ6e6F.oVYxTgK1pKQ4MzC5w7Q8r1bHvPkW
-- ============================================================
USE sih_db;

-- Hash bcrypt pour "Citz@2025"
SET @pw = '$2b$12$EYWlMpgkkwrd77klhtVwRu6sXaO3uGwjwZXpp.ZyxOF5r6y9sOuy6';

-- ---------- SERVICES ----------
INSERT INTO services (nom, description, etage, telephone, capacite_lits) VALUES
('Cardiologie', 'Service de cardiologie et soins intensifs cardiaques', '2', '0537000201', 20),
('Pédiatrie', 'Service de pédiatrie générale et néonatalogie', '1', '0537000202', 25),
('Chirurgie générale', 'Bloc opératoire et chirurgie générale', '3', '0537000203', 15),
('Urgences', 'Service des urgences 24h/24', '0', '0537000204', 12),
('Gynécologie-Obstétrique', 'Maternité et gynécologie', '2', '0537000205', 18),
('Médecine interne', 'Service de médecine interne polyvalente', '1', '0537000206', 22);

-- ---------- ADMIN ----------
INSERT INTO users (email, password_hash, nom, prenom, telephone, role) VALUES
('admin@citz.ma', @pw, 'Bennani', 'Karim', '0600000001', 'admin'),
('direction@citz.ma', @pw, 'El Alami', 'Fatima', '0600000002', 'direction');

-- ---------- MEDECINS (users) ----------
INSERT INTO users (email, password_hash, nom, prenom, telephone, role) VALUES
('dr.haddad@citz.ma', @pw, 'Haddad', 'Youssef', '0600000010', 'medecin'),
('dr.benali@citz.ma', @pw, 'Benali', 'Salma', '0600000011', 'medecin'),
('dr.tazi@citz.ma', @pw, 'Tazi', 'Omar', '0600000012', 'medecin'),
('dr.fassi@citz.ma', @pw, 'Fassi', 'Nadia', '0600000013', 'medecin'),
('dr.idrissi@citz.ma', @pw, 'Idrissi', 'Hassan', '0600000014', 'medecin');

INSERT INTO medecins (user_id, specialite, sous_specialite, biographie, diplomes, experience_annees, numero_ordre, horaires, disponible, service_id) VALUES
((SELECT id FROM users WHERE email='dr.haddad@citz.ma'), 'Cardiologie', 'Cardiologie interventionnelle', 'Spécialiste en cardiologie depuis 15 ans, formé à Paris.', 'Doctorat en Médecine, DESC Cardiologie', 15, 'M-12345', 'Lun-Ven 9h-17h', TRUE, 1),
((SELECT id FROM users WHERE email='dr.benali@citz.ma'), 'Pédiatrie', 'Néonatalogie', 'Pédiatre passionnée par la néonatalogie.', 'Doctorat en Médecine, DES Pédiatrie', 10, 'M-12346', 'Lun-Sam 8h-14h', TRUE, 2),
((SELECT id FROM users WHERE email='dr.tazi@citz.ma'), 'Chirurgie générale', 'Chirurgie viscérale', 'Chirurgien expérimenté, plus de 2000 interventions.', 'Doctorat en Médecine, DES Chirurgie', 18, 'M-12347', 'Mar-Sam 8h-16h', TRUE, 3),
((SELECT id FROM users WHERE email='dr.fassi@citz.ma'), 'Gynécologie-Obstétrique', 'Obstétrique', 'Gynécologue obstétricienne, spécialiste grossesses à risque.', 'Doctorat en Médecine, DES Gynéco', 12, 'M-12348', 'Lun-Ven 9h-17h', TRUE, 5),
((SELECT id FROM users WHERE email='dr.idrissi@citz.ma'), 'Médecine interne', NULL, 'Médecin interniste polyvalent.', 'Doctorat en Médecine', 8, 'M-12349', 'Lun-Ven 8h-16h', TRUE, 6);

UPDATE services SET chef_service_id = (SELECT id FROM medecins WHERE user_id=(SELECT id FROM users WHERE email='dr.haddad@citz.ma')) WHERE id=1;
UPDATE services SET chef_service_id = (SELECT id FROM medecins WHERE user_id=(SELECT id FROM users WHERE email='dr.benali@citz.ma')) WHERE id=2;
UPDATE services SET chef_service_id = (SELECT id FROM medecins WHERE user_id=(SELECT id FROM users WHERE email='dr.tazi@citz.ma')) WHERE id=3;

-- ---------- INFIRMIERS ----------
INSERT INTO users (email, password_hash, nom, prenom, telephone, role) VALUES
('inf.mansouri@citz.ma', @pw, 'Mansouri', 'Aicha', '0600000020', 'infirmier'),
('inf.karam@citz.ma', @pw, 'Karam', 'Younes', '0600000021', 'infirmier'),
('inf.zahra@citz.ma', @pw, 'Zahra', 'Imane', '0600000022', 'infirmier');

INSERT INTO infirmiers (user_id, poste, qualifications, service_id) VALUES
((SELECT id FROM users WHERE email='inf.mansouri@citz.ma'), 'Infirmière diplômée d''État', 'Diplôme d''État Infirmier - 8 ans d''expérience', 1),
((SELECT id FROM users WHERE email='inf.karam@citz.ma'), 'Infirmier urgentiste', 'Diplôme d''État Infirmier, spécialisation urgences', 4),
((SELECT id FROM users WHERE email='inf.zahra@citz.ma'), 'Infirmière pédiatrique', 'Diplôme d''État Infirmier - spécialité pédiatrique', 2);

-- ---------- PATIENTS ----------
INSERT INTO users (email, password_hash, nom, prenom, telephone, adresse, role) VALUES
('patient1@example.com', @pw, 'Amrani', 'Mohamed', '0611111111', 'Témara, Maroc', 'patient'),
('patient2@example.com', @pw, 'Berrada', 'Leila', '0611111112', 'Rabat, Maroc', 'patient'),
('patient3@example.com', @pw, 'Cherkaoui', 'Ahmed', '0611111113', 'Témara, Maroc', 'patient'),
('patient4@example.com', @pw, 'Doukkali', 'Sara', '0611111114', 'Skhirat, Maroc', 'patient');

INSERT INTO patients (user_id, date_naissance, sexe, groupe_sanguin, allergies, antecedents, ville, medecin_traitant_id) VALUES
((SELECT id FROM users WHERE email='patient1@example.com'), '1985-04-12', 'M', 'O+', 'Pénicilline', 'Hypertension artérielle', 'Témara', 1),
((SELECT id FROM users WHERE email='patient2@example.com'), '1990-08-25', 'F', 'A+', 'Aucune', 'Asthme léger', 'Rabat', 5),
((SELECT id FROM users WHERE email='patient3@example.com'), '1978-01-30', 'M', 'B+', 'Aspirine', 'Diabète type 2', 'Témara', 1),
((SELECT id FROM users WHERE email='patient4@example.com'), '1995-06-18', 'F', 'AB+', 'Aucune', 'Aucun antécédent notable', 'Skhirat', 4);

-- ---------- RENDEZ-VOUS ----------
INSERT INTO rendez_vous (patient_id, medecin_id, date_rdv, heure_rdv, motif, type_consultation, statut) VALUES
(1, 1, CURDATE() + INTERVAL 2 DAY, '10:00:00', 'Contrôle cardiologique', 'presentiel', 'planifie'),
(2, 5, CURDATE() + INTERVAL 1 DAY, '14:30:00', 'Consultation gynécologique', 'presentiel', 'confirme'),
(3, 1, CURDATE() + INTERVAL 5 DAY, '11:00:00', 'Suivi diabète et tension', 'presentiel', 'planifie'),
(4, 4, CURDATE() - INTERVAL 7 DAY, '09:00:00', 'Consultation', 'presentiel', 'termine'),
(1, 1, CURDATE() - INTERVAL 30 DAY, '10:00:00', 'Bilan annuel', 'presentiel', 'termine');

-- ---------- CONSULTATIONS ----------
INSERT INTO consultations (patient_id, medecin_id, rdv_id, motif, diagnostic, traitement, compte_rendu) VALUES
(4, 4, 4, 'Consultation', 'État général satisfaisant', 'Vitamine D 1000 UI', 'Patient en bonne santé. Recommandation de bilan annuel.'),
(1, 1, 5, 'Bilan annuel', 'Hypertension stable, traitement à poursuivre', 'Amlodipine 5mg', 'Tension stable. Poursuivre traitement et hygiène de vie.');

-- ---------- ORDONNANCES ----------
INSERT INTO ordonnances (consultation_id, patient_id, medecin_id, notes) VALUES
(2, 1, 1, 'Renouveler dans 3 mois');

INSERT INTO ordonnance_medicaments (ordonnance_id, medicament, dosage, duree, instructions) VALUES
(1, 'Amlodipine', '5 mg', '90 jours', '1 comprimé le matin'),
(1, 'Paracétamol', '1000 mg', '7 jours', 'Si douleur, 1 comprimé toutes les 8h');

-- ---------- HISTORIQUE MEDICAL ----------
INSERT INTO historique_medical (patient_id, medecin_id, type_evenement, titre, description, date_evenement) VALUES
(1, 1, 'consultation', 'Bilan annuel', 'Bilan complet réalisé.', CURDATE() - INTERVAL 30 DAY),
(1, 1, 'examen', 'Échographie cardiaque', 'Résultats normaux.', CURDATE() - INTERVAL 60 DAY),
(3, 1, 'vaccin', 'Vaccin grippe saisonnière', 'Vaccin administré.', CURDATE() - INTERVAL 90 DAY);

-- ---------- HOSPITALISATIONS ----------
INSERT INTO hospitalisations (patient_id, service_id, medecin_id, chambre, date_entree, motif, statut) VALUES
(2, 5, 4, '205', CURDATE() - INTERVAL 2 DAY, 'Surveillance grossesse', 'en_cours'),
(3, 1, 1, '108', CURDATE() - INTERVAL 1 DAY, 'Décompensation cardiaque', 'en_cours');

-- ---------- CONSTANTES VITALES ----------
INSERT INTO constantes_vitales (patient_id, infirmier_id, hospitalisation_id, tension_arterielle, temperature, poids, pouls, saturation, notes) VALUES
(2, 1, 1, '120/80', 36.8, 68.5, 78, 98, 'Patiente stable'),
(3, 1, 2, '145/90', 37.1, 82.0, 85, 96, 'Surveillance tension');

-- ---------- TRANSMISSIONS ----------
INSERT INTO transmissions (patient_id, infirmier_id, contenu) VALUES
(2, 1, 'Patiente calme, RAS sur la nuit. Petit-déjeuner pris.'),
(3, 1, 'Patient se plaint de légère douleur thoracique. À surveiller.');

-- ---------- SOINS ----------
INSERT INTO soins (patient_id, infirmier_id, libelle, description, date_planifiee, statut) VALUES
(2, 1, 'Prise de tension', 'Mesure de la tension artérielle', NOW() + INTERVAL 2 HOUR, 'planifie'),
(3, 1, 'Administration médicament', 'Amlodipine 5mg', NOW() + INTERVAL 4 HOUR, 'planifie'),
(2, 1, 'Toilette', 'Toilette du matin', NOW() - INTERVAL 4 HOUR, 'realise');

UPDATE soins SET date_realisee = NOW() - INTERVAL 4 HOUR WHERE statut='realise';

-- ---------- CANDIDATURES ----------
INSERT INTO candidatures (nom, prenom, email, telephone, ville, categorie, poste_souhaite, specialite, niveau_etudes, diplome_principal, annees_experience, lettre_motivation, statut) VALUES
('El Khattabi', 'Rachid', 'rachid.k@example.com', '0612345678', 'Casablanca', 'medical', 'Médecin cardiologue', 'Cardiologie', 'Bac+8', 'Doctorat en Médecine', 5, 'Je souhaite rejoindre votre équipe pour mettre mes compétences au service des patients.', 'en_attente'),
('Saadi', 'Khadija', 'khadija.s@example.com', '0612345679', 'Témara', 'paramedical', 'Infirmière', NULL, 'Bac+3', 'Diplôme d''État Infirmier', 3, 'Passionnée par les soins infirmiers, je serais honorée de rejoindre votre clinique.', 'en_cours'),
('Tahiri', 'Amine', 'amine.t@example.com', '0612345680', 'Rabat', 'administratif', 'Comptable', NULL, 'Bac+5', 'Master en finance', 7, 'Expérience confirmée en gestion comptable hospitalière.', 'en_attente');

-- ---------- NOTIFICATIONS ----------
INSERT INTO notifications (user_id, titre, contenu) VALUES
((SELECT id FROM users WHERE email='patient1@example.com'), 'Rendez-vous à venir', 'Vous avez un rendez-vous dans 2 jours avec Dr Haddad.'),
((SELECT id FROM users WHERE email='patient2@example.com'), 'Confirmation RDV', 'Votre rendez-vous de demain est confirmé.');

-- ---------- PATIENTS MEDBRAIN (test_patient.json) ----------

-- test-001 : Test Patient (Hypertension / Ibuprofen)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test001@medbrain.ma', @pw, 'Patient', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1960-01-01', 'M', 'test-001', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES (@pid, 'Hypertension', 'active', '2010-01-01');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES (@pid, 'Ibuprofen', '310965', 'active', '400mg daily');

-- test-002 : Test Patient 2 (Hypertension + AFib / Warfarin + Ibuprofen)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test002@medbrain.ma', @pw, 'Patient 2', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1960-01-01', 'M', 'test-002', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Hypertension', 'active', '2010-01-01'),
  (@pid, 'Atrial Fibrillation', 'active', '2018-06-01');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Warfarin', NULL, 'active', '5mg daily'),
  (@pid, 'Ibuprofen', '310965', 'active', '400mg daily');

-- test-003 : Test Patient 3 (High Cholesterol + Bacterial Infection / Simvastatin + Clarithromycin)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test003@medbrain.ma', @pw, 'Patient 3', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1955-03-15', 'F', 'test-003', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'High Cholesterol', 'active', '2015-01-01'),
  (@pid, 'Bacterial Infection', 'active', '2024-01-01');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Simvastatin', NULL, 'active', '40mg daily'),
  (@pid, 'Clarithromycin', NULL, 'active', '500mg twice daily');

-- test-004 : Test Patient 4 (UTI + Mono + AFib / Amoxicillin + Warfarin | Penicillin allergy | INR + Creatinine)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test004@medbrain.ma', @pw, 'Patient 4', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1962-07-20', 'F', 'test-004', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Urinary Tract Infection', 'active', '2024-03-01'),
  (@pid, 'Infectious Mononucleosis', 'active', '2024-02-20'),
  (@pid, 'Atrial Fibrillation', 'active', '2019-05-10');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Amoxicillin', NULL, 'active', '500mg three times daily'),
  (@pid, 'Warfarin', NULL, 'active', '5mg daily');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Penicillin', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'anaphylaxis'), (@aid, 'urticaria');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'INR', '2.4', 'ratio', '2024-03-05', 'laboratory'),
  (@pid, 'Creatinine', '0.9', 'mg/dL', '2024-03-05', 'laboratory');

-- test-005 : Test Patient 5 (Diabetes + CKD3 + Heart Failure / Metformin + Ibuprofen | Sulfonamides allergy | eGFR + Creatinine + Potassium)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test005@medbrain.ma', @pw, 'Patient 5', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1948-11-03', 'M', 'test-005', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Type 2 Diabetes', 'active', '2010-06-01'),
  (@pid, 'Chronic Kidney Disease Stage 3', 'active', '2018-03-15'),
  (@pid, 'Heart Failure', 'active', '2020-09-10');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Metformin', NULL, 'active', '1000mg twice daily'),
  (@pid, 'Ibuprofen', NULL, 'active', '400mg three times daily');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Sulfonamides', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'Stevens-Johnson syndrome'), (@aid, 'rash');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'eGFR', '38', 'mL/min/1.73m2', '2024-03-01', 'laboratory'),
  (@pid, 'Creatinine', '2.1', 'mg/dL', '2024-03-01', 'laboratory'),
  (@pid, 'Potassium', '5.1', 'mEq/L', '2024-03-01', 'laboratory');

-- test-006 : Test Patient 6 (Asthma / Propranolol | Penicillin allergy)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test006@medbrain.ma', @pw, 'Patient 6', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1955-04-20', 'F', 'test-006', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES (@pid, 'Asthma', 'active', '1998-03-10');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES (@pid, 'Propranolol', NULL, 'active', '40mg twice daily');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Penicillin', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'anaphylaxis'), (@aid, 'urticaria');

-- test-007 : Test Patient 7 (Hypertension + CKD3 / Lisinopril + Amoxicillin | Penicillin allergy | eGFR + Potassium + Creatinine)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('test007@medbrain.ma', @pw, 'Patient 7', 'Test', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1960-08-15', 'M', 'test-007', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Hypertension', 'active', '2015-01-10'),
  (@pid, 'Chronic Kidney Disease Stage 3', 'active', '2019-06-20');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Lisinopril', NULL, 'active', '10mg once daily'),
  (@pid, 'Amoxicillin', NULL, 'active', '500mg three times daily');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Penicillin', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'anaphylaxis'), (@aid, 'angioedema');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'eGFR', '35', 'mL/min/1.73m2', '2024-01-15', 'laboratory'),
  (@pid, 'Potassium', '5.4', 'mEq/L', '2024-01-15', 'laboratory'),
  (@pid, 'Creatinine', '2.3', 'mg/dL', '2024-01-15', 'laboratory');

-- test-008 : Youssef Benali (Diabetes + Hypertension + Bacterial Infection / Glucophage + Flagyl | Glycémie + Creatinine + eGFR)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('ybenali@medbrain.ma', @pw, 'Benali', 'Youssef', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1958-04-12', 'M', 'test-008', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Type 2 Diabetes', 'active', '2012-03-10'),
  (@pid, 'Hypertension', 'active', '2014-07-01'),
  (@pid, 'Bacterial Infection', 'active', '2024-03-15');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Glucophage 1000mg', NULL, 'active', '1000mg deux fois par jour'),
  (@pid, 'Flagyl 500mg', NULL, 'active', '500mg trois fois par jour');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'Glycémie à jeun', '1.85', 'g/L', '2024-03-10', 'laboratory'),
  (@pid, 'Creatinine', '1.1', 'mg/dL', '2024-03-10', 'laboratory'),
  (@pid, 'eGFR', '62', 'mL/min/1.73m2', '2024-03-10', 'laboratory');

-- test-009 : Fatima Chakir (AFib + Asthma + Bacterial Infection / Sintrom + Aspirine + Clamoxyl | Penicillin allergy | INR + Creatinine)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('fchakir@medbrain.ma', @pw, 'Chakir', 'Fatima', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1965-08-22', 'F', 'test-009', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Atrial Fibrillation', 'active', '2019-03-10'),
  (@pid, 'Asthma', 'active', '2005-06-15'),
  (@pid, 'Bacterial Infection', 'active', '2024-03-20');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Sintrom 4mg', NULL, 'active', '4mg par jour'),
  (@pid, 'Aspirine 100mg', NULL, 'active', '100mg par jour'),
  (@pid, 'Clamoxyl 500mg', NULL, 'active', '500mg trois fois par jour');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Penicillin', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'anaphylaxis'), (@aid, 'urticaria');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'INR', '2.8', 'ratio', '2024-03-18', 'laboratory'),
  (@pid, 'Creatinine', '0.9', 'mg/dL', '2024-03-18', 'laboratory');

-- ALRT-772 : Omar El Amrani (HTA + ICC + Infection Urinaire / Spironolactone + Bactrim + Lisinopril | Sulfamides allergy | K+ + Créatinine)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('oelamrani@medbrain.ma', @pw, 'El Amrani', 'Omar', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1958-11-03', 'M', 'ALRT-772', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Hypertension Artérielle', 'active', '2015-02-10'),
  (@pid, 'Insuffisance Cardiaque Congestive', 'active', '2022-11-20'),
  (@pid, 'Infection Urinaire', 'active', '2024-04-10');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Spironolactone 25mg', NULL, 'active', '25mg une fois par jour'),
  (@pid, 'Bactrim Forte (Sulfaméthoxazole/Triméthoprime)', NULL, 'active', '800mg/160mg deux fois par jour'),
  (@pid, 'Lisinopril 10mg', NULL, 'active', '10mg par jour');
INSERT INTO patient_allergies (patient_id, name, criticality) VALUES (@pid, 'Sulfamides (Sulfonamides)', 'high');
SET @aid = LAST_INSERT_ID();
INSERT INTO patient_allergy_reactions (allergy_id, reaction) VALUES (@aid, 'Stevens-Johnson Syndrome'), (@aid, 'Angioedema');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'Potassium (K+)', '6.2', 'mmol/L', '2024-04-12', 'laboratory'),
  (@pid, 'Créatinine', '2.1', 'mg/dL', '2024-04-12', 'laboratory');

-- ALRT-998 : Jean-Pierre Durand (Insuffisance Cardiaque + Arthrose / Ramipril + Furosémide + Diclofénac + Warfarine | Créatinine + INR + PA Systolique)
INSERT INTO users (email, password_hash, nom, prenom, role) VALUES ('jpdurand@medbrain.ma', @pw, 'Durand', 'Jean-Pierre', 'patient');
INSERT INTO patients (user_id, date_naissance, sexe, medbrain_id, medecin_traitant_id) VALUES (LAST_INSERT_ID(), '1952-05-14', 'M', 'ALRT-998', 1);
SET @pid = LAST_INSERT_ID();
INSERT INTO patient_conditions (patient_id, name, clinical_status, onset_date) VALUES
  (@pid, 'Insuffisance Cardiaque', 'active', '2020-11-05'),
  (@pid, 'Arthrose Sévère', 'active', '2018-02-12');
INSERT INTO patient_medications (patient_id, name, code, status, dosage_text) VALUES
  (@pid, 'Ramipril 5mg', NULL, 'active', '5mg par jour'),
  (@pid, 'Furosémide 40mg', NULL, 'active', '1 comprimé le matin'),
  (@pid, 'Diclofénac 75mg', NULL, 'active', '75mg deux fois par jour (AINS)'),
  (@pid, 'Warfarine 5mg', NULL, 'active', '5mg le soir');
INSERT INTO patient_observations (patient_id, name, value, unit, effective_date, category) VALUES
  (@pid, 'Créatinine sérique', '2.4', 'mg/dL', '2026-04-10', 'laboratory'),
  (@pid, 'INR', '4.8', 'ratio', '2026-04-10', 'laboratory'),
  (@pid, 'Pression Artérielle Systolique', '92', 'mmHg', '2026-04-12', 'vital-signs');

-- ---------- COMPTES DE TEST ----------
-- Tous les mots de passe : Citz@2025
-- admin@citz.ma           -> Administrateur
-- direction@citz.ma       -> Direction
-- dr.haddad@citz.ma       -> Médecin (Cardiologie)
-- dr.benali@citz.ma       -> Médecin (Pédiatrie)
-- inf.mansouri@citz.ma    -> Infirmier(e)
-- patient1@example.com    -> Patient
-- test001@medbrain.ma     -> Patient MedBrain (test-001)  …  jpdurand@medbrain.ma -> Patient MedBrain (ALRT-998)
