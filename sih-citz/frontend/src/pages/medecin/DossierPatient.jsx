import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

/* ── helpers ── */
function age(dateStr) {
  if (!dateStr) return null
  const diff = Date.now() - new Date(dateStr).getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

function today() {
  return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })
}

/* ── print stylesheet injected once ── */
const PRINT_STYLE = `
@media print {
  body * { visibility: hidden !important; }
  #dossier-print, #dossier-print * { visibility: visible !important; }
  #dossier-print {
    position: absolute; inset: 0;
    padding: 32px 42px;
    font-family: 'Segoe UI', Arial, sans-serif;
    font-size: 12px; color: #111827; line-height: 1.65;
  }
  .no-print    { display: none !important; }
  .tab-bar     { display: none !important; }
  .tab-content { display: none !important; }
  .print-only  { display: block !important; }
  .page-break  { page-break-before: always; }

  .print-section-title {
    font-size: 13px; font-weight: 800; text-transform: uppercase;
    letter-spacing: 0.06em; color: #111827;
    border-bottom: 2px solid #111827;
    padding-bottom: 5px; margin-bottom: 12px; margin-top: 26px;
  }

  .print-table { width: 100%; border-collapse: collapse; font-size: 11px; }
  .print-table th {
    text-align: left; padding: 6px 8px;
    background: #f3f4f6; color: #111827;
    border-bottom: 1.5px solid #d1d5db; font-weight: 700;
    text-transform: uppercase; font-size: 10px; letter-spacing: 0.05em;
  }
  .print-table td { padding: 5px 8px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
  .print-table tr:last-child td { border-bottom: none; }

  .print-row { padding: 6px 0; border-bottom: 1px solid #f3f4f6; }
  .print-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 32px; }
  .print-label { font-weight: 600; color: #374151; }

  .print-consult-block {
    border-left: 3px solid #111827;
    padding: 8px 12px; margin-bottom: 10px;
    background: #f9fafb; border-radius: 0 4px 4px 0;
  }

  .print-badge-active   { background: #dcfce7; color: #166534; border: 1px solid #86efac; border-radius: 4px; padding: 1px 7px; font-size: 10px; font-weight: 700; }
  .print-badge-inactive { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; border-radius: 4px; padding: 1px 7px; font-size: 10px; font-weight: 700; }
  .print-badge-neutral  { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; border-radius: 4px; padding: 1px 7px; font-size: 10px; font-weight: 700; }

  .print-avatar {
    width: 42px; height: 42px; border-radius: 50%;
    background: #111827; color: #fff;
    display: inline-flex; align-items: center; justify-content: center;
    font-size: 15px; font-weight: 700; flex-shrink: 0;
    vertical-align: middle; margin-right: 12px;
  }
}
`

export default function DossierPatient() {
  const { id } = useParams()
  const [d, setD] = useState(null)
  const [tab, setTab] = useState('info')

  const [patientRdvs, setPatientRdvs] = useState([])
  const [editConsultId, setEditConsultId] = useState(null) // null = new, number = editing

  /* modals */
  const [openConsult, setOpenConsult] = useState(false)
  const [openHist, setOpenHist] = useState(false)
  const [openOrd, setOpenOrd] = useState(false)
  const [openCond, setOpenCond] = useState(false)
  const [openMed, setOpenMed] = useState(false)
  const [openAllergy, setOpenAllergy] = useState(false)
  const [openObs, setOpenObs] = useState(false)

  /* form state */
  const [consult, setConsult] = useState({ motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '', rdv_id: '' })
  const [hist, setHist] = useState({ type_evenement: 'consultation', titre: '', description: '', date_evenement: new Date().toISOString().slice(0, 10) })
  const [ord, setOrd] = useState({ notes: '', medicaments: [{ medicament: '', dosage: '', duree: '', instructions: '' }] })
  const [selectedConsult, setSelectedConsult] = useState(null)
  const [cond, setCond] = useState({ name: '', clinical_status: 'active', onset_date: '' })
  const [med, setMed] = useState({ name: '', code: '', status: 'active', dosage_text: '' })
  const [allergy, setAllergy] = useState({ name: '', criticality: 'high', reactions: '' })
  const [obs, setObs] = useState({ name: '', value: '', unit: '', effective_date: '', category: 'laboratory' })

  const load = () => api.get(`/api/medecin/patients/${id}/dossier`).then(r => setD(r.data))
  useEffect(() => { load() }, [id])

  /* inject print style once */
  useEffect(() => {
    if (document.getElementById('dossier-print-style')) return
    const s = document.createElement('style')
    s.id = 'dossier-print-style'
    s.textContent = PRINT_STYLE
    document.head.appendChild(s)
  }, [])

  /* save handlers */
  const openConsultModal = () => {
    api.get(`/api/medecin/patients/${id}/rdv`).then(r => setPatientRdvs(r.data)).catch(() => setPatientRdvs([]))
    setEditConsultId(null)
    setConsult({ motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '', rdv_id: '' })
    setOpenConsult(true)
  }

  const openEditConsultModal = (c) => {
    api.get(`/api/medecin/patients/${id}/rdv`).then(r => setPatientRdvs(r.data)).catch(() => setPatientRdvs([]))
    setEditConsultId(c.id)
    setConsult({
      motif: c.motif || '',
      diagnostic: c.diagnostic || '',
      traitement: c.traitement || '',
      notes: c.notes || '',
      compte_rendu: c.compte_rendu || '',
      rdv_id: c.rdv_id ? String(c.rdv_id) : '',
    })
    setOpenConsult(true)
  }

  const saveConsult = async e => {
    e.preventDefault()
    if (editConsultId) {
      await api.patch(`/api/medecin/consultations/${editConsultId}`, {
        motif: consult.motif || null,
        diagnostic: consult.diagnostic || null,
        traitement: consult.traitement || null,
        notes: consult.notes || null,
        compte_rendu: consult.compte_rendu || null,
      })
    } else {
      const payload = { ...consult, patient_id: Number(id) }
      if (!consult.rdv_id) delete payload.rdv_id
      else payload.rdv_id = Number(consult.rdv_id)
      await api.post('/api/medecin/consultations', payload)
    }
    setOpenConsult(false)
    setConsult({ motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '', rdv_id: '' })
    setEditConsultId(null)
    load()
  }
  const saveHist = async e => {
    e.preventDefault()
    await api.post('/api/medecin/historique', { ...hist, patient_id: Number(id) })
    setOpenHist(false); load()
  }
  const saveOrd = async e => {
    e.preventDefault()
    await api.post('/api/medecin/ordonnances', {
      consultation_id: selectedConsult, patient_id: Number(id),
      notes: ord.notes, medicaments: ord.medicaments.filter(m => m.medicament)
    })
    setOpenOrd(false); setOrd({ notes: '', medicaments: [{ medicament: '', dosage: '', duree: '', instructions: '' }] }); load()
  }
  const addMedLine = () => setOrd({ ...ord, medicaments: [...ord.medicaments, { medicament: '', dosage: '', duree: '', instructions: '' }] })

  const saveCond = async e => {
    e.preventDefault()
    await api.post(`/api/medecin/patients/${id}/conditions`, cond)
    setOpenCond(false); setCond({ name: '', clinical_status: 'active', onset_date: '' }); load()
  }
  const saveMed = async e => {
    e.preventDefault()
    await api.post(`/api/medecin/patients/${id}/medications`, med)
    setOpenMed(false); setMed({ name: '', code: '', status: 'active', dosage_text: '' }); load()
  }
  const saveAllergy = async e => {
    e.preventDefault()
    const reactions = allergy.reactions.split(',').map(r => r.trim()).filter(Boolean)
    await api.post(`/api/medecin/patients/${id}/allergies`, { ...allergy, reactions })
    setOpenAllergy(false); setAllergy({ name: '', criticality: 'high', reactions: '' }); load()
  }
  const saveObs = async e => {
    e.preventDefault()
    await api.post(`/api/medecin/patients/${id}/observations`, obs)
    setOpenObs(false); setObs({ name: '', value: '', unit: '', effective_date: '', category: 'laboratory' }); load()
  }

  /* delete handlers */
  const delCond = async cid => { await api.delete(`/api/medecin/patients/${id}/conditions/${cid}`); load() }
  const delMed = async mid => { await api.delete(`/api/medecin/patients/${id}/medications/${mid}`); load() }
  const delAllergy = async aid => { await api.delete(`/api/medecin/patients/${id}/allergies/${aid}`); load() }
  const delObs = async oid => { await api.delete(`/api/medecin/patients/${id}/observations/${oid}`); load() }

  if (!d) return <Layout title="Dossier patient"><div style={{ padding: 40, color: '#6b7a90' }}>Chargement du dossier...</div></Layout>
  const p = d.patient
  const patientAge = age(p.date_naissance)

  const TABS = [
    { key: 'info', label: 'Informations générales' },
    { key: 'clinique', label: 'Données cliniques'  },
    { key: 'consultations', label: `Consultations (${d.consultations?.length ?? 0})` },
    { key: 'ordonnances', label: `Ordonnances (${d.ordonnances?.length ?? 0})` },
    { key: 'historique', label: `Historique (${d.historique?.length ?? 0})` },
  ]

  /* ── styles ── */
  const S = {
    header: {
      background: 'linear-gradient(135deg, #1e3a5f 0%, #2d5a8e 100%)',
      borderRadius: 12,
      padding: '24px 28px',
      color: '#fff',
      marginBottom: 20,
      display: 'flex',
      alignItems: 'center',
      gap: 24,
    },
    avatar: {
      width: 64, height: 64, borderRadius: '50%',
      background: 'rgba(255,255,255,0.2)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 26, fontWeight: 700, flexShrink: 0,
    },
    headerInfo: { flex: 1 },
    patientName: { fontSize: 22, fontWeight: 700, marginBottom: 6 },
    metaRow: { display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 13, opacity: 0.9 },
    metaItem: { display: 'flex', alignItems: 'center', gap: 5 },
    badgeWhite: { background: 'rgba(255,255,255,0.2)', padding: '2px 10px', borderRadius: 10, fontSize: 12 },
    alertBanner: {
      background: '#fef2f2', border: '1px solid #fca5a5',
      borderRadius: 8, padding: '10px 16px',
      color: '#991b1b', fontSize: 13, marginBottom: 16,
      display: 'flex', alignItems: 'center', gap: 8,
    },
    sectionCard: {
      background: '#fff', border: '1px solid #e3e8ef',
      borderRadius: 10, padding: '20px 24px', marginBottom: 16,
    },
    sectionHeader: {
      display: 'flex', justifyContent: 'space-between',
      alignItems: 'center', marginBottom: 16,
      paddingBottom: 12, borderBottom: '1px solid #f0f4f8',
    },
    sectionTitle: { fontSize: 15, fontWeight: 600, color: '#111827', display: 'flex', alignItems: 'center', gap: 8 },
    infoGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' },
    infoItem: { display: 'flex', flexDirection: 'column', gap: 2 },
    infoLabel: { fontSize: 11, color: '#6b7a90', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' },
    infoValue: { fontSize: 14, color: '#1a2233', fontWeight: 500 },
    listItem: {
      padding: '12px 0', borderBottom: '1px solid #f5f7fa',
      display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start',
    },
    pill: (color) => ({
      background: color + '15', color: color,
      padding: '2px 10px', borderRadius: 10, fontSize: 12, fontWeight: 500,
    }),
    tabBar: {
      display: 'flex', gap: 4, marginBottom: 20,
      borderBottom: '2px solid #e3e8ef', paddingBottom: 0,
    },
    tab: (active) => ({
      padding: '9px 16px', fontSize: 13, fontWeight: 500, cursor: 'pointer',
      border: 'none', background: 'transparent',
      borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
      color: active ? '#2563eb' : '#6b7a90',
      marginBottom: -2, transition: 'all .15s',
    }),
  }

  const initials = `${p.prenom?.[0] ?? ''}${p.nom?.[0] ?? ''}`.toUpperCase()

  const hasAllergies = (p.allergies_structured?.length > 0) || p.allergies

  return (
    <Layout title={`Dossier — ${p.nom} ${p.prenom}`}>
      <div id="dossier-print">

        {/* ── Back + actions bar ── */}
        <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Link to="/medecin/patients" style={{ fontSize: 13, color: '#6b7a90', textDecoration: 'none' }}>
            ← Retour à la liste
          </Link>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn-secondary btn-sm" onClick={() => window.print()}>
              Télécharger PDF
            </button>
            <button className="btn-primary btn-sm" onClick={openConsultModal}>+ Consultation</button>
            <button className="btn-secondary btn-sm" onClick={() => setOpenHist(true)}>+ Événement</button>
          </div>
        </div>

        {/* ── Patient header banner ── */}
        <div className="no-print" style={S.header}>
          <div style={S.avatar}>{initials}</div>
          <div style={S.headerInfo}>
            <div style={S.patientName}>{p.prenom} {p.nom}</div>
            <div style={S.metaRow}>
              {patientAge && <span style={S.metaItem}>{patientAge} ans</span>}
              {p.sexe && <span style={S.metaItem}>• {p.sexe === 'M' ? 'Masculin' : p.sexe === 'F' ? 'Féminin' : p.sexe}</span>}
              {p.date_naissance && <span style={S.metaItem}>• Né(e) le {p.date_naissance}</span>}
              {p.groupe_sanguin && (
                <span style={S.badgeWhite}>Groupe {p.groupe_sanguin}</span>
              )}
              {p.medbrain_id && (
                <span style={S.badgeWhite}>N° dossier : {p.medbrain_id}</span>
              )}
            </div>
          </div>
        </div>

        {/* ── Allergy alert ── */}
        {hasAllergies && (
          <div style={S.alertBanner}>
            <span style={{ fontSize: 16 }}>⚠</span>
            <div>
              <strong>Allergies connues : </strong>
              {p.allergies_structured?.length > 0
                ? p.allergies_structured.map(a => a.name).join(', ')
                : p.allergies}
            </div>
          </div>
        )}

        {/* ── Tab bar ── */}
        <div style={S.tabBar} className="tab-bar no-print">
          {TABS.map(t => (
            <button key={t.key} style={S.tab(tab === t.key)} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ════════════════════════════════════════
            TAB — Informations générales
        ════════════════════════════════════════ */}
        {tab === 'info' && (
          <div className="tab-content">
            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Identité du patient</span>
              </div>
              <div style={S.infoGrid}>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Nom complet</span>
                  <span style={S.infoValue}>{p.prenom} {p.nom}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Date de naissance</span>
                  <span style={S.infoValue}>{p.date_naissance || '—'}{patientAge ? ` (${patientAge} ans)` : ''}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Sexe</span>
                  <span style={S.infoValue}>{p.sexe === 'M' ? 'Masculin' : p.sexe === 'F' ? 'Féminin' : p.sexe || '—'}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Groupe sanguin</span>
                  <span style={S.infoValue}>{p.groupe_sanguin || '—'}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Téléphone</span>
                  <span style={S.infoValue}>{p.telephone || '—'}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Email</span>
                  <span style={S.infoValue}>{p.email}</span>
                </div>
                <div style={S.infoItem}>
                  <span style={S.infoLabel}>Ville</span>
                  <span style={S.infoValue}>{p.ville || '—'}</span>
                </div>
                {p.medbrain_id && (
                  <div style={S.infoItem}>
                    <span style={S.infoLabel}>N° dossier</span>
                    <span style={S.infoValue}><span className="badge badge-muted">{p.medbrain_id}</span></span>
                  </div>
                )}
              </div>
            </div>

            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Antécédents médicaux</span>
              </div>
              <div style={{ fontSize: 14, color: p.antecedents ? '#1a2233' : '#6b7a90', lineHeight: 1.6 }}>
                {p.antecedents || 'Aucun antécédent renseigné'}
              </div>
            </div>

            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Allergies (texte libre)</span>
              </div>
              <div style={{ fontSize: 14, color: p.allergies ? '#991b1b' : '#6b7a90', lineHeight: 1.6 }}>
                {p.allergies || 'Aucune allergie renseignée'}
              </div>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════
            TAB — Données cliniques (MedBrain)
        ════════════════════════════════════════ */}
        {tab === 'clinique' && (
          <div className="tab-content">
            {/* Conditions */}
            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Conditions actives</span>
                <button className="btn-primary btn-sm no-print" onClick={() => setOpenCond(true)}>+ Ajouter</button>
              </div>
              {(!p.conditions || p.conditions.length === 0)
                ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucune condition enregistrée</p>
                : p.conditions.map(c => (
                  <div key={c.id} style={S.listItem}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <strong style={{ fontSize: 14 }}>{c.name}</strong>
                      <span style={S.pill(c.clinical_status === 'active' ? '#111827' : '#6b7a90')}>{c.clinical_status}</span>
                      {c.onset_date && <span style={{ color: '#6b7a90', fontSize: 12 }}>depuis {c.onset_date}</span>}
                    </div>
                    <button className="btn-danger btn-sm no-print" onClick={() => delCond(c.id)}>×</button>
                  </div>
                ))
              }
            </div>

            {/* Médicaments */}
            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Médicaments actifs</span>
                <button className="btn-primary btn-sm no-print" onClick={() => setOpenMed(true)}>+ Ajouter</button>
              </div>
              {(!p.medications || p.medications.length === 0)
                ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucun médicament enregistré</p>
                : p.medications.map(m => (
                  <div key={m.id} style={S.listItem}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
                        <strong style={{ fontSize: 14 }}>{m.name}</strong>
                        <span style={S.pill(m.status === 'active' ? '#2563eb' : '#6b7a90')}>{m.status}</span>
                      </div>
                      {m.dosage_text && <div style={{ fontSize: 12, color: '#6b7a90' }}>{m.dosage_text}</div>}
                      {m.code && <div style={{ fontSize: 11, color: '#94a3b8' }}>RxCUI: {m.code}</div>}
                    </div>
                    <button className="btn-danger btn-sm no-print" onClick={() => delMed(m.id)}>×</button>
                  </div>
                ))
              }
            </div>

            {/* Allergies structurées */}
            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Allergies (structurées)</span>
                <button className="btn-primary btn-sm no-print" onClick={() => setOpenAllergy(true)}>+ Ajouter</button>
              </div>
              {(!p.allergies_structured || p.allergies_structured.length === 0)
                ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucune allergie structurée</p>
                : p.allergies_structured.map(a => (
                  <div key={a.id} style={{ ...S.listItem, alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                        <strong style={{ fontSize: 14, color: '#991b1b' }}>{a.name}</strong>
                        <span style={S.pill('#dc2626')}>{a.criticality}</span>
                      </div>
                      {a.reactions?.length > 0 && (
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {a.reactions.map((r, i) => (
                            <span key={i} style={{ background: '#fef2f2', color: '#991b1b', padding: '2px 8px', borderRadius: 10, fontSize: 12 }}>{r.reaction ?? r}</span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button className="btn-danger btn-sm no-print" onClick={() => delAllergy(a.id)}>×</button>
                  </div>
                ))
              }
            </div>

            {/* Observations */}
            <div style={S.sectionCard}>
              <div style={S.sectionHeader}>
                <span style={S.sectionTitle}>Observations & Analyses biologiques</span>
                <button className="btn-primary btn-sm no-print" onClick={() => setOpenObs(true)}>+ Ajouter</button>
              </div>
              {(!p.observations || p.observations.length === 0)
                ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucune observation enregistrée</p>
                : (
                  <div className="table-wrap" style={{ border: 'none', margin: 0 }}>
                    <table>
                      <thead>
                        <tr><th>Paramètre</th><th>Valeur</th><th>Unité</th><th>Date</th><th>Type</th><th className="no-print"></th></tr>
                      </thead>
                      <tbody>
                        {p.observations.map(o => (
                          <tr key={o.id}>
                            <td><strong>{o.name}</strong></td>
                            <td style={{ color: '#111827', fontWeight: 600 }}>{o.value || '—'}</td>
                            <td>{o.unit || '—'}</td>
                            <td>{o.effective_date || '—'}</td>
                            <td>
                              <span style={S.pill(o.category === 'laboratory' ? '#7c3aed' : '#0891b2')}>
                                {o.category === 'laboratory' ? 'Labo' : 'Vitales'}
                              </span>
                            </td>
                            <td className="no-print">
                              <button className="btn-danger btn-sm" onClick={() => delObs(o.id)}>×</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              }
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════
            TAB — Consultations
        ════════════════════════════════════════ */}
        {tab === 'consultations' && (
          <div style={S.sectionCard} className="tab-content">
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>Historique des consultations</span>
              <button className="btn-primary btn-sm no-print" onClick={openConsultModal}>+ Nouvelle consultation</button>
            </div>
            {d.consultations.length === 0
              ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucune consultation enregistrée</p>
              : d.consultations.map(c => (
                <div key={c.id} style={{ ...S.listItem, flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontWeight: 600, color: '#111827', fontSize: 14 }}>{c.date}</span>
                      {c.motif && <span style={S.pill('#111827')}>{c.motif}</span>}
                      {!c.diagnostic && !c.traitement && !c.compte_rendu && (
                        <span style={S.pill('#f59e0b')}>À compléter</span>
                      )}
                    </div>
                    <div className="no-print" style={{ display: 'flex', gap: 6 }}>
                      <button className="btn-secondary btn-sm" onClick={() => openEditConsultModal(c)}>Modifier</button>
                      <button className="btn-secondary btn-sm" onClick={() => { setSelectedConsult(c.id); setOpenOrd(true) }}>
                        + Ordonnance
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', fontSize: 13 }}>
                    {c.diagnostic && (
                      <div>
                        <div style={S.infoLabel}>Diagnostic</div>
                        <div style={{ color: '#1a2233', marginTop: 2 }}>{c.diagnostic}</div>
                      </div>
                    )}
                    {c.traitement && (
                      <div>
                        <div style={S.infoLabel}>Traitement</div>
                        <div style={{ color: '#1a2233', marginTop: 2 }}>{c.traitement}</div>
                      </div>
                    )}
                    {c.compte_rendu && (
                      <div style={{ gridColumn: 'span 2' }}>
                        <div style={S.infoLabel}>Compte-rendu</div>
                        <div style={{ color: '#1a2233', marginTop: 2, lineHeight: 1.6 }}>{c.compte_rendu}</div>
                      </div>
                    )}
                    {c.notes && (
                      <div style={{ gridColumn: 'span 2' }}>
                        <div style={S.infoLabel}>Notes</div>
                        <div style={{ color: '#6b7a90', marginTop: 2, fontStyle: 'italic' }}>{c.notes}</div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {/* ════════════════════════════════════════
            TAB — Ordonnances
        ════════════════════════════════════════ */}
        {tab === 'ordonnances' && (
          <div style={S.sectionCard} className="tab-content">
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>Ordonnances médicales</span>
            </div>
            {d.ordonnances.length === 0
              ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucune ordonnance émise</p>
              : d.ordonnances.map(o => (
                <div key={o.id} style={{ ...S.listItem, flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 600, color: '#111827', fontSize: 14 }}>Ordonnance du {o.date}</span>
                  </div>
                  <div className="table-wrap" style={{ border: 'none', margin: 0 }}>
                    <table style={{ fontSize: 13 }}>
                      <thead>
                        <tr><th>Médicament</th><th>Dosage</th><th>Durée</th><th>Instructions</th></tr>
                      </thead>
                      <tbody>
                        {o.medicaments.map((m, i) => (
                          <tr key={i}>
                            <td><strong>{m.medicament}</strong></td>
                            <td>{m.dosage || '—'}</td>
                            <td>{m.duree || '—'}</td>
                            <td>{m.instructions || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {o.notes && <div style={{ fontSize: 12, color: '#6b7a90', fontStyle: 'italic' }}>Note : {o.notes}</div>}
                </div>
              ))
            }
          </div>
        )}

        {/* ════════════════════════════════════════
            TAB — Historique
        ════════════════════════════════════════ */}
        {tab === 'historique' && (
          <div style={S.sectionCard} className="tab-content">
            <div style={S.sectionHeader}>
              <span style={S.sectionTitle}>Historique médical</span>
              <button className="btn-secondary btn-sm no-print" onClick={() => setOpenHist(true)}>+ Événement</button>
            </div>
            {d.historique.length === 0
              ? <p style={{ color: '#6b7a90', fontSize: 14 }}>Aucun événement enregistré</p>
              : d.historique.map(h => (
                <div key={h.id} style={S.listItem}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <strong style={{ fontSize: 14 }}>{h.titre}</strong>
                      <span style={S.pill('#7c3aed')}>{h.type}</span>
                    </div>
                    <div style={{ fontSize: 12, color: '#6b7a90', marginBottom: 4 }}>{h.date}</div>
                    {h.description && <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.6 }}>{h.description}</div>}
                  </div>
                </div>
              ))
            }
          </div>
        )}

        {/* ════════════════════════════════════════
            PRINT-ONLY — full dossier (all sections)
            Hidden on screen, visible only when printing
        ════════════════════════════════════════ */}
        <div className="print-only" style={{ display: 'none' }}>

          {/* ── En-tête établissement ── */}
          <div style={{ borderBottom: '3px solid #111827', paddingBottom: 14, marginBottom: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 800, color: '#111827', letterSpacing: '0.04em' }}>
                  SIH INTELLIGENT
                </div>
                <div style={{ fontSize: 10.5, color: '#6b7a90', marginTop: 1 }}>
                  Système d'Information Hospitalier Intelligent
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, fontSize: 14, color: '#111827', letterSpacing: '0.03em' }}>
                  DOSSIER MÉDICAL PATIENT
                </div>
                <div style={{ width: '100%', height: 2, background: '#2563EB', marginTop: 3, marginBottom: 4 }} />
                {p.medbrain_id && <div style={{ fontSize: 10.5, color: '#6b7a90' }}>N° dossier : <strong>{p.medbrain_id}</strong></div>}
                <div style={{ fontSize: 10.5, color: '#6b7a90' }}>
                  Imprimé le {today()} à {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          </div>

          {/* ── Section 1 : Informations du document ── */}
          <div className="print-section-title">Informations du document</div>
          <div className="print-grid" style={{ fontSize: 12 }}>
            <div><span className="print-label">Date d'impression :</span> {today()}</div>
            <div><span className="print-label">Heure :</span> {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</div>
            <div><span className="print-label">Type de document :</span> Dossier médical complet</div>
            <div><span className="print-label">Confidentialité :</span> Usage médical exclusif</div>
          </div>

          {/* ── Section 2 : Identité du patient ── */}
          <div className="print-section-title">Identité du patient</div>
          <div className="print-grid" style={{ fontSize: 12 }}>
            <div><span className="print-label">Nom complet :</span> {p.prenom} {p.nom}</div>
            <div><span className="print-label">Date de naissance :</span> {p.date_naissance || '—'}{patientAge ? ` (${patientAge} ans)` : ''}</div>
            <div><span className="print-label">Sexe :</span> {p.sexe === 'M' ? 'Masculin' : p.sexe === 'F' ? 'Féminin' : p.sexe || '—'}</div>
            <div><span className="print-label">Groupe sanguin :</span> {p.groupe_sanguin || '—'}</div>
            <div><span className="print-label">Téléphone :</span> {p.telephone || '—'}</div>
            <div><span className="print-label">Email :</span> {p.email || '—'}</div>
            <div><span className="print-label">Ville :</span> {p.ville || '—'}</div>
          </div>

          {/* ── Section 3 : Antécédents & Alertes ── */}
          <div className="print-section-title">Antécédents et alertes médicales</div>
          <div style={{ fontSize: 12 }}>
            <div className="print-row">
              <span className="print-label">Antécédents médicaux : </span>
              {p.antecedents || 'Aucun antécédent renseigné'}
            </div>
            <div className="print-row">
              <span className="print-label">Allergies déclarées : </span>
              <span style={{ color: p.allergies ? '#991b1b' : '#555' }}>
                {p.allergies || 'Aucune allergie renseignée'}
              </span>
            </div>
            {p.allergies_structured?.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <div className="print-label" style={{ marginBottom: 4 }}>Allergies structurées :</div>
                {p.allergies_structured.map(a => (
                  <div key={a.id} className="print-row" style={{ paddingLeft: 14, display: 'flex', gap: 10, alignItems: 'baseline' }}>
                    <strong style={{ color: '#991b1b' }}>{a.name}</strong>
                    <span className={a.criticality === 'high' ? 'print-badge-inactive' : 'print-badge-neutral'}>
                      {a.criticality === 'high' ? 'Criticité élevée' : a.criticality === 'low' ? 'Criticité faible' : 'Non évaluée'}
                    </span>
                    {a.reactions?.length > 0 && <span style={{ color: '#555' }}>Réactions : {a.reactions.map(r => r.reaction ?? r).join(', ')}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ── Section 4 : Conditions et traitements en cours ── */}
          <div className="print-section-title">Conditions et traitements en cours</div>
          <div style={{ fontSize: 12 }}>
            {(!p.conditions || p.conditions.length === 0) && (!p.medications || p.medications.length === 0) && (
              <div style={{ color: '#888', fontStyle: 'italic' }}>Aucune donnée enregistrée</div>
            )}
            {p.conditions?.length > 0 && (
              <>
                <div style={{ fontWeight: 700, color: '#374151', marginBottom: 6 }}>Conditions</div>
                {p.conditions.map(c => (
                  <div key={c.id} className="print-row" style={{ paddingLeft: 14, display: 'flex', gap: 14, alignItems: 'baseline' }}>
                    <strong>{c.name}</strong>
                    <span className={c.clinical_status === 'active' ? 'print-badge-active' : c.clinical_status === 'inactive' ? 'print-badge-inactive' : 'print-badge-neutral'}>
                      {c.clinical_status === 'active' ? 'Actif' : c.clinical_status === 'inactive' ? 'Inactif' : 'Résolu'}
                    </span>
                    {c.onset_date && <span style={{ color: '#6b7a90' }}>Depuis le {c.onset_date}</span>}
                  </div>
                ))}
              </>
            )}
            {p.medications?.length > 0 && (
              <>
                <div style={{ fontWeight: 700, color: '#374151', marginTop: 12, marginBottom: 6 }}>Médicaments</div>
                {p.medications.map(m => (
                  <div key={m.id} className="print-row" style={{ paddingLeft: 14, display: 'flex', gap: 14, alignItems: 'baseline' }}>
                    <strong>{m.name}</strong>
                    {m.dosage_text && <span style={{ color: '#555' }}>{m.dosage_text}</span>}
                    <span className={m.status === 'active' ? 'print-badge-active' : 'print-badge-inactive'}>
                      {m.status === 'active' ? 'En cours' : 'Arrêté'}
                    </span>
                  </div>
                ))}
              </>
            )}
          </div>

          {/* ── Section 5 : Observations & Analyses biologiques ── */}
          {p.observations?.length > 0 && (
            <>
              <div className="print-section-title">Observations et analyses biologiques</div>
              <table className="print-table">
                <thead>
                  <tr>
                    <th>Paramètre</th>
                    <th>Valeur</th>
                    <th>Unité</th>
                    <th>Date de prélèvement</th>
                    <th>Type</th>
                  </tr>
                </thead>
                <tbody>
                  {p.observations.map(o => (
                    <tr key={o.id}>
                      <td><strong>{o.name}</strong></td>
                      <td style={{ fontWeight: 600, color: '#111827' }}>{o.value || '—'}</td>
                      <td>{o.unit || '—'}</td>
                      <td>{o.effective_date || '—'}</td>
                      <td>
                        <span className="print-badge-neutral">
                          {o.category === 'laboratory' ? 'Laboratoire' : 'Constantes vitales'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}

          {/* ── Section 6 : Consultations médicales ── */}
          {d.consultations?.length > 0 && (
            <>
              <div className="print-section-title">Consultations médicales</div>
              {d.consultations.map((c, idx) => (
                <div key={c.id} className="print-consult-block" style={{ fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: '#111827', marginBottom: 6 }}>
                    Consultation n°{idx + 1}
                    <span style={{ fontWeight: 400, color: '#6b7a90', marginLeft: 10 }}>{c.date}</span>
                    {c.motif && <span style={{ marginLeft: 10, fontWeight: 600, color: '#111827' }}>— {c.motif}</span>}
                  </div>
                  {c.diagnostic   && <div style={{ marginBottom: 3 }}><span className="print-label">Diagnostic : </span>{c.diagnostic}</div>}
                  {c.traitement   && <div style={{ marginBottom: 3 }}><span className="print-label">Traitement : </span>{c.traitement}</div>}
                  {c.compte_rendu && <div style={{ marginBottom: 3 }}><span className="print-label">Compte-rendu : </span>{c.compte_rendu}</div>}
                  {c.notes        && <div style={{ color: '#6b7a90', fontStyle: 'italic' }}><span className="print-label">Notes : </span>{c.notes}</div>}
                </div>
              ))}
            </>
          )}

          {/* ── Section 7 : Ordonnances ── */}
          {d.ordonnances?.length > 0 && (
            <>
              <div className="print-section-title">Ordonnances médicales</div>
              {d.ordonnances.map((o, idx) => (
                <div key={o.id} style={{ fontSize: 12, marginBottom: 14 }}>
                  <div style={{ fontWeight: 700, color: '#111827', marginBottom: 6 }}>
                    Ordonnance n°{idx + 1}
                    <span style={{ fontWeight: 400, color: '#6b7a90', marginLeft: 10 }}>{o.date}</span>
                  </div>
                  <table className="print-table">
                    <thead>
                      <tr><th>Médicament</th><th>Dosage</th><th>Durée</th><th>Instructions</th></tr>
                    </thead>
                    <tbody>
                      {o.medicaments.map((m, i) => (
                        <tr key={i}>
                          <td><strong>{m.medicament}</strong></td>
                          <td>{m.dosage || '—'}</td>
                          <td>{m.duree || '—'}</td>
                          <td>{m.instructions || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {o.notes && <div style={{ marginTop: 5, fontStyle: 'italic', color: '#6b7a90' }}>Note : {o.notes}</div>}
                </div>
              ))}
            </>
          )}

          {/* ── Section 8 : Historique médical ── */}
          {d.historique?.length > 0 && (
            <>
              <div className="print-section-title">Historique médical</div>
              {d.historique.map(h => (
                <div key={h.id} className="print-row" style={{ fontSize: 12 }}>
                  <span className="print-label" style={{ color: '#111827' }}>{h.date}</span>
                  {' — '}<strong>{h.titre}</strong>
                  {' '}<span className="print-badge-neutral" style={{ marginLeft: 4 }}>{h.type}</span>
                  {h.description && <div style={{ paddingLeft: 16, color: '#555', marginTop: 3 }}>{h.description}</div>}
                </div>
              ))}
            </>
          )}

          {/* ── Pied de page ── */}
          <div style={{
            marginTop: 48, paddingTop: 14,
            borderTop: '2px solid #2563EB',
            fontSize: 11, color: '#555',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          }}>
            <span style={{ fontWeight: 600, color: '#111827' }}>
              SIH Intelligent
            </span>
            <span>
              Dossier de <strong>{p.prenom} {p.nom}</strong> — {today()}
            </span>
            <span style={{ color: '#991b1b', fontWeight: 600 }}>
              Document confidentiel — usage médical exclusif
            </span>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════
          MODALS
      ════════════════════════════════════════ */}
      {openConsult && (
        <div className="modal-overlay" onClick={() => setOpenConsult(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>{editConsultId ? 'Modifier la consultation' : 'Nouvelle consultation'}</h2>
            <form onSubmit={saveConsult}>
              {!editConsultId && patientRdvs.length > 0 && (
                <div className="form-group">
                  <label>Associer à un rendez-vous <span style={{ color: '#94a3b8', fontWeight: 400, fontSize: 11 }}>(optionnel — ferme automatiquement le RDV)</span></label>
                  <select value={consult.rdv_id} onChange={e => setConsult({ ...consult, rdv_id: e.target.value })}>
                    <option value="">— Aucun RDV associé —</option>
                    {patientRdvs.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.date_rdv} {r.heure_rdv}{r.motif ? ` — ${r.motif}` : ''} [{r.statut}]
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="form-group"><label>Motif</label><input value={consult.motif} onChange={e => setConsult({ ...consult, motif: e.target.value })} placeholder="Raison de la consultation..." /></div>
              <div className="form-group"><label>Diagnostic</label><textarea value={consult.diagnostic} onChange={e => setConsult({ ...consult, diagnostic: e.target.value })} rows={3} placeholder="Diagnostic établi..." /></div>
              <div className="form-group"><label>Traitement</label><textarea value={consult.traitement} onChange={e => setConsult({ ...consult, traitement: e.target.value })} rows={2} placeholder="Traitement prescrit..." /></div>
              <div className="form-group"><label>Compte-rendu</label><textarea value={consult.compte_rendu} onChange={e => setConsult({ ...consult, compte_rendu: e.target.value })} rows={3} placeholder="Compte-rendu détaillé..." /></div>
              <div className="form-group"><label>Notes</label><textarea value={consult.notes} onChange={e => setConsult({ ...consult, notes: e.target.value })} rows={2} placeholder="Notes additionnelles..." /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenConsult(false)}>Annuler</button>
                <button className="btn-primary">{editConsultId ? 'Mettre à jour' : 'Enregistrer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openHist && (
        <div className="modal-overlay" onClick={() => setOpenHist(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Ajouter un événement</h2>
            <form onSubmit={saveHist}>
              <div className="form-group"><label>Type</label>
                <select value={hist.type_evenement} onChange={e => setHist({ ...hist, type_evenement: e.target.value })}>
                  {['consultation', 'hospitalisation', 'examen', 'chirurgie', 'vaccin'].map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group"><label>Titre *</label><input value={hist.titre} onChange={e => setHist({ ...hist, titre: e.target.value })} required /></div>
              <div className="form-group"><label>Description</label><textarea value={hist.description} onChange={e => setHist({ ...hist, description: e.target.value })} rows={3} /></div>
              <div className="form-group"><label>Date *</label><input type="date" value={hist.date_evenement} onChange={e => setHist({ ...hist, date_evenement: e.target.value })} required /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenHist(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openOrd && (
        <div className="modal-overlay" onClick={() => setOpenOrd(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 760 }}>
            <h2>Nouvelle ordonnance</h2>
            <form onSubmit={saveOrd}>
              {ord.medicaments.map((m, i) => (
                <div key={i} style={{ border: '1px solid #e3e8ef', padding: 12, borderRadius: 8, marginBottom: 10 }}>
                  <div className="form-row">
                    <div className="form-group"><label>Médicament *</label><input value={m.medicament} onChange={e => { const n = [...ord.medicaments]; n[i].medicament = e.target.value; setOrd({ ...ord, medicaments: n }) }} required /></div>
                    <div className="form-group"><label>Dosage</label><input value={m.dosage} onChange={e => { const n = [...ord.medicaments]; n[i].dosage = e.target.value; setOrd({ ...ord, medicaments: n }) }} /></div>
                  </div>
                  <div className="form-row">
                    <div className="form-group"><label>Durée</label><input value={m.duree} onChange={e => { const n = [...ord.medicaments]; n[i].duree = e.target.value; setOrd({ ...ord, medicaments: n }) }} /></div>
                    <div className="form-group"><label>Instructions</label><input value={m.instructions} onChange={e => { const n = [...ord.medicaments]; n[i].instructions = e.target.value; setOrd({ ...ord, medicaments: n }) }} /></div>
                  </div>
                </div>
              ))}
              <button type="button" className="btn-secondary btn-sm" onClick={addMedLine}>+ Médicament</button>
              <div className="form-group" style={{ marginTop: 12 }}><label>Notes</label><textarea value={ord.notes} onChange={e => setOrd({ ...ord, notes: e.target.value })} rows={2} /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenOrd(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {openCond && (
        <div className="modal-overlay" onClick={() => setOpenCond(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouvelle condition</h2>
            <form onSubmit={saveCond}>
              <div className="form-group"><label>Nom de la condition *</label><input value={cond.name} onChange={e => setCond({ ...cond, name: e.target.value })} required placeholder="ex: Hypertension, Diabète type 2..." /></div>
              <div className="form-group"><label>Statut clinique</label>
                <select value={cond.clinical_status} onChange={e => setCond({ ...cond, clinical_status: e.target.value })}>
                  <option value="active">Actif</option>
                  <option value="inactive">Inactif</option>
                  <option value="resolved">Résolu</option>
                </select>
              </div>
              <div className="form-group"><label>Date de début</label><input type="date" value={cond.onset_date} onChange={e => setCond({ ...cond, onset_date: e.target.value })} /></div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenCond(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openMed && (
        <div className="modal-overlay" onClick={() => setOpenMed(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouveau médicament actif</h2>
            <form onSubmit={saveMed}>
              <div className="form-group"><label>Nom du médicament *</label><input value={med.name} onChange={e => setMed({ ...med, name: e.target.value })} required placeholder="ex: Metformine 1000mg..." /></div>
              <div className="form-group"><label>Posologie</label><input value={med.dosage_text} onChange={e => setMed({ ...med, dosage_text: e.target.value })} placeholder="ex: 500mg deux fois par jour" /></div>
              <div className="form-group"><label>Code RxCUI (optionnel)</label><input value={med.code} onChange={e => setMed({ ...med, code: e.target.value })} placeholder="ex: 310965" /></div>
              <div className="form-group"><label>Statut</label>
                <select value={med.status} onChange={e => setMed({ ...med, status: e.target.value })}>
                  <option value="active">Actif</option>
                  <option value="stopped">Arrêté</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenMed(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openAllergy && (
        <div className="modal-overlay" onClick={() => setOpenAllergy(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouvelle allergie</h2>
            <form onSubmit={saveAllergy}>
              <div className="form-group"><label>Allergène *</label><input value={allergy.name} onChange={e => setAllergy({ ...allergy, name: e.target.value })} required placeholder="ex: Pénicilline, Sulfonamides..." /></div>
              <div className="form-group"><label>Criticité</label>
                <select value={allergy.criticality} onChange={e => setAllergy({ ...allergy, criticality: e.target.value })}>
                  <option value="high">Élevée</option>
                  <option value="low">Faible</option>
                  <option value="unable-to-assess">Non évaluée</option>
                </select>
              </div>
              <div className="form-group"><label>Réactions (séparées par des virgules)</label>
                <input value={allergy.reactions} onChange={e => setAllergy({ ...allergy, reactions: e.target.value })} placeholder="ex: anaphylaxie, urticaire, angioedème" />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenAllergy(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {openObs && (
        <div className="modal-overlay" onClick={() => setOpenObs(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h2>Nouvelle observation</h2>
            <form onSubmit={saveObs}>
              <div className="form-group"><label>Paramètre *</label><input value={obs.name} onChange={e => setObs({ ...obs, name: e.target.value })} required placeholder="ex: INR, eGFR, Potassium, Créatinine..." /></div>
              <div className="form-row">
                <div className="form-group"><label>Valeur</label><input value={obs.value} onChange={e => setObs({ ...obs, value: e.target.value })} placeholder="ex: 2.4" /></div>
                <div className="form-group"><label>Unité</label><input value={obs.unit} onChange={e => setObs({ ...obs, unit: e.target.value })} placeholder="ex: mg/dL" /></div>
              </div>
              <div className="form-row">
                <div className="form-group"><label>Date de prélèvement</label><input type="date" value={obs.effective_date} onChange={e => setObs({ ...obs, effective_date: e.target.value })} /></div>
                <div className="form-group"><label>Type</label>
                  <select value={obs.category} onChange={e => setObs({ ...obs, category: e.target.value })}>
                    <option value="laboratory">Laboratoire</option>
                    <option value="vital-signs">Constantes vitales</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setOpenObs(false)}>Annuler</button>
                <button className="btn-primary">Enregistrer</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  )
}
