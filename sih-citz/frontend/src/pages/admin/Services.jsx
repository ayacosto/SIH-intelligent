import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminServices() {
  const [list, setList] = useState([])
  const [open, setOpen] = useState(false)
  const [edit, setEdit] = useState(null)
  const [f, setF] = useState({nom:'', description:'', etage:'', telephone:'', capacite_lits:0})
  const load = () => api.get('/api/admin/services').then(r => setList(r.data))
  useEffect(() => { load() }, [])

  const save = async e => {
    e.preventDefault()
    const p = {...f, capacite_lits: Number(f.capacite_lits) || 0}
    if (edit) await api.patch(`/api/admin/services/${edit}`, p)
    else await api.post('/api/admin/services', p)
    setOpen(false); setEdit(null); setF({nom:'', description:'', etage:'', telephone:'', capacite_lits:0}); load()
  }
  const del = async id => { if (confirm('Supprimer ce service ?')) { try { await api.delete(`/api/admin/services/${id}`); load() } catch(e) { alert(e.response?.data?.detail||'Erreur') } } }
  const editIt = s => { setEdit(s.id); setF({nom:s.nom, description:s.description||'', etage:s.etage||'', telephone:s.telephone||'', capacite_lits:s.capacite_lits||0}); setOpen(true) }

  return (
    <Layout title="Services">
      <div className="toolbar"><div></div><button className="btn-primary" onClick={()=>{setEdit(null); setF({nom:'', description:'', etage:'', telephone:'', capacite_lits:0}); setOpen(true)}}>+ Nouveau service</button></div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Nom</th><th>Étage</th><th>Téléphone</th><th>Capacité lits</th><th>Description</th><th></th></tr></thead>
          <tbody>
            {list.map(s => (
              <tr key={s.id}>
                <td>{s.nom}</td><td>{s.etage||'—'}</td><td>{s.telephone||'—'}</td><td>{s.capacite_lits}</td><td>{s.description||'—'}</td>
                <td className="row-actions">
                  <button className="btn-secondary btn-sm" onClick={()=>editIt(s)}>Modifier</button>
                  <button className="btn-danger btn-sm" onClick={()=>del(s.id)}>Suppr.</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="modal-overlay" onClick={()=>setOpen(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>{edit?'Modifier':'Nouveau'} service</h2>
            <form onSubmit={save}>
              <div className="form-group"><label>Nom</label><input value={f.nom} onChange={e=>setF({...f, nom:e.target.value})} required /></div>
              <div className="form-group"><label>Description</label><textarea value={f.description} onChange={e=>setF({...f, description:e.target.value})} /></div>
              <div className="form-row">
                <div className="form-group"><label>Étage</label><input value={f.etage} onChange={e=>setF({...f, etage:e.target.value})} /></div>
                <div className="form-group"><label>Téléphone</label><input value={f.telephone} onChange={e=>setF({...f, telephone:e.target.value})} /></div>
              </div>
              <div className="form-group"><label>Capacité (lits)</label><input type="number" min="0" value={f.capacite_lits} onChange={e=>setF({...f, capacite_lits:e.target.value})} /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
