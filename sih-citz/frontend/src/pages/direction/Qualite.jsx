import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function DirQualite() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/direction/qualite').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Indicateurs qualité">Chargement...</Layout>
  return (
    <Layout title="Indicateurs qualité">
      <div className="stats-grid">
        <div className="stat-card"><div className="label">Durée moy. séjour</div><div className="value">{d.duree_moyenne_sejour}<span style={{fontSize:14}}> jours</span></div></div>
        <div className="stat-card"><div className="label">Taux annulation RDV</div><div className="value">{d.taux_annulation_rdv}%</div></div>
        <div className="stat-card"><div className="label">Taux confirmation RDV</div><div className="value">{d.taux_confirmation_rdv}%</div></div>
        <div className="stat-card"><div className="label">Délai moyen RDV</div><div className="value">{d.delai_moyen_rdv}<span style={{fontSize:14}}> jours</span></div></div>
        <div className="stat-card"><div className="label">RDV honorés</div><div className="value">{d.rdv_honores}</div></div>
        <div className="stat-card"><div className="label">Total RDV</div><div className="value">{d.total_rdv}</div></div>
      </div>
    </Layout>
  )
}
