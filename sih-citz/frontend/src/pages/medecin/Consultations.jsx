import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

const EMPTY = { patient_id: '', rdv_id: '', motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '' }

export default function MedecinConsultations() {
  const [list, setList] = useState([])
  const [patients, setPatients] = useState([])
  const [patientRdvs, setPatientRdvs] = useState([])
  const [open, setOpen] = useState(false)
  const [editId, setEditId] = useState(null) // null = new, number = editing
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState('')

  const load = () => api.get('/api/medecin/consultations').then(r => setList(r.data))
  useEffect(() => { load() }, [])

  const openNew = () => {
    api.get('/api/medecin/patients').then(r => setPatients(r.data))
    setForm(EMPTY); setPatientRdvs([]); setEditId(null); setErr(''); setOpen(true)
  }

  const openEdit = (c) => {
    setEditId(c.id)
    setForm({
      patient_id: String(c.patient_id),
      rdv_id: '',
      motif: c.motif || '',
      diagnostic: c.diagnostic || '',
      traitement: '',
      notes: '',
      compte_rendu: '',
    })
    setPatientRdvs([]); setErr(''); setOpen(true)
  }

  const handlePatientChange = (pid) => {
    setForm(f => ({ ...f, patient_id: pid, rdv_id: '' }))
    setPatientRdvs([])
    if (pid) {
      api.get(`/api/medecin/patients/${pid}/rdv`)
        .then(r => setPatientRdvs(r.data))
        .catch(() => setPatientRdvs([]))
    }
  }

  const save = async e => {
    e.preventDefault()
    setSaving(true); setErr('')
    try {
      if (editId) {
        await api.patch(`/api/medecin/consultations/${editId}`, {
          motif: form.motif || null,
          diagnostic: form.diagnostic || null,
          traitement: form.traitement || null,
          notes: form.notes || null,
          compte_rendu: form.compte_rendu || null,
        })
      } else {
        if (!form.patient_id) { setErr('Veuillez sélectionner un patient'); setSaving(false); return }
        const payload = { ...form, patient_id: Number(form.patient_id) }
        if (!payload.rdv_id) delete payload.rdv_id
        else payload.rdv_id = Number(payload.rdv_id)
        await api.post('/api/medecin/consultations', payload)
      }
      setOpen(false); load()
    } catch (ex) {
      setErr(ex.response?.data?.detail || 'Erreur')
    } finally { setSaving(false) }
  }

  return (
    <Layout title="Mes consultations">
      <div className="toolbar">
        <div style={{ flex: 1 }} />
        <button className="btn-primary btn-sm" style={{ background: '#22c55e', border: 'none' }} onClick={openNew}>
          + Nouvelle consultation
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Date</th><th>Patient</th><th>Motif</th><th>Diagnostic</th><th></th></tr>
          </thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan="5" className="empty-state">Aucune consultation</td></tr>}
            {list.map(c => (
              <tr key={c.id}>
                <td>{c.date}</td>
                <td>{c.patient}</td>
                <td>{c.motif || '—'}</td>
                <td style={{ color: c.diagnostic ? '#1a2233' : '#94a3b8' }}>
                  {c.diagnostic || 'À compléter'}
                </td>
                <td>
                  <div className="row-actions">
                    <button className="btn-secondary btn-sm" onClick={() => openEdit(c)}>Modifier</button>
                    <Link to={`/medecin/patients/${c.patient_id}`}>
                      <button className="btn-secondary btn-sm">Dossier</button>
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="modal-overlay" onClick={() => setOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 600 }}>
            <h2 style={{ marginBottom: 20 }}>{editId ? 'Modifier la consultation' : 'Nouvelle consultation'}</h2>
            <form onSubmit={save}>
              {!editId && (
                <>
                  <div className="form-group">
                    <label>Patient *</label>
                    <select value={form.patient_id} onChange={e => handlePatientChange(e.target.value)} required>
                      <option value="">— Sélectionner un patient —</option>
                      {patients.map(p => (
                        <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>
                      ))}
                    </select>
                  </div>
                  {patientRdvs.length > 0 && (
                    <div className="form-group">
                      <label>
                        Associer à un RDV
                        <span style={{ color: '#94a3b8', fontWeight: 400, fontSize: 11, marginLeft: 6 }}>
                          (optionnel — ferme automatiquement le RDV)
                        </span>
                      </label>
                      <select value={form.rdv_id} onChange={e => setForm({ ...form, rdv_id: e.target.value })}>
                        <option value="">— Aucun RDV —</option>
                        {patientRdvs.map(r => (
                          <option key={r.id} value={r.id}>
                            {r.date_rdv} {r.heure_rdv}{r.motif ? ` — ${r.motif}` : ''} [{r.statut}]
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}
              <div className="form-group">
                <label>Motif</label>
                <input value={form.motif} onChange={e => setForm({ ...form, motif: e.target.value })} placeholder="Raison de la consultation..." />
              </div>
              <div className="form-group">
                <label>Diagnostic</label>
                <textarea value={form.diagnostic} onChange={e => setForm({ ...form, diagnostic: e.target.value })} rows={3} placeholder="Diagnostic établi..." />
              </div>
              <div className="form-group">
                <label>Traitement prescrit</label>
                <textarea value={form.traitement} onChange={e => setForm({ ...form, traitement: e.target.value })} rows={2} placeholder="Traitement recommandé..." />
              </div>
              <div className="form-group">
                <label>Compte-rendu</label>
                <textarea value={form.compte_rendu} onChange={e => setForm({ ...form, compte_rendu: e.target.value })} rows={3} placeholder="Compte-rendu détaillé..." />
              </div>
              <div className="form-group">
                <label>Notes</label>
                <textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="Notes complémentaires..." />
              </div>
              {err && <p style={{ color: '#ef4444', fontSize: 13, marginBottom: 10 }}>{err}</p>}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Annuler</button>
                <button className="btn-primary" disabled={saving}>
                  {saving ? 'Enregistrement...' : editId ? 'Mettre à jour' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
