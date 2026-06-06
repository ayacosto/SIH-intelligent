import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientOrdonnances() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/patient/ordonnances').then(r => setList(r.data)) }, [])
  const printOrd = (o) => {
    const w = window.open('', '_blank')
    w.document.write(`<html><head><title>Ordonnance ${o.id}</title>
      <style>body{font-family:sans-serif;padding:40px;color:#1a2940}h1{color:#0a7c8a}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{padding:10px;border:1px solid #ddd;text-align:left}</style>
      </head><body>
      <h1>Ordonnance médicale</h1>
      <p><strong>Date :</strong> ${o.date_emission}</p>
      <p><strong>Médecin :</strong> Dr ${o.medecin}</p>
      <table><tr><th>Médicament</th><th>Dosage</th><th>Durée</th><th>Instructions</th></tr>
      ${o.medicaments.map(m => `<tr><td>${m.medicament}</td><td>${m.dosage||''}</td><td>${m.duree||''}</td><td>${m.instructions||''}</td></tr>`).join('')}
      </table>${o.notes?`<p><strong>Notes :</strong> ${o.notes}</p>`:''}
      <p style="margin-top:60px;text-align:right">Signature et cachet du médecin</p>
      </body></html>`)
    w.document.close(); w.print()
  }
  return (
    <Layout title="Mes ordonnances">
      {list.length === 0 ? <div className="card"><p style={{color:'#6b7a90'}}>Aucune ordonnance disponible</p></div> :
        list.map(o => (
          <div key={o.id} className="card">
            <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12}}>
              <div><h3>Ordonnance du {o.date_emission}</h3><div style={{color:'#6b7a90',fontSize:14}}>Dr {o.medecin}</div></div>
              <button className="btn-secondary btn-sm" onClick={() => printOrd(o)}>Imprimer / PDF</button>
            </div>
            <table>
              <thead><tr><th>Médicament</th><th>Dosage</th><th>Durée</th><th>Instructions</th></tr></thead>
              <tbody>
                {o.medicaments.map((m,i) => (
                  <tr key={i}><td>{m.medicament}</td><td>{m.dosage}</td><td>{m.duree}</td><td>{m.instructions}</td></tr>
                ))}
              </tbody>
            </table>
            {o.notes && <p style={{marginTop:10, color:'#6b7a90'}}><em>{o.notes}</em></p>}
          </div>
        ))}
    </Layout>
  )
}
