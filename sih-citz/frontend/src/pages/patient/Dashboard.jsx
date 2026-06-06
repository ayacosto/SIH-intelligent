import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'
import { Link } from 'react-router-dom'

export default function PatientDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/patient/dashboard').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Tableau de bord"><div>Chargement...</div></Layout>
  return (
    <Layout title="Tableau de bord">
      <div className="stats-grid">
        <div className="stat-card"><div className="label">Rendez-vous</div><div className="value">{d.nb_rdv}</div></div>
        <div className="stat-card"><div className="label">Ordonnances</div><div className="value">{d.nb_ordonnances}</div></div>
        <div className="stat-card"><div className="label">Groupe sanguin</div><div className="value">{d.groupe_sanguin || '—'}</div></div>
        <div className="stat-card"><div className="label">Médecin traitant</div><div className="value" style={{fontSize:16}}>{d.medecin_traitant || 'Non assigné'}</div></div>
      </div>
      <div className="card">
        <h2>Prochain rendez-vous</h2>
        {d.prochain_rdv ? (
          <div>
            <p><strong>{d.prochain_rdv.date}</strong> à <strong>{d.prochain_rdv.heure}</strong></p>
            <p>Avec : Dr {d.prochain_rdv.medecin} ({d.prochain_rdv.type})</p>
            <p style={{color:'#6b7a90'}}>{d.prochain_rdv.motif}</p>
          </div>
        ) : <p style={{color:'#6b7a90'}}>Aucun rendez-vous à venir. <Link to="/patient/rdv">Prendre rendez-vous</Link></p>}
      </div>
      <div className="card">
        <h2>Dernière consultation</h2>
        {d.derniere_consultation ? (
          <div>
            <p><strong>Date :</strong> {d.derniere_consultation.date}</p>
            <p><strong>Diagnostic :</strong> {d.derniere_consultation.diagnostic || '—'}</p>
          </div>
        ) : <p style={{color:'#6b7a90'}}>Aucune consultation enregistrée.</p>}
      </div>
      <div className="card">
        <h2>Allergies connues</h2>
        <p>{d.allergies || 'Aucune allergie enregistrée'}</p>
      </div>
    </Layout>
  )
}
