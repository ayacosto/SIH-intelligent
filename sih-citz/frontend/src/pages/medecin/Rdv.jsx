import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

const EMPTY_RDV = { patient_id: '', date_rdv: '', heure_rdv: '', motif: '', type_consultation: 'presentiel', notes: '' }

export default function MedecinRdv() {
  const [list, setList] = useState([])
  const [filter, setFilter] = useState('')
  const [patients, setPatients] = useState([])
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState(EMPTY_RDV)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const load = () => api.get('/api/medecin/rdv' + (filter ? `?statut=${filter}` : '')).then(r => setList(r.data))
  useEffect(() => { load() }, [filter])

  const openModal = () => {
    api.get('/api/medecin/patients').then(r => setPatients(r.data))
    setForm(EMPTY_RDV); setErr(''); setOpen(true)
  }

  const save = async e => {
    e.preventDefault()
    if (!form.patient_id) { setErr('Veuillez sélectionner un patient'); return }
    if (!form.date_rdv || !form.heure_rdv) { setErr('Date et heure obligatoires'); return }
    setSaving(true); setErr('')
    try {
      await api.post('/api/medecin/rdv', { ...form, patient_id: Number(form.patient_id) })
      setOpen(false); load()
    } catch (ex) {
      setErr(ex.response?.data?.detail || 'Erreur lors de la création')
    } finally { setSaving(false) }
  }

  const update = async (id, statut) => { await api.patch(`/api/medecin/rdv/${id}`, { statut }); load() }

  const BADGE = { planifie: 'badge-info', confirme: 'badge-success', termine: 'badge-muted', annule: 'badge-danger' }
  const TYPE_LABEL = { presentiel: 'Présentiel', teleconsultation: 'Téléconsultation', urgence: 'Urgence' }

  return (
    <Layout title="Rendez-vous">
      <div className="toolbar">
        <select value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Tous les statuts</option>
          <option value="planifie">Planifié</option>
          <option value="confirme">Confirmé</option>
          <option value="termine">Terminé</option>
          <option value="annule">Annulé</option>
        </select>
        <div style={{ flex: 1 }} />
        <button className="btn-primary btn-sm" style={{ background: '#22c55e', border: 'none' }} onClick={openModal}>
          + Nouveau RDV
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th><th>Heure</th><th>Patient</th><th>Motif</th>
              <th>Type</th><th>Statut</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan="7" className="empty-state">Aucun rendez-vous</td></tr>}
            {list.map(r => (
              <tr key={r.id}>
                <td>{r.date_rdv}</td>
                <td>{r.heure_rdv}</td>
                <td>
                  <Link to={`/medecin/patients/${r.patient_id}`} style={{ fontWeight: 500, color: '#1e3a5f' }}>
                    {r.patient}
                  </Link>
                </td>
                <td>{r.motif || '—'}</td>
                <td><span style={{ fontSize: 13 }}>{TYPE_LABEL[r.type_consultation] || r.type_consultation}</span></td>
                <td><span className={`badge ${BADGE[r.statut] || ''}`}>{r.statut}</span></td>
                <td>
                  <div className="row-actions">
                    <Link to={`/medecin/patients/${r.patient_id}`}>
                      <button className="btn-secondary btn-sm">Dossier</button>
                    </Link>
                    {r.statut === 'planifie' && (
                      <button className="btn-primary btn-sm" onClick={() => update(r.id, 'confirme')}>Confirmer</button>
                    )}
                    {r.statut === 'confirme' && (
                      <Link to={`/medecin/patients/${r.patient_id}`}>
                        <button className="btn-primary btn-sm" style={{ background: '#7c3aed', border: 'none' }}>
                          Consulter
                        </button>
                      </Link>
                    )}
                    {r.statut === 'confirme' && (
                      <button className="btn-secondary btn-sm" onClick={() => update(r.id, 'termine')}>Terminer</button>
                    )}
                    {r.statut !== 'annule' && r.statut !== 'termine' && (
                      <button className="btn-danger btn-sm" onClick={() => update(r.id, 'annule')}>Annuler</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 540 }}>
            <h2 style={{ marginBottom: 20 }}>Planifier un rendez-vous</h2>
            <form onSubmit={save}>
              <div className="form-group">
                <label>Patient *</label>
                <select value={form.patient_id} onChange={e => setForm({ ...form, patient_id: e.target.value })} required>
                  <option value="">— Sélectionner un patient —</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>
                  ))}
                </select>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Date *</label>
                  <input type="date" value={form.date_rdv} onChange={e => setForm({ ...form, date_rdv: e.target.value })} required />
                </div>
                <div className="form-group">
                  <label>Heure *</label>
                  <input type="time" value={form.heure_rdv} onChange={e => setForm({ ...form, heure_rdv: e.target.value })} required />
                </div>
              </div>
              <div className="form-group">
                <label>Type de consultation</label>
                <select value={form.type_consultation} onChange={e => setForm({ ...form, type_consultation: e.target.value })}>
                  <option value="presentiel">Présentiel</option>
                  <option value="teleconsultation">Téléconsultation</option>
                  <option value="urgence">Urgence</option>
                </select>
              </div>
              <div className="form-group">
                <label>Motif</label>
                <input value={form.motif} onChange={e => setForm({ ...form, motif: e.target.value })} placeholder="Raison du rendez-vous..." />
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={3} placeholder="Informations complémentaires..." />
              </div>
              {err && <p style={{ color: '#ef4444', fontSize: 13, marginBottom: 10 }}>{err}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
                <button className="btn-primary" disabled={saving}>{saving ? 'Enregistrement...' : 'Planifier'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
