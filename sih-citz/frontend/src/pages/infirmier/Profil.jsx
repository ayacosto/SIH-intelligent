import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function InfProfil() {
  const [d, setD] = useState(null)
  useEffect(() => { api.get('/api/infirmier/profil').then(r => setD(r.data)) }, [])
  if (!d) return <Layout title="Mon profil">Chargement...</Layout>
  return (
    <Layout title="Mon profil">
      <div className="card" style={{maxWidth:560}}>
        <div className="form-group"><label>Nom complet</label><input value={`${d.prenom} ${d.nom}`} disabled /></div>
        <div className="form-group"><label>Email</label><input value={d.email} disabled /></div>
        <div className="form-group"><label>Service</label><input value={d.service || '—'} disabled /></div>
        <div className="form-group"><label>Grade</label><input value={d.grade || '—'} disabled /></div>
        <div className="form-group"><label>Spécialité</label><input value={d.specialite || '—'} disabled /></div>
        <div className="form-group"><label>Numéro d'ordre</label><input value={d.numero_ordre || '—'} disabled /></div>
        <p style={{color:'#6b7a90', fontSize:13}}>Pour modifier ces informations, contactez l'administration.</p>
      </div>
    </Layout>
  )
}
