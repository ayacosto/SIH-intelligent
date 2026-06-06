import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function MedecinProfil() {
  const [d, setD] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { api.get('/api/medecin/profil').then(r => setD(r.data)) }, [])
  const upd = k => e => setD({...d, [k]: k==='disponible' ? e.target.checked : e.target.value})
  const save = async e => {
    e.preventDefault()
    await api.patch('/api/medecin/profil', {
      biographie: d.biographie, sous_specialite: d.sous_specialite, diplomes: d.diplomes,
      experience_annees: Number(d.experience_annees) || 0, horaires: d.horaires,
      contact_urgence: d.contact_urgence, disponible: d.disponible
    })
    setMsg('Profil mis à jour'); setTimeout(()=>setMsg(''), 2000)
  }
  if (!d) return <Layout title="Mon profil">Chargement...</Layout>
  return (
    <Layout title="Mon profil médecin">
      <div className="card" style={{maxWidth:680}}>
        {msg && <div className="success-msg">{msg}</div>}
        <form onSubmit={save}>
          <div className="form-row">
            <div className="form-group"><label>Spécialité</label><input value={d.specialite} disabled /></div>
            <div className="form-group"><label>Service</label><input value={d.service || '—'} disabled /></div>
          </div>
          <div className="form-group"><label>Sous-spécialité</label><input value={d.sous_specialite || ''} onChange={upd('sous_specialite')} /></div>
          <div className="form-group"><label>Biographie</label><textarea rows="4" value={d.biographie || ''} onChange={upd('biographie')} /></div>
          <div className="form-group"><label>Diplômes</label><textarea value={d.diplomes || ''} onChange={upd('diplomes')} /></div>
          <div className="form-row">
            <div className="form-group"><label>Années d'expérience</label><input type="number" value={d.experience_annees || 0} onChange={upd('experience_annees')} /></div>
            <div className="form-group"><label>N° d'ordre</label><input value={d.numero_ordre || ''} disabled /></div>
          </div>
          <div className="form-group"><label>Horaires</label><input value={d.horaires || ''} onChange={upd('horaires')} /></div>
          <div className="form-group"><label>Contact d'urgence</label><input value={d.contact_urgence || ''} onChange={upd('contact_urgence')} /></div>
          <div className="form-group">
            <label><input type="checkbox" checked={d.disponible} onChange={upd('disponible')} /> Disponible</label>
          </div>
          <button className="btn-primary">Enregistrer</button>
        </form>
      </div>
    </Layout>
  )
}
