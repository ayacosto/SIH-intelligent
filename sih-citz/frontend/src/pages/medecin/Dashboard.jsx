import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

const BADGE = { planifie: 'badge-info', confirme: 'badge-success', termine: 'badge-muted', annule: 'badge-danger' }

export default function MedecinDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/medecin/dashboard').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Tableau de bord">Chargement...</Layout>

  return (
    <Layout title="Tableau de bord">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">RDV aujourd'hui</div>
          <div className="value">{d.rdv_aujourd_hui}</div>
        </div>
        <div className="stat-card">
          <div className="label">Consultations aujourd'hui</div>
          <div className="value">{d.consultations_aujourd_hui}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total patients</div>
          <div className="value">{d.nb_patients}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total consultations</div>
          <div className="value">{d.nb_consultations_total}</div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0 }}>Prochains rendez-vous</h2>
          <Link to="/medecin/rdv" style={{ fontSize: 13, color: '#6b7a90' }}>Voir tous →</Link>
        </div>
        {d.prochains_rdv.length === 0
          ? <p style={{ color: '#6b7a90' }}>Aucun rendez-vous à venir</p>
          : d.prochains_rdv.map(r => (
            <div key={r.id} className="list-item">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 3 }}>
                    <strong style={{ fontSize: 14 }}>{r.date} à {r.heure}</strong>
                    <span className={`badge ${BADGE[r.statut] || 'badge-info'}`}>{r.statut}</span>
                  </div>
                  <div style={{ fontSize: 14, color: '#1a2233' }}>{r.patient}</div>
                  {r.motif && <div style={{ color: '#6b7a90', fontSize: 13 }}>{r.motif}</div>}
                </div>
                <Link to={`/medecin/patients/${r.patient_id}`}>
                  <button className="btn-secondary btn-sm">Dossier</button>
                </Link>
              </div>
            </div>
          ))
        }
      </div>
    </Layout>
  )
}
