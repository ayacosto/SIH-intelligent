import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminUsers() {
  const [list, setList] = useState([])
  const [services, setServices] = useState([])
  const [filter, setFilter] = useState('')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({email:'', password:'', nom:'', prenom:'', role:'patient', telephone:'',
    specialite:'', numero_ordre:'', service_id:'', grade:'', biographie:'', horaires:''})

  const load = () => api.get('/api/admin/users' + (filter?`?role=${filter}`:'')).then(r => setList(r.data))
  useEffect(() => { load() }, [filter])
  useEffect(() => { api.get('/api/admin/services').then(r => setServices(r.data)) }, [])

  const create = async e => {
    e.preventDefault()
    const p = {...f}; if (p.service_id) p.service_id = Number(p.service_id); else delete p.service_id
    if (p.role !== 'medecin' && p.role !== 'infirmier') { delete p.specialite; delete p.numero_ordre; delete p.grade; delete p.biographie; delete p.horaires }
    try { await api.post('/api/admin/users', p); setOpen(false); load() }
    catch(err) { alert(err.response?.data?.detail || 'Erreur') }
  }
  const toggle = async (id) => { await api.patch(`/api/admin/users/${id}/toggle`); load() }
  const del = async (id) => { if (confirm('Supprimer cet utilisateur ?')) { await api.delete(`/api/admin/users/${id}`); load() } }
  const reset = async (id) => {
    const p = prompt('Nouveau mot de passe :'); if (!p) return
    await api.post(`/api/admin/users/${id}/reset-password`, {password: p}); alert('Mot de passe réinitialisé')
  }

  return (
    <Layout title="Gestion des utilisateurs">
      <div className="toolbar">
        <select value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">Tous</option>
          {['patient','medecin','infirmier','admin','direction'].map(r=><option key={r}>{r}</option>)}
        </select>
        <div style={{flex:1}}></div>
        <button className="btn-primary" onClick={()=>setOpen(true)}>+ Nouvel utilisateur</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Nom</th><th>Email</th><th>Rôle</th><th>Téléphone</th><th>Actif</th><th>Actions</th></tr></thead>
          <tbody>
            {list.map(u => (
              <tr key={u.id}>
                <td>{u.id}</td><td>{u.nom} {u.prenom}</td><td>{u.email}</td>
                <td><span className="badge badge-info">{u.role}</span></td>
                <td>{u.telephone || '—'}</td>
                <td><span className={`badge ${u.actif?'badge-success':'badge-danger'}`}>{u.actif?'Oui':'Non'}</span></td>
                <td className="row-actions">
                  <button className="btn-secondary btn-sm" onClick={()=>toggle(u.id)}>{u.actif?'Désactiver':'Activer'}</button>
                  <button className="btn-secondary btn-sm" onClick={()=>reset(u.id)}>Réinit MDP</button>
                  <button className="btn-danger btn-sm" onClick={()=>del(u.id)}>Suppr.</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {open && (
        <div className="modal-overlay" onClick={()=>setOpen(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>Nouvel utilisateur</h2>
            <form onSubmit={create}>
              <div className="form-row">
                <div className="form-group"><label>Prénom</label><input value={f.prenom} onChange={e=>setF({...f, prenom:e.target.value})} required /></div>
                <div className="form-group"><label>Nom</label><input value={f.nom} onChange={e=>setF({...f, nom:e.target.value})} required /></div>
              </div>
              <div className="form-group"><label>Email</label><input type="email" value={f.email} onChange={e=>setF({...f, email:e.target.value})} required /></div>
              <div className="form-group"><label>Mot de passe</label><input type="password" value={f.password} onChange={e=>setF({...f, password:e.target.value})} required minLength="6" /></div>
              <div className="form-row">
                <div className="form-group"><label>Rôle</label>
                  <select value={f.role} onChange={e=>setF({...f, role:e.target.value})}>
                    {['patient','medecin','infirmier','admin','direction'].map(r=><option key={r}>{r}</option>)}
                  </select>
                </div>
                <div className="form-group"><label>Téléphone</label><input value={f.telephone} onChange={e=>setF({...f, telephone:e.target.value})} /></div>
              </div>
              {(f.role==='medecin' || f.role==='infirmier') && (
                <>
                  <div className="form-row">
                    <div className="form-group"><label>Spécialité</label><input value={f.specialite} onChange={e=>setF({...f, specialite:e.target.value})} /></div>
                    <div className="form-group"><label>N° Ordre</label><input value={f.numero_ordre} onChange={e=>setF({...f, numero_ordre:e.target.value})} /></div>
                  </div>
                  <div className="form-group"><label>Service</label>
                    <select value={f.service_id} onChange={e=>setF({...f, service_id:e.target.value})}>
                      <option value="">—</option>
                      {services.map(s=><option key={s.id} value={s.id}>{s.nom}</option>)}
                    </select>
                  </div>
                  {f.role==='infirmier' && <div className="form-group"><label>Grade</label><input value={f.grade} onChange={e=>setF({...f, grade:e.target.value})} /></div>}
                </>
              )}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={()=>setOpen(false)}>Annuler</button>
                <button className="btn-primary">Créer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
