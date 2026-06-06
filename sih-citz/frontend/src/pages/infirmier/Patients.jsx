import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function InfPatients() {
  const [list, setList] = useState([])
  const [sel, setSel] = useState(null)
  const [constantes, setConstantes] = useState([])
  const [trans, setTrans] = useState([])
  const [openC, setOpenC] = useState(false)
  const [openT, setOpenT] = useState(false)
  const [c, setC] = useState({tension_systolique:'',tension_diastolique:'',frequence_cardiaque:'',temperature:'',saturation_o2:'',glycemie:'',douleur:'',notes:''})
  const [t, setT] = useState({type_transmission:'observation', contenu:''})

  const load = () => api.get('/api/infirmier/patients').then(r => setList(r.data))
  useEffect(() => { load() }, [])

  const openPatient = async (p) => {
    setSel(p)
    const [cons, tr] = await Promise.all([
      api.get(`/api/infirmier/constantes/${p.id}`),
      api.get(`/api/infirmier/transmissions/${p.id}`)
    ])
    setConstantes(cons.data); setTrans(tr.data)
  }
  const saveC = async e => {
    e.preventDefault()
    const payload = {patient_id: sel.id}
    Object.keys(c).forEach(k => { if (c[k] !== '') payload[k] = ['notes'].includes(k) ? c[k] : Number(c[k]) })
    if (c.notes) payload.notes = c.notes
    await api.post('/api/infirmier/constantes', payload)
    setOpenC(false); openPatient(sel)
  }
  const saveT = async e => {
    e.preventDefault()
    await api.post('/api/infirmier/transmissions', {...t, patient_id: sel.id})
    setOpenT(false); setT({type_transmission:'observation', contenu:''}); openPatient(sel)
  }

  return (
    <Layout title="Patients hospitalisés">
      {!sel && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Patient</th><th>Chambre</th><th>Lit</th><th>Service</th><th>Date entrée</th><th></th></tr></thead>
            <tbody>
              {list.length===0 && <tr><td colSpan="6" className="empty-state">Aucun patient hospitalisé</td></tr>}
              {list.map(p => (
                <tr key={p.id}>
                  <td>{p.nom} {p.prenom}</td><td>{p.chambre || '—'}</td><td>{p.lit || '—'}</td>
                  <td>{p.service || '—'}</td><td>{p.date_entree}</td>
                  <td><button className="btn-primary btn-sm" onClick={() => openPatient(p)}>Suivi</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sel && (
        <>
          <button className="btn-secondary btn-sm" onClick={() => setSel(null)}>← Retour à la liste</button>
          <div className="card" style={{marginTop:16}}>
            <h2>{sel.nom} {sel.prenom} - Chambre {sel.chambre || '—'}</h2>
          </div>
          <div className="toolbar">
            <button className="btn-primary btn-sm" onClick={() => setOpenC(true)}>+ Constantes</button>
            <button className="btn-primary btn-sm" onClick={() => setOpenT(true)}>+ Transmission</button>
          </div>
          <div className="card">
            <h3>Constantes vitales</h3>
            {constantes.length === 0 ? <p style={{color:'#6b7a90'}}>Aucune</p> :
              <table>
                <thead><tr><th>Date</th><th>TA</th><th>FC</th><th>T°</th><th>SpO2</th><th>Glycémie</th><th>Douleur</th></tr></thead>
                <tbody>{constantes.map(x => (
                  <tr key={x.id}><td>{x.date}</td>
                    <td>{x.tension_systolique}/{x.tension_diastolique}</td>
                    <td>{x.frequence_cardiaque||'—'}</td><td>{x.temperature||'—'}</td>
                    <td>{x.saturation_o2||'—'}</td><td>{x.glycemie||'—'}</td><td>{x.douleur??'—'}</td>
                  </tr>))}
                </tbody>
              </table>}
          </div>
          <div className="card">
            <h3>Transmissions</h3>
            {trans.length === 0 ? <p style={{color:'#6b7a90'}}>Aucune</p> :
              trans.map(x => (
                <div key={x.id} className="list-item">
                  <div style={{display:'flex', justifyContent:'space-between'}}>
                    <span className="badge badge-info">{x.type_transmission}</span>
                    <span style={{fontSize:13, color:'#6b7a90'}}>{x.date}</span>
                  </div>
                  <div style={{marginTop:6}}>{x.contenu}</div>
                </div>))}
          </div>
        </>
      )}

      {openC && (
        <div className="modal-overlay" onClick={() => setOpenC(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>Constantes vitales</h2>
            <form onSubmit={saveC}>
              <div className="form-row">
                <div className="form-group"><label>TA systolique</label><input type="number" value={c.tension_systolique} onChange={e=>setC({...c, tension_systolique:e.target.value})} /></div>
                <div className="form-group"><label>TA diastolique</label><input type="number" value={c.tension_diastolique} onChange={e=>setC({...c, tension_diastolique:e.target.value})} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>FC (bpm)</label><input type="number" value={c.frequence_cardiaque} onChange={e=>setC({...c, frequence_cardiaque:e.target.value})} /></div>
                <div className="form-group"><label>Température (°C)</label><input type="number" step="0.1" value={c.temperature} onChange={e=>setC({...c, temperature:e.target.value})} /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>SpO2 (%)</label><input type="number" value={c.saturation_o2} onChange={e=>setC({...c, saturation_o2:e.target.value})} /></div>
                <div className="form-group"><label>Glycémie</label><input type="number" step="0.1" value={c.glycemie} onChange={e=>setC({...c, glycemie:e.target.value})} /></div>
              </div>
              <div className="form-group"><label>Douleur (0-10)</label><input type="number" min="0" max="10" value={c.douleur} onChange={e=>setC({...c, douleur:e.target.value})} /></div>
              <div className="form-group"><label>Notes</label><textarea value={c.notes} onChange={e=>setC({...c, notes:e.target.value})} /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpenC(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openT && (
        <div className="modal-overlay" onClick={()=>setOpenT(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>Nouvelle transmission</h2>
            <form onSubmit={saveT}>
              <div className="form-group"><label>Type</label>
                <select value={t.type_transmission} onChange={e=>setT({...t, type_transmission:e.target.value})}>
                  {['observation','soin','incident','autre'].map(x=><option key={x}>{x}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Contenu</label><textarea rows="5" value={t.contenu} onChange={e=>setT({...t, contenu:e.target.value})} required /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpenT(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
