import { NavLink, useNavigate } from 'react-router-dom'
import { auth } from '../lib/api'

const MENUS = {
  patient: [
    ['/patient', 'Tableau de bord'],
    ['/patient/rdv', 'Mes rendez-vous'],
    ['/patient/dossier', 'Mon dossier médical'],
    ['/patient/ordonnances', 'Mes ordonnances'],
    ['/patient/historique', 'Historique médical'],
    ['/patient/messages', 'Messagerie'],
    ['/patient/profil', 'Mon profil'],
  ],
  medecin: [
    ['/medecin', 'Tableau de bord'],
    ['/medecin/rdv', 'Rendez-vous'],
    ['/medecin/patients', 'Mes patients'],
    ['/medecin/prioritisation', 'Priorisation patients'],
    ['/medecin/consultations', 'Consultations'],
    ['/medecin/scribe', 'Scribe IA'],
    ['/medecin/alerts', 'Alertes MedBrain'],
    ['/medecin/chatbot', 'Assistant IA (Chatbot)'],
    ['/medecin/profil', 'Mon profil'],
  ],
  infirmier: [
    ['/infirmier', 'Tableau de bord'],
    ['/infirmier/patients', 'Patients hospitalisés'],
    ['/infirmier/soins', 'Planning de soins'],
    ['/infirmier/profil', 'Mon profil'],
  ],
  admin: [
    ['/admin', 'Tableau de bord'],
    ['/admin/users', 'Utilisateurs'],
    ['/admin/services', 'Services'],
    ['/admin/patients', 'Patients'],
    ['/admin/hospitalisations', 'Hospitalisations'],
    ['/admin/candidatures', 'Candidatures'],
    ['/admin/audit', 'Journal d\'audit'],
  ],
  direction: [
    ['/direction', 'Tableau de bord'],
    ['/direction/services', 'Statistiques services'],
    ['/direction/journalieres', 'Statistiques journalières'],
    ['/direction/rh', 'Ressources humaines'],
    ['/direction/qualite', 'Indicateurs qualité'],
  ],
}

const ROLE_LABELS = {
  patient: 'Patient', medecin: 'Médecin', infirmier: 'Infirmier(e)',
  admin: 'Administrateur', direction: 'Direction'
}

export default function Layout({ children, title }) {
  const user = auth.user()
  const nav = useNavigate()
  if (!user) { nav('/login'); return null }
  const menu = MENUS[user.role] || []
  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="brand">
          <h2>SIH Intelligent</h2>
          <div className="role">{ROLE_LABELS[user.role]}</div>
        </div>
        <nav>
          {menu.map(([to, label]) => (
            <NavLink key={to} to={to} end>{label}</NavLink>
          ))}
        </nav>
        <button className="logout" onClick={() => auth.logout()}>Déconnexion</button>
      </aside>
      <main className="main-content">
        <div className="topbar">
          <h1>{title}</h1>
          <span className="user-chip">{user.prenom} {user.nom}</span>
        </div>
        {children}
      </main>
    </div>
  )
}
