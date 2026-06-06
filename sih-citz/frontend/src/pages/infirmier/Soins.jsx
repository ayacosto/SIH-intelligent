import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function InfSoins() {
  const [list, setList] = useState([])
  const [patients, setPatients] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({patient_id:'', type_soin:'', description:'', date_planifiee: new Date().toISOString().slice(0,16)})
  const load = () => api.get('/api/infirmier/soins').then(r => setList(r.data))
  useEffect(() => { load(); api.get('/api/infirmier/patients').then(r => setPatients(r.data)) }, [])

  const create = async e => {
    e.preventDefault()
    await api.post('/api/infirmier/soins', {...f, patient_id: Number(f.patient_id)})
    setOpen(false); setF({patient_id:'', type_soin:'', description:'', date_planifiee: new Date().toISOString().slice(0,16)}); load()
  }
  const realise = async (id) => { await api.patch(`/api/infirmier/soins/${id}/realise`); load() }

  return (
    <Layout title="Planning de soins">
      <div className="toolbar">
        <div></div><button className="btn-primary" onClick={()=>setOpen(true)}>+ Planifier un soin</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Patient</th><th>Type</th><th>Description</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {list.length===0 && <tr><td colSpan="6" className="empty-state">Aucun soin</td></tr>}
            {list.map(s => (
              <tr key={s.id}>
                <td>{s.date_planifiee}</td><td>{s.patient}</td>
                <td>{s.type_soin}</td><td>{s.description}</td>
                <td><span className={`badge ${s.realise?'badge-success':'badge-warning'}`}>{s.realise?'Réalisé':'À faire'}</span></td>
                <td>{!s.realise && <button className="btn-primary btn-sm" onClick={()=>realise(s.id)}>Marquer réalisé</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="modal-overlay" onClick={()=>setOpen(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>Planifier un soin</h2>
            <form onSubmit={create}>
              <div className="form-group"><label>Patient</label>
                <select value={f.patient_id} onChange={e=>setF({...f, patient_id:e.target.value})} required>
                  <option value="">— Choisir —</option>
                  {patients.map(p => <option key={p.id} value={p.id}>{p.nom} {p.prenom} (Ch. {p.chambre || '—'})</option>)}
                </select>
              </div>
              <div className="form-group"><label>Type de soin</label><input value={f.type_soin} onChange={e=>setF({...f, type_soin:e.target.value})} required /></div>
              <div className="form-group"><label>Description</label><textarea value={f.description} onChange={e=>setF({...f, description:e.target.value})} /></div>
              <div className="form-group"><label>Date planifiée</label><input type="datetime-local" value={f.date_planifiee} onChange={e=>setF({...f, date_planifiee:e.target.value})} required /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Annuler</button>
                <button className="btn-primary">Planifier</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
