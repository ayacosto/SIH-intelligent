import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function DirDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/direction/dashboard').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Tableau de bord">Chargement...</Layout>
  return (
    <Layout title="Tableau de bord direction">
      <div className="stats-grid">
        <div className="stat-card"><div className="label">Patients</div><div className="value">{d.nb_patients}</div></div>
        <div className="stat-card"><div className="label">Médecins</div><div className="value">{d.nb_medecins}</div></div>
        <div className="stat-card"><div className="label">Infirmiers</div><div className="value">{d.nb_infirmiers}</div></div>
        <div className="stat-card"><div className="label">Services</div><div className="value">{d.nb_services}</div></div>
        <div className="stat-card"><div className="label">Consultations 30j</div><div className="value">{d.consultations_30j}</div></div>
        <div className="stat-card"><div className="label">Hospitalisations 30j</div><div className="value">{d.hospitalisations_30j}</div></div>
        <div className="stat-card"><div className="label">Hosp. en cours</div><div className="value">{d.hospitalisations_en_cours}</div></div>
        <div className="stat-card"><div className="label">Taux occupation</div><div className="value">{d.taux_occupation}%</div></div>
      </div>
    </Layout>
  )
}
