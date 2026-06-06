import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientMessages() {
  const [list, setList] = useState([])
  const [meds, setMeds] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({destinataire_id:'', sujet:'', contenu:''})
  const load = () => api.get('/api/patient/messages').then(r => setList(r.data))
  useEffect(() => { load(); api.get('/api/public/medecins').then(r => setMeds(r.data)) }, [])

  // Note: destinataire_id needs to be the user_id of the medecin. We don't expose that publicly,
  // so we use a placeholder pattern - admin would create direct mapping in real system.
  // For demo, we'll let user pick by name and use medecin id (the API expects user_id).
  // Simplification: send to admin-handled inbox pattern.

  const send = async e => {
    e.preventDefault()
    try {
      await api.post('/api/patient/messages', {...f, destinataire_id: Number(f.destinataire_id)})
      setOpen(false); setF({destinataire_id:'', sujet:'', contenu:''}); load()
    } catch (err) { alert(err.response?.data?.detail || 'Erreur') }
  }

  return (
    <Layout title="Messagerie">
      <div className="toolbar"><div></div><button className="btn-primary" onClick={() => setOpen(true)}>+ Nouveau message</button></div>
      <div className="card">
        {list.length === 0 ? <p style={{color:'#6b7a90'}}>Aucun message</p> :
          list.map(m => (
            <div key={m.id} className="list-item">
              <div style={{display:'flex', justifyContent:'space-between'}}>
                <strong>{m.envoye ? '→ Envoyé' : '← Reçu'} : {m.sujet || '(sans sujet)'}</strong>
                <span style={{color:'#6b7a90', fontSize:13}}>{m.date}</span>
              </div>
              <div style={{marginTop:6}}>{m.contenu}</div>
            </div>
          ))}
      </div>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouveau message</h2>
            <form onSubmit={send}>
              <div className="form-group"><label>ID destinataire (utilisateur)</label>
                <input type="number" value={f.destinataire_id} onChange={e => setF({...f, destinataire_id:e.target.value})} required />
                <small style={{color:'#6b7a90'}}>Demandez l'ID utilisateur à l'accueil de la clinique</small>
              </div>
              <div className="form-group"><label>Sujet</label><input value={f.sujet} onChange={e => setF({...f, sujet:e.target.value})} /></div>
              <div className="form-group"><label>Message</label><textarea rows="5" value={f.contenu} onChange={e => setF({...f, contenu:e.target.value})} required /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
                <button className="btn-primary">Envoyer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
