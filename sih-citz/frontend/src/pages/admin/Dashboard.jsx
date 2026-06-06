import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/admin/dashboard').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Tableau de bord">Chargement...</Layout>
  return (
    <Layout title="Tableau de bord administrateur">
      <div className="stats-grid">
        <div className="stat-card"><div className="label">Utilisateurs</div><div className="value">{d.nb_users}</div></div>
        <div className="stat-card"><div className="label">Patients</div><div className="value">{d.nb_patients}</div></div>
        <div className="stat-card"><div className="label">Médecins</div><div className="value">{d.nb_medecins}</div></div>
        <div className="stat-card"><div className="label">Infirmiers</div><div className="value">{d.nb_infirmiers}</div></div>
        <div className="stat-card"><div className="label">Services</div><div className="value">{d.nb_services}</div></div>
        <div className="stat-card"><div className="label">Hospitalisations en cours</div><div className="value">{d.hospitalisations_en_cours}</div></div>
        <div className="stat-card"><div className="label">RDV aujourd'hui</div><div className="value">{d.rdv_aujourd_hui}</div></div>
        <div className="stat-card"><div className="label">Candidatures en attente</div><div className="value">{d.candidatures_attente}</div></div>
      </div>
    </Layout>
  )
}
