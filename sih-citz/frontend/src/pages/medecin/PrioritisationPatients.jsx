import { useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'

const CAT = {
  CRITIQUE: { bg: '#fef2f2', border: '#fca5a5', color: '#991b1b', bar: '#ef4444', label: 'Critique' },
  URGENTE:  { bg: '#fff7ed', border: '#fdba74', color: '#92400e', bar: '#f97316', label: 'Urgente'  },
  MODÉRÉE:  { bg: '#fefce8', border: '#fde047', color: '#713f12', bar: '#eab308', label: 'Modérée'  },
  STABLE:   { bg: '#f0fdf4', border: '#86efac', color: '#14532d', bar: '#22c55e', label: 'Stable'   },
}

const RANK_BADGE = (rank) => {
  if (rank === 1) return { background: '#fef9c3', color: '#713f12', border: '1px solid #fde68a', fontWeight: 800 }
  if (rank === 2) return { background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', fontWeight: 700 }
  if (rank === 3) return { background: '#fff7ed', color: '#92400e', border: '1px solid #fdba74', fontWeight: 700 }
  return { background: '#f8fafc', color: '#64748b', border: '1px solid #e2e8f0', fontWeight: 600 }
}

function ScoreBar({ score, max, color }) {
  const pct = Math.min((score / Math.max(max, 1)) * 100, 100)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ flex: 1, height: 8, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4, transition: 'width 0.6s ease' }} />
      </div>
      <span style={{ fontSize: 13, fontWeight: 700, color, minWidth: 30, textAlign: 'right' }}>{score}</span>
    </div>
  )
}

function Pill({ label, value, bg, color }) {
  if (!value) return null
  return (
    <span style={{
      background: bg, color, border: `1px solid ${color}22`,
      borderRadius: 10, padding: '1px 7px', fontSize: 11, fontWeight: 600,
    }}>
      {label} {value}
    </span>
  )
}

function BreakdownRow({ b }) {
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 6 }}>
      <Pill label="Lab critique"     value={b.alertes_labo_critiques}     bg="#fef2f2" color="#dc2626" />
      <Pill label="Lab warning"      value={b.alertes_labo_warnings}      bg="#fff7ed" color="#ea580c" />
      <Pill label="Vital critique"   value={b.alertes_vitales_critiques}  bg="#fdf2f8" color="#9d174d" />
      <Pill label="Vital warning"    value={b.alertes_vitales_warnings}   bg="#faf5ff" color="#7c3aed" />
      <Pill label="Corrélations"     value={b.correlations}               bg="#eff6ff" color="#1d4ed8" />
      <Pill label="Conditions"       value={b.conditions_actives}         bg="#ecfdf5" color="#065f46" />
      <Pill label="Allergies"        value={b.allergies_critiques}        bg="#fff1f2" color="#be123c" />
      <Pill label="Médicaments"      value={b.medicaments_actifs}         bg="#f0fdf4" color="#166534" />
    </div>
  )
}

function SummaryBar({ summary, total }) {
  const order = ['CRITIQUE', 'URGENTE', 'MODÉRÉE', 'STABLE']
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {order.map(cat => {
        const c = CAT[cat]
        const n = summary[cat] || 0
        return (
          <div key={cat} style={{
            background: c.bg, border: `1px solid ${c.border}`, borderRadius: 8,
            padding: '10px 20px', textAlign: 'center', minWidth: 110,
          }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: c.color }}>{n}</div>
            <div style={{ fontSize: 11, color: c.color, fontWeight: 600 }}>{c.label}</div>
            {total > 0 && (
              <div style={{ fontSize: 10, color: c.color, opacity: 0.7 }}>
                {Math.round((n / total) * 100)} %
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function PrioritisationPatients() {
  const [data, setData]         = useState(null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const [filter, setFilter]     = useState('TOUS')
  const [expanded, setExpanded] = useState(null)
  const navigate = useNavigate()

  const run = async () => {
    setLoading(true); setError(null); setData(null)
    try {
      const r = await api.get('/api/medecin/prioritization')
      setData(r.data)
    } catch (e) {
      setError(e.response?.data?.detail || 'Erreur lors de l\'analyse de priorité.')
    } finally { setLoading(false) }
  }

  const patients = data
    ? (filter === 'TOUS' ? data.patients : data.patients.filter(p => p.categorie === filter))
    : []

  const maxScore = data ? Math.max(...data.patients.map(p => p.score), 1) : 1

  return (
    <Layout title="Triage des patients">

      <div className="card">
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 4px' }}>Triage des patients</h2>
            <p style={{ color: '#6b7a90', fontSize: 13, margin: '0 0 16px' }}>
              Classement automatique par sévérité clinique basé sur les alertes biologiques,
              constantes vitales, conditions actives, allergies et médicaments en cours.
            </p>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn-primary" onClick={run} disabled={loading}>
                {loading ? 'Analyse en cours...' : 'Lancer le triage'}
              </button>
              {data && (
                <span style={{ color: '#6b7a90', fontSize: 13 }}>
                  {data.total} patient{data.total > 1 ? 's' : ''} analysé{data.total > 1 ? 's' : ''}
                  {!data.medbrain_ok && (
                    <span style={{ color: '#92400e', marginLeft: 8 }}>
                      — Score partiel (observations indisponibles)
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && <div className="error-msg">{error}</div>}

      {loading && (
        <div className="card" style={{ textAlign: 'center', padding: '52px 24px', color: '#6b7a90' }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Calcul des scores de priorité en cours...</div>
          <div style={{ fontSize: 13 }}>Veuillez patienter.</div>
        </div>
      )}

      {!data && !loading && !error && (
        <div className="card" style={{ textAlign: 'center', padding: '52px 24px', color: '#6b7a90' }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>Aucun triage lancé</div>
          <div style={{ fontSize: 13 }}>Cliquez sur "Lancer le triage" pour classer vos patients par sévérité.</div>
        </div>
      )}

      {data && !loading && (
        <>
          <div className="card">
            <h2 style={{ marginBottom: 14 }}>Résumé — {data.total} patients</h2>
            <SummaryBar summary={data.summary} total={data.total} />
          </div>

          <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
            {['TOUS', 'CRITIQUE', 'URGENTE', 'MODÉRÉE', 'STABLE'].map(f => {
              const c = f === 'TOUS' ? null : CAT[f]
              const n = f === 'TOUS' ? data.total : (data.summary[f] || 0)
              const active = filter === f
              return (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  style={{
                    padding: '6px 14px', borderRadius: 20, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                    background: active ? (c ? c.bg : '#1a2940')                    : '#f1f5f9',
                    color:      active ? (c ? c.color : '#fff')                    : '#64748b',
                    border:     active ? `1px solid ${c ? c.border : '#1a2940'}`   : '1px solid #e2e8f0',
                  }}
                >
                  {f} ({n})
                </button>
              )
            })}
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {patients.length === 0 && (
              <div style={{ padding: '32px 24px', textAlign: 'center', color: '#6b7a90' }}>
                Aucun patient dans cette catégorie.
              </div>
            )}

            {patients.map((p, i) => {
              const c      = CAT[p.categorie]
              const isOpen = expanded === p.patient_id
              const rankSty = RANK_BADGE(p.rang)

              return (
                <div key={p.patient_id} style={{
                  borderBottom: i < patients.length - 1 ? '1px solid #f1f5f9' : 'none',
                  background: isOpen ? c.bg : '#fff',
                  transition: 'background 0.15s',
                }}>
                  <div
                    onClick={() => setExpanded(isOpen ? null : p.patient_id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 20px', cursor: 'pointer', userSelect: 'none' }}
                  >
                    <div style={{
                      ...rankSty,
                      borderRadius: 8, width: 36, height: 36,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 14, flexShrink: 0,
                    }}>
                      #{p.rang}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p.prenom} {p.nom}</div>
                      <div style={{ fontSize: 12, color: '#6b7a90' }}>
                        {p.age ? `${p.age} ans` : p.date_naissance || 'Âge inconnu'}
                        {p.sexe ? ` · ${p.sexe === 'M' ? 'Homme' : 'Femme'}` : ''}
                      </div>
                    </div>

                    <div style={{
                      background: c.bg, border: `1px solid ${c.border}`, color: c.color,
                      borderRadius: 6, padding: '4px 12px', fontSize: 12, fontWeight: 700,
                      whiteSpace: 'nowrap', flexShrink: 0,
                    }}>
                      {c.label}
                    </div>

                    <div style={{ width: 160, flexShrink: 0 }}>
                      <ScoreBar score={p.score} max={maxScore} color={c.bar} />
                    </div>

                    <span style={{ fontSize: 12, color: '#94a3b8', flexShrink: 0 }}>
                      {isOpen ? '▲' : '▼'}
                    </span>
                  </div>

                  {isOpen && (
                    <div style={{ padding: '0 20px 16px 70px', borderTop: `1px solid ${c.border}` }}>
                      <div style={{ fontSize: 12, color: '#6b7a90', marginTop: 12, marginBottom: 4, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                        Détail du score ({p.score} pts)
                      </div>
                      <BreakdownRow b={p.breakdown} />
                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <Link to={`/medecin/patients/${p.patient_id}`}>
                          <button className="btn-primary btn-sm">Ouvrir le dossier</button>
                        </Link>
                        <button
                          className="btn-secondary btn-sm"
                          onClick={() => navigate('/medecin/chatbot', { state: { preselect_patient_id: p.patient_id } })}
                        >
                          Analyse clinique
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', padding: '8px 4px', color: '#94a3b8', fontSize: 11 }}>
            {Object.entries(CAT).map(([k, c]) => (
              <span key={k}>
                <strong style={{ color: c.color }}>{c.label}</strong>{' '}
                {k === 'CRITIQUE' ? 'score ≥ 50' : k === 'URGENTE' ? '25–49' : k === 'MODÉRÉE' ? '10–24' : '< 10'}
              </span>
            ))}
          </div>
        </>
      )}
    </Layout>
  )
}
