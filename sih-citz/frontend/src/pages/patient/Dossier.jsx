import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientDossier() {
  const [d, setD] = useState(null)
  const [c, setC] = useState([])
  useEffect(() => {
    api.get('/api/patient/dossier').then(r => setD(r.data))
    api.get('/api/patient/consultations').then(r => setC(r.data))
  }, [])
  if (!d) return <Layout title="Mon dossier médical">Chargement...</Layout>
  return (
    <Layout title="Mon dossier médical">
      <div className="card">
        <h2>Informations personnelles</h2>
        <div style={{display:'grid', gridTemplateColumns: '1fr 1fr', gap:12}}>
          <div><strong>Nom :</strong> {d.nom} {d.prenom}</div>
          <div><strong>Email :</strong> {d.email}</div>
          <div><strong>Téléphone :</strong> {d.telephone || '—'}</div>
          <div><strong>Date de naissance :</strong> {d.date_naissance || '—'}</div>
          <div><strong>Sexe :</strong> {d.sexe || '—'}</div>
          <div><strong>Ville :</strong> {d.ville || '—'}</div>
          <div><strong>Groupe sanguin :</strong> {d.groupe_sanguin || '—'}</div>
          <div><strong>Médecin traitant :</strong> {d.medecin_traitant || '—'}</div>
        </div>
      </div>
      <div className="card">
        <h2>Antécédents médicaux</h2>
        <p>{d.antecedents || 'Aucun antécédent enregistré'}</p>
      </div>
      <div className="card">
        <h2>Allergies</h2>
        <p>{d.allergies || 'Aucune allergie connue'}</p>
      </div>
      <div className="card">
        <h2>Mes consultations</h2>
        {c.length === 0 ? <p style={{color:'#6b7a90'}}>Aucune consultation</p> :
          c.map(x => (
            <div key={x.id} className="list-item">
              <div style={{fontWeight:600}}>{x.date} - Dr {x.medecin}</div>
              <div><strong>Motif :</strong> {x.motif || '—'}</div>
              <div><strong>Diagnostic :</strong> {x.diagnostic || '—'}</div>
              <div><strong>Traitement :</strong> {x.traitement || '—'}</div>
              {x.compte_rendu && <div style={{marginTop:6, color:'#6b7a90', fontSize:14}}>{x.compte_rendu}</div>}
            </div>
          ))}
      </div>
    </Layout>
  )
}
