import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminHosp() {
  const [list, setList] = useState([])
  const [patients, setPatients] = useState([])
  const [services, setServices] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({patient_id:'', service_id:'', chambre:'', lit:'', motif:'', date_entree: new Date().toISOString().slice(0,16)})
  const load = () => api.get('/api/admin/hospitalisations').then(r => setList(r.data))
  useEffect(() => { load()
    api.get('/api/admin/patients').then(r => setPatients(r.data))
    api.get('/api/admin/services').then(r => setServices(r.data))
  }, [])

  const create = async e => {
    e.preventDefault()
    await api.post('/api/admin/hospitalisations', {
      patient_id: Number(f.patient_id), service_id: f.service_id ? Number(f.service_id) : null,
      chambre: f.chambre, lit: f.lit, motif: f.motif, date_entree: f.date_entree
    })
    setOpen(false); setF({patient_id:'', service_id:'', chambre:'', lit:'', motif:'', date_entree: new Date().toISOString().slice(0,16)}); load()
  }

  return (
    <Layout title="Hospitalisations">
      <div className="toolbar"><div></div><button className="btn-primary" onClick={()=>setOpen(true)}>+ Admission</button></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Patient</th><th>Service</th><th>Chambre</th><th>Lit</th><th>Entrée</th><th>Sortie</th><th>Statut</th></tr></thead>
          <tbody>
            {list.map(h => (
              <tr key={h.id}>
                <td>{h.patient}</td><td>{h.service||'—'}</td>
                <td>{h.chambre||'—'}</td><td>{h.lit||'—'}</td>
                <td>{h.date_entree}</td><td>{h.date_sortie||'—'}</td>
                <td><span className={`badge ${h.statut==='en_cours'?'badge-warning':h.statut==='terminee'?'badge-success':'badge-muted'}`}>{h.statut}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="modal-overlay" onClick={()=>setOpen(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>Nouvelle hospitalisation</h2>
            <form onSubmit={create}>
              <div className="form-group"><label>Patient</label>
                <select value={f.patient_id} onChange={e=>setF({...f, patient_id:e.target.value})} required>
                  <option value="">— Choisir —</option>
                  {patients.map(p => <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Service</label>
                <select value={f.service_id} onChange={e=>setF({...f, service_id:e.target.value})}>
                  <option value="">—</option>
                  {services.map(s => <option key={s.id} value={s.id}>{s.nom}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Chambre</label><input value={f.chambre} onChange={e=>setF({...f, chambre:e.target.value})} /></div>
                <div className="form-group"><label>Lit</label><input value={f.lit} onChange={e=>setF({...f, lit:e.target.value})} /></div>
              </div>
              <div className="form-group"><label>Motif</label><textarea value={f.motif} onChange={e=>setF({...f, motif:e.target.value})} /></div>
              <div className="form-group"><label>Date d'entrée</label><input type="datetime-local" value={f.date_entree} onChange={e=>setF({...f, date_entree:e.target.value})} required /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Annuler</button>
                <button className="btn-primary">Admettre</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
