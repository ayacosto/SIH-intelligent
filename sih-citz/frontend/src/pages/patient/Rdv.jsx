import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientRdv() {
  const [list, setList] = useState([])
  const [meds, setMeds] = useState([])
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({medecin_id:'', date_rdv:'', heure_rdv:'', motif:'', type_consultation:'presentiel'})
  const load = () => api.get('/api/patient/rdv').then(r => setList(r.data))
  useEffect(() => { load(); api.get('/api/public/medecins').then(r => setMeds(r.data)) }, [])

  const create = async e => {
    e.preventDefault()
    await api.post('/api/patient/rdv', {...f, medecin_id: Number(f.medecin_id)})
    setOpen(false); setF({medecin_id:'', date_rdv:'', heure_rdv:'', motif:'', type_consultation:'presentiel'}); load()
  }
  const annuler = async (id) => {
    if (!confirm('Annuler ce rendez-vous ?')) return
    await api.patch(`/api/patient/rdv/${id}/annuler`); load()
  }
  const badge = s => ({planifie:'badge-info', confirme:'badge-success', termine:'badge-muted', annule:'badge-danger'})[s] || ''

  return (
    <Layout title="Mes rendez-vous">
      <div className="toolbar">
        <div></div>
        <button className="btn-primary" onClick={() => setOpen(true)}>+ Prendre un rendez-vous</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Heure</th><th>Médecin</th><th>Spécialité</th><th>Type</th><th>Motif</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan="8" className="empty-state">Aucun rendez-vous</td></tr>}
            {list.map(r => (
              <tr key={r.id}>
                <td>{r.date_rdv}</td><td>{r.heure_rdv}</td>
                <td>Dr {r.medecin}</td><td>{r.specialite}</td>
                <td>{r.type_consultation === 'teleconsultation' ? 'Téléconsultation' : 'Présentiel'}</td>
                <td>{r.motif || '—'}</td>
                <td><span className={`badge ${badge(r.statut)}`}>{r.statut}</span></td>
                <td>{['planifie','confirme'].includes(r.statut) && <button className="btn-danger btn-sm" onClick={() => annuler(r.id)}>Annuler</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouveau rendez-vous</h2>
            <form onSubmit={create}>
              <div className="form-group"><label>Médecin</label>
                <select value={f.medecin_id} onChange={e => setF({...f, medecin_id: e.target.value})} required>
                  <option value="">— Choisir —</option>
                  {meds.map(m => <option key={m.id} value={m.id}>Dr {m.prenom} {m.nom} - {m.specialite}</option>)}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Date</label><input type="date" value={f.date_rdv} onChange={e => setF({...f, date_rdv: e.target.value})} required /></div>
                <div className="form-group"><label>Heure</label><input type="time" value={f.heure_rdv} onChange={e => setF({...f, heure_rdv: e.target.value})} required /></div>
              </div>
              <div className="form-group"><label>Type</label>
                <select value={f.type_consultation} onChange={e => setF({...f, type_consultation: e.target.value})}>
                  <option value="presentiel">Présentiel</option>
                  <option value="teleconsultation">Téléconsultation</option>
                </select>
              </div>
              <div className="form-group"><label>Motif</label><textarea value={f.motif} onChange={e => setF({...f, motif: e.target.value})} /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
                <button type="submit" className="btn-primary">Confirmer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
