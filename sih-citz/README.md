# SIH CITZ — Système d'Information Hospitalier

Système d'Information Hospitalier complet pour la **Clinique Internationale Tarik Ibn Ziad (CITZ)** — Témara, Maroc.

Stack : **FastAPI (Python) + React + Vite + MySQL 8**.

## 📋 Contenu du livrable

```
sih-citz/
├── backend/              # API REST FastAPI
│   ├── app/
│   │   ├── routers/      # Routes par rôle
│   │   ├── models.py     # Modèles SQLAlchemy
│   │   ├── schemas.py    # Schémas Pydantic
│   │   ├── auth.py       # JWT + bcrypt
│   │   ├── deps.py       # RBAC
│   │   ├── database.py   # Connexion MySQL
│   │   ├── config.py     # Configuration
│   │   └── main.py       # Point d'entrée FastAPI
│   ├── requirements.txt
│   └── .env.example
├── database/
│   ├── schema.sql        # DDL complet (15+ tables)
│   └── seed.sql          # Données de démonstration
├── frontend/             # SPA React + Vite
│   ├── src/
│   │   ├── pages/        # Pages par rôle (public, patient, medecin, infirmier, admin, direction)
│   │   ├── components/
│   │   ├── lib/api.js    # Axios + JWT
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── package.json
│   ├── vite.config.js
│   └── index.html
└── README.md
```

## 🚀 Installation rapide (3 étapes)

### Pré-requis

- **Python 3.10+** et **pip**
- **Node.js 18+** et **npm**
- **MySQL 8.0+**

### 1. Base de données MySQL

Connectez-vous à MySQL et créez la base :

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

> Cela crée la base `sih_db` avec toutes les tables et insère les données de démonstration.

### 2. Backend FastAPI

```bash
cd backend
pip install -r requirements.txt
cp .env.example .env
# Éditez .env si vous avez un mot de passe MySQL
uvicorn app.main:app --reload --port 8000
```

L'API est disponible sur **http://localhost:8000**.
Documentation interactive Swagger : **http://localhost:8000/docs**

### 3. Frontend React

Dans un nouveau terminal :

```bash
cd frontend
npm install
npm run dev
```

L'application est disponible sur **http://localhost:5173**.

## 👥 Comptes de démonstration

Tous les comptes utilisent le mot de passe : **`Citz@2025`**

| Rôle           | Email                    |
|----------------|--------------------------|
| Administrateur | `admin@citz.ma`          |
| Direction      | `direction@citz.ma`      |
| Médecin (Cardio) | `dr.haddad@citz.ma`    |
| Médecin (Pédia)  | `dr.benali@citz.ma`    |
| Infirmier      | `inf.mansouri@citz.ma`   |
| Patient        | `patient1@example.com`   |

## 🎯 Fonctionnalités par rôle

### 🌐 Site public
- Présentation de la clinique et des services
- Annuaire des médecins (spécialité, biographie, horaires, disponibilité)
- Inscription patient en ligne
- Formulaire de candidature (carrières)

### 👤 Patient
- Tableau de bord personnel
- Prise de rendez-vous (présentiel ou téléconsultation)
- Consultation et annulation de RDV
- Dossier médical complet (antécédents, allergies, groupe sanguin)
- Historique médical (consultations, hospitalisations, examens, vaccins, chirurgies)
- Ordonnances avec impression PDF
- Messagerie sécurisée
- Modification du profil

### 👨‍⚕️ Médecin
- Tableau de bord (RDV du jour, statistiques)
- Gestion des RDV (confirmer, annuler)
- Liste de ses patients avec recherche
- Dossier patient complet (consultations, ordonnances, historique)
- Création de consultations
- Création d'ordonnances multi-médicaments
- Saisie d'événements d'historique médical
- Gestion de son profil (biographie, horaires, disponibilité)

### 👩‍⚕️ Infirmier(e)
- Tableau de bord (patients, soins du jour, soins en attente)
- Liste des patients hospitalisés
- Saisie des constantes vitales (TA, FC, T°, SpO2, glycémie, douleur)
- Transmissions infirmières (observations, soins, incidents)
- Planning des soins (planification + marquage réalisé)

### 🛠️ Administrateur
- Tableau de bord global
- Gestion CRUD des utilisateurs (tous rôles)
- Activation / désactivation / réinit. mot de passe
- Gestion CRUD des services hospitaliers
- Liste des patients
- Admission / hospitalisations
- Traitement des candidatures (acceptée / rejetée / en cours)
- Journal d'audit complet

### 📊 Direction
- Tableau de bord direction (KPI principaux)
- Statistiques par service (taux occupation, effectifs)
- Statistiques journalières (30 jours, graphique)
- Ressources humaines (médecins, expérience, productivité)
- Indicateurs qualité (durée moyenne séjour, taux annulation, délai RDV)

## 🔒 Sécurité

- Authentification **JWT** (24 h)
- Mots de passe hachés en **bcrypt (12 rounds)**
- **RBAC** : contrôle d'accès strict basé sur les rôles
- Journal d'audit pour les actions sensibles
- CORS configuré

## 🗄️ Base de données

**15+ tables** conformes au cahier des charges :

`users`, `patients`, `medecins`, `infirmiers`, `services`, `rendez_vous`, `consultations`, `ordonnances`, `ordonnance_medicaments`, `historique_medical`, `hospitalisations`, `constantes_vitales`, `transmissions_infirmieres`, `soins`, `messages`, `notifications`, `candidatures`, `audit_logs`.

Caractéristiques :
- Encodage **utf8mb4** (support complet caractères français/arabes)
- Clés étrangères avec **CASCADE / SET NULL** appropriés
- ENUMs MySQL pour les statuts
- Index sur les colonnes de recherche

## ⚙️ Configuration

### Backend (`backend/.env`)

```env
DATABASE_URL=mysql+pymysql://root:VotreMotDePasse@localhost:3306/sih_db
SECRET_KEY=change-me-to-a-very-long-random-string-please
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=720
CORS_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Frontend (`frontend/.env`)

Optionnel — par défaut, le proxy Vite redirige `/api` vers `http://localhost:8000`.

```env
VITE_API_URL=http://localhost:8000
```

## 🏗️ Build de production

### Backend
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend
```bash
cd frontend
npm install
npm run build
# Les fichiers statiques sont dans frontend/dist/
# À servir avec Nginx, Apache, ou tout serveur statique
```

## 📞 Contact

Clinique Internationale Tarik Ibn Ziad
Avenue Mohamed VI, Témara — Maroc

---

*© 2025 — Système d'Information Hospitalier CITZ*
