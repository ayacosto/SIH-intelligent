import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function InfDashboard() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/infirmier/dashboard').then(r => setD({ soins_du_jour: [], ...r.data })) }, [])
  if (!d) return <Layout title="Tableau de bord">Chargement...</Layout>
  return (
    <Layout title="Tableau de bord infirmier">
      <div className="stats-grid">
        <div className="stat-card"><div className="label">Patients hospitalisés</div><div className="value">{d.nb_patients_hospi}</div></div>
        <div className="stat-card"><div className="label">Soins du jour</div><div className="value">{d.soins_aujourd_hui}</div></div>
        <div className="stat-card"><div className="label">Soins en attente</div><div className="value">{d.soins_en_attente}</div></div>
        <div className="stat-card"><div className="label">Service</div><div className="value" style={{fontSize:18}}>{d.service || '—'}</div></div>
      </div>
      <div className="card">
        <h2>Soins à réaliser aujourd'hui</h2>
        {d.soins_du_jour.length === 0 ? <p style={{color:'#6b7a90'}}>Aucun soin planifié</p> :
          d.soins_du_jour.map(s => (
            <div key={s.id} className="list-item">
              <div style={{display:'flex', justifyContent:'space-between'}}>
                <strong>{s.heure} — {s.patient}</strong>
                <span className={`badge ${s.realise?'badge-success':'badge-warning'}`}>{s.realise?'Réalisé':'À faire'}</span>
              </div>
              <div>{s.type_soin}: {s.description}</div>
            </div>
          ))}
      </div>
    </Layout>
  )
}
