import { Routes, Route, Navigate } from 'react-router-dom'
import { auth } from './lib/api'

import Home from './pages/public/Home.jsx'
import Login from './pages/public/Login.jsx'
import Register from './pages/public/Register.jsx'
import Medecins from './pages/public/Medecins.jsx'
import Candidature from './pages/public/Candidature.jsx'

import PatientDashboard from './pages/patient/Dashboard.jsx'
import PatientRdv from './pages/patient/Rdv.jsx'
import PatientDossier from './pages/patient/Dossier.jsx'
import PatientOrdonnances from './pages/patient/Ordonnances.jsx'
import PatientHistorique from './pages/patient/Historique.jsx'
import PatientMessages from './pages/patient/Messages.jsx'
import PatientProfil from './pages/patient/Profil.jsx'

import MedecinDashboard from './pages/medecin/Dashboard.jsx'
import MedecinRdv from './pages/medecin/Rdv.jsx'
import MedecinPatients from './pages/medecin/Patients.jsx'
import MedecinDossier from './pages/medecin/DossierPatient.jsx'
import MedecinConsultations from './pages/medecin/Consultations.jsx'
import MedecinProfil from './pages/medecin/Profil.jsx'
import MedecinAlerts from './pages/medecin/AlertsPatient.jsx'
import MedecinChatbot from './pages/medecin/ChatbotPatient.jsx'
import MedecinPrioritisation from './pages/medecin/PrioritisationPatients.jsx'
import MedecinNouveauPatient from './pages/medecin/NouveauPatient.jsx'
import MedecinScribe from './pages/medecin/Scribe.jsx'

import InfDashboard from './pages/infirmier/Dashboard.jsx'
import InfPatients from './pages/infirmier/Patients.jsx'
import InfSoins from './pages/infirmier/Soins.jsx'
import InfProfil from './pages/infirmier/Profil.jsx'

import AdminDashboard from './pages/admin/Dashboard.jsx'
import AdminUsers from './pages/admin/Users.jsx'
import AdminServices from './pages/admin/Services.jsx'
import AdminPatients from './pages/admin/Patients.jsx'
import AdminHosp from './pages/admin/Hospitalisations.jsx'
import AdminCandidatures from './pages/admin/Candidatures.jsx'
import AdminAudit from './pages/admin/Audit.jsx'

import DirDashboard from './pages/direction/Dashboard.jsx'
import DirServices from './pages/direction/Services.jsx'
import DirJour from './pages/direction/Journalieres.jsx'
import DirRH from './pages/direction/RH.jsx'
import DirQualite from './pages/direction/Qualite.jsx'

function Protected({ role, children }) {
  const u = auth.user()
  if (!u) return <Navigate to="/login" />
  if (role && u.role !== role) return <Navigate to={`/${u.role}`} />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/medecins" element={<Medecins />} />
      <Route path="/candidature" element={<Candidature />} />

      <Route path="/patient" element={<Protected role="patient"><PatientDashboard /></Protected>} />
      <Route path="/patient/rdv" element={<Protected role="patient"><PatientRdv /></Protected>} />
      <Route path="/patient/dossier" element={<Protected role="patient"><PatientDossier /></Protected>} />
      <Route path="/patient/ordonnances" element={<Protected role="patient"><PatientOrdonnances /></Protected>} />
      <Route path="/patient/historique" element={<Protected role="patient"><PatientHistorique /></Protected>} />
      <Route path="/patient/messages" element={<Protected role="patient"><PatientMessages /></Protected>} />
      <Route path="/patient/profil" element={<Protected role="patient"><PatientProfil /></Protected>} />

      <Route path="/medecin" element={<Protected role="medecin"><MedecinDashboard /></Protected>} />
      <Route path="/medecin/rdv" element={<Protected role="medecin"><MedecinRdv /></Protected>} />
      <Route path="/medecin/patients" element={<Protected role="medecin"><MedecinPatients /></Protected>} />
      <Route path="/medecin/patients/nouveau" element={<Protected role="medecin"><MedecinNouveauPatient /></Protected>} />
      <Route path="/medecin/patients/:id" element={<Protected role="medecin"><MedecinDossier /></Protected>} />
      <Route path="/medecin/consultations" element={<Protected role="medecin"><MedecinConsultations /></Protected>} />
      <Route path="/medecin/profil" element={<Protected role="medecin"><MedecinProfil /></Protected>} />
      <Route path="/medecin/alerts" element={<Protected role="medecin"><MedecinAlerts /></Protected>} />
      <Route path="/medecin/chatbot" element={<Protected role="medecin"><MedecinChatbot /></Protected>} />
      <Route path="/medecin/prioritisation" element={<Protected role="medecin"><MedecinPrioritisation /></Protected>} />
      <Route path="/medecin/scribe" element={<Protected role="medecin"><MedecinScribe /></Protected>} />

      <Route path="/infirmier" element={<Protected role="infirmier"><InfDashboard /></Protected>} />
      <Route path="/infirmier/patients" element={<Protected role="infirmier"><InfPatients /></Protected>} />
      <Route path="/infirmier/soins" element={<Protected role="infirmier"><InfSoins /></Protected>} />
      <Route path="/infirmier/profil" element={<Protected role="infirmier"><InfProfil /></Protected>} />

      <Route path="/admin" element={<Protected role="admin"><AdminDashboard /></Protected>} />
      <Route path="/admin/users" element={<Protected role="admin"><AdminUsers /></Protected>} />
      <Route path="/admin/services" element={<Protected role="admin"><AdminServices /></Protected>} />
      <Route path="/admin/patients" element={<Protected role="admin"><AdminPatients /></Protected>} />
      <Route path="/admin/hospitalisations" element={<Protected role="admin"><AdminHosp /></Protected>} />
      <Route path="/admin/candidatures" element={<Protected role="admin"><AdminCandidatures /></Protected>} />
      <Route path="/admin/audit" element={<Protected role="admin"><AdminAudit /></Protected>} />

      <Route path="/direction" element={<Protected role="direction"><DirDashboard /></Protected>} />
      <Route path="/direction/services" element={<Protected role="direction"><DirServices /></Protected>} />
      <Route path="/direction/journalieres" element={<Protected role="direction"><DirJour /></Protected>} />
      <Route path="/direction/rh" element={<Protected role="direction"><DirRH /></Protected>} />
      <Route path="/direction/qualite" element={<Protected role="direction"><DirQualite /></Protected>} />

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}
