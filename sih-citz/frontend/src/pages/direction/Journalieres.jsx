import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function DirJour() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/direction/statistiques/journalieres').then(r => setList(r.data)) }, [])
  const max = Math.max(1, ...list.map(d => Math.max(d.consultations, d.rdv, d.admissions)))
  return (
    <Layout title="Statistiques journalières (30 jours)">
      <div className="card">
        <table>
          <thead><tr><th>Date</th><th>Consultations</th><th>RDV</th><th>Admissions</th><th>Visualisation</th></tr></thead>
          <tbody>
            {list.map(d => (
              <tr key={d.date}>
                <td>{d.date}</td><td>{d.consultations}</td><td>{d.rdv}</td><td>{d.admissions}</td>
                <td>
                  <div style={{display:'flex', gap:4, alignItems:'flex-end', height:30}}>
                    <div title="Consultations" style={{width:20, height:`${(d.consultations/max)*100}%`, background:'#0a7c8a'}}></div>
                    <div title="RDV" style={{width:20, height:`${(d.rdv/max)*100}%`, background:'#3b82f6'}}></div>
                    <div title="Admissions" style={{width:20, height:`${(d.admissions/max)*100}%`, background:'#f5a524'}}></div>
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
