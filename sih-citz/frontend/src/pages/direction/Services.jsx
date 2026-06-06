import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function DirServices() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/direction/statistiques/services').then(r => setList(r.data)) }, [])
  return (
    <Layout title="Statistiques par service">
      <div className="table-wrap">
        <table>
          <thead><tr><th>Service</th><th>Capacité</th><th>Médecins</th><th>Infirmiers</th><th>Hosp. en cours</th><th>Taux occupation</th></tr></thead>
          <tbody>
            {list.map(s => (
              <tr key={s.id}>
                <td>{s.nom}</td><td>{s.capacite_lits}</td>
                <td>{s.nb_medecins}</td><td>{s.nb_infirmiers}</td>
                <td>{s.hospitalisations_en_cours}</td>
                <td>
                  <div style={{display:'flex', alignItems:'center', gap:8}}>
                    <div style={{flex:1, background:'#eef1f5', height:8, borderRadius:4, overflow:'hidden'}}>
                      <div style={{width:`${Math.min(s.taux_occupation,100)}%`, background: s.taux_occupation>80?'#e54b4b':'#0a7c8a', height:'100%'}}></div>
                    </div>
                    <span>{s.taux_occupation}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
