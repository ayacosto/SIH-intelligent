import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientHistorique() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/patient/historique').then(r => setList(r.data)) }, [])
  const labels = {consultation:'Consultation', hospitalisation:'Hospitalisation', examen:'Examen', chirurgie:'Chirurgie', vaccin:'Vaccin'}
  return (
    <Layout title="Historique médical">
      <div className="card">
        {list.length === 0 ? <p style={{color:'#6b7a90'}}>Aucun événement enregistré</p> :
          list.map(h => (
            <div key={h.id} className="list-item">
              <div style={{display:'flex', justifyContent:'space-between'}}>
                <strong>{h.titre}</strong>
                <span className="badge badge-info">{labels[h.type] || h.type}</span>
              </div>
              <div style={{color:'#6b7a90', fontSize:13, marginTop:4}}>{h.date_evenement}</div>
              {h.description && <div style={{marginTop:6}}>{h.description}</div>}
            </div>
          ))}
      </div>
    </Layout>
  )
}
