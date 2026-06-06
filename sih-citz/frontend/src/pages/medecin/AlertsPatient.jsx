import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

const SEV_CARD = {
  CRITICAL: { background: '#fdecec', border: '1px solid #f5c6c6', color: '#6b1a1a' },
  WARNING:  { background: '#fff4e0', border: '1px solid #ffd591', color: '#6b3a00' },
}
const SEV_BADGE = { CRITICAL: 'badge-danger', WARNING: 'badge-warning' }

function AlertCard({ alert }) {
  const style = SEV_CARD[alert.severity] || { background: '#f5f7fa', border: '1px solid #e3e8ef', color: '#1a2940' }
  return (
    <div style={{ ...style, borderRadius: 8, padding: '12px 16px', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <span className={`badge ${SEV_BADGE[alert.severity] || 'badge-muted'}`}>{alert.severity}</span>
        <span style={{ fontSize: 12, fontWeight: 600, opacity: 0.75 }}>{alert.type || alert.parameter}</span>
      </div>
      <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 14 }}>{alert.message}</div>
      {alert.dangerous_drugs?.length > 0 && (
        <div style={{ fontSize: 12, marginTop: 4 }}>
          <strong>Médicaments dangereux :</strong> {alert.dangerous_drugs.join(', ')}
        </div>
      )}
      {alert.worsened_conditions?.length > 0 && (
        <div style={{ fontSize: 12, marginTop: 2 }}>
          <strong>Conditions aggravées :</strong> {alert.worsened_conditions.join(', ')}
        </div>
      )}
      {alert.sources?.length > 0 && (
        <div style={{ fontSize: 11, marginTop: 6, opacity: 0.65 }}>
          Sources : {alert.sources.join(' · ')}
        </div>
      )}
    </div>
  )
}

const VERDICT_STYLE = {
  APPROPRIATE:        { label: 'Approprié',        bg: '#edfbf0', border: '#7cd4a0', color: '#1a5c2e' },
  'USE WITH CAUTION': { label: 'Prudence requise', bg: '#fff8e0', border: '#ffd166', color: '#6b3a00' },
  CONTRAINDICATED:    { label: 'Contre-indiqué',   bg: '#fdecec', border: '#f5c6c6', color: '#6b1a1a' },
}

function parseVerdict(text) {
  if (!text) return null
  const upper = text.toUpperCase()
  if (upper.includes('CONTRAINDICATED') || upper.includes('CONTRE-INDIQU')) return 'CONTRAINDICATED'
  if (upper.includes('USE WITH CAUTION') || upper.includes('PRUDENCE') || upper.includes('CAUTION')) return 'USE WITH CAUTION'
  if (upper.includes('APPROPRIATE') || upper.includes('APPROPRIÉ') || upper.includes('SAFE')) return 'APPROPRIATE'
  return null
}

function firstSentence(text) {
  if (!text) return ''
  const m = text.match(/[^.!?\n]+[.!?]/)
  return m ? m[0].trim() : text.slice(0, 120).trim()
}

function RxAnalysisCard({ item }) {
  const [open, setOpen] = useState(false)
  const verdict = parseVerdict(item.analysis)
  const vs = verdict ? VERDICT_STYLE[verdict] : null
  const preview = firstSentence(item.analysis)

  return (
    <div style={{
      background: vs ? vs.bg : '#f5f7fa',
      border: `1px solid ${vs ? vs.border : '#e3e8ef'}`,
      color: vs ? vs.color : '#1a2940',
      borderRadius: 8, marginBottom: 10, overflow: 'hidden',
    }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', cursor: 'pointer', userSelect: 'none' }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>{item.med}</span>
          {!open && (
            <span style={{ marginLeft: 10, fontSize: 12, opacity: 0.75 }}>{preview}</span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
          {vs && (
            <span style={{
              background: vs.border, color: vs.color,
              border: `1px solid ${vs.border}`, borderRadius: 4,
              padding: '2px 8px', fontSize: 11, fontWeight: 600,
            }}>
              {vs.label}
            </span>
          )}
          <span className="badge badge-muted" style={{ fontSize: 10 }}>{item.source}</span>
          <span style={{ fontSize: 12, opacity: 0.6, marginLeft: 4 }}>{open ? '▲' : '▼'}</span>
        </div>
      </div>
      {open && (
        <div style={{
          padding: '0 16px 14px',
          borderTop: `1px solid ${vs ? vs.border : '#e3e8ef'}`,
          fontSize: 13, lineHeight: 1.7, whiteSpace: 'pre-wrap', marginTop: 2,
        }}>
          <div style={{ height: 10 }} />
          {item.analysis}
        </div>
      )}
    </div>
  )
}

function SummaryCard({ summary }) {
  const [open, setOpen] = useState(false)
  const preview = firstSentence(summary)
  return (
    <div className="card" style={{ background: '#f8f9fc', border: '1px solid #e3e8ef', padding: 0, overflow: 'hidden' }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 18px', cursor: 'pointer', userSelect: 'none' }}
      >
        <div style={{ flex: 1, minWidth: 0, color: '#1a2940' }}>
          <span style={{ fontWeight: 700, fontSize: 14 }}>Synthèse globale de la prescription</span>
          {!open && (
            <span style={{ marginLeft: 10, fontSize: 12, opacity: 0.7 }}>{preview}</span>
          )}
        </div>
        <span style={{ fontSize: 12, color: '#6b7a90', opacity: 0.8 }}>{open ? '▲' : '▼'}</span>
      </div>
      {open && (
        <div style={{
          padding: '0 18px 16px',
          borderTop: '1px solid #e3e8ef',
          fontSize: 13, lineHeight: 1.7, color: '#1a2940', whiteSpace: 'pre-wrap',
        }}>
          <div style={{ height: 10 }} />
          {summary}
        </div>
      )}
    </div>
  )
}

export default function AlertsPatient() {
  const [patients, setPatients]       = useState([])
  const [selectedId, setSelectedId]   = useState('')
  const [alertResult, setAlertResult] = useState(null)
  const [alertLoading, setAlertLoading] = useState(false)
  const [alertError, setAlertError]   = useState(null)
  const [rxResult, setRxResult]       = useState(null)
  const [rxLoading, setRxLoading]     = useState(false)
  const [rxError, setRxError]         = useState(null)
  const [lang, setLang]               = useState('en')
  const [translating, setTranslating] = useState(false)
  const [translated, setTranslated]   = useState(null)
  const [rxLang, setRxLang]           = useState('en')
  const [rxTranslating, setRxTranslating] = useState(false)
  const [rxTranslated, setRxTranslated]   = useState(null)

  useEffect(() => {
    api.get('/api/medecin/patients').then(r => setPatients(r.data))
  }, [])

  const handlePatientChange = (id) => {
    setSelectedId(id)
    setAlertResult(null); setAlertError(null)
    setRxResult(null);    setRxError(null)
    setLang('en');        setTranslated(null)
    setRxLang('en');      setRxTranslated(null)
  }

  const toggleLang = async () => {
    if (lang === 'fr') { setLang('en'); return }
    if (translated)    { setLang('fr'); return }  // use cache
    setTranslating(true)
    try {
      const allAlerts = [
        ...(alertResult?.lab_alerts   || []),
        ...(alertResult?.vital_alerts || []),
        ...(alertResult?.correlations || []),
      ]
      const messages = allAlerts.map(a => a.message).filter(Boolean)
      const r = await api.post('/api/medecin/translate-alerts', { messages })
      const translations = r.data.translations
      let idx = 0
      const translateList = (list) => list.map(a => ({
        ...a,
        message: translations[idx++] ?? a.message,
      }))
      setTranslated({
        lab_alerts:   translateList(alertResult.lab_alerts   || []),
        vital_alerts: translateList(alertResult.vital_alerts || []),
        correlations: translateList(alertResult.correlations || []),
      })
      setLang('fr')
    } catch { /* silently keep English on error */ }
    finally { setTranslating(false) }
  }

  const activeAlerts = lang === 'fr' && translated
    ? { ...alertResult, ...translated }
    : alertResult

  const toggleRxLang = async () => {
    if (rxLang === 'fr') { setRxLang('en'); return }
    if (rxTranslated)    { setRxLang('fr'); return }
    setRxTranslating(true)
    try {
      const analyses = rxResult?.analyses || []
      const messages = [
        ...analyses.map(a => a.analysis),
        rxResult?.summary || '',
      ].filter(Boolean)
      const r = await api.post('/api/medecin/translate-alerts', { messages })
      const translations = r.data.translations
      let idx = 0
      setRxTranslated({
        analyses: analyses.map(a => ({ ...a, analysis: translations[idx++] ?? a.analysis })),
        summary:  translations[idx] ?? rxResult.summary,
      })
      setRxLang('fr')
    } catch { /* keep English on error */ }
    finally { setRxTranslating(false) }
  }

  const activeRx = rxLang === 'fr' && rxTranslated
    ? { ...rxResult, ...rxTranslated }
    : rxResult

  const runAlerts = async () => {
    if (!selectedId) return
    setAlertLoading(true); setAlertError(null); setAlertResult(null)
    try {
      const r = await api.get(`/api/medecin/patients/${selectedId}/alerts`)
      setAlertResult(r.data)
    } catch (e) {
      setAlertError(e.response?.data?.detail || 'Erreur lors de la vérification des alertes')
    } finally { setAlertLoading(false) }
  }

  const runPrescription = async () => {
    if (!selectedId) return
    setRxLoading(true); setRxError(null); setRxResult(null)
    try {
      const r = await api.get(`/api/medecin/patients/${selectedId}/prescription-check`)
      setRxResult(r.data)
    } catch (e) {
      setRxError(e.response?.data?.detail || 'Erreur lors de l\'analyse de prescription')
    } finally { setRxLoading(false) }
  }

  const hasData = alertResult && alertResult.summary.total > 0
  const noObs   = alertResult && alertResult.lab_alerts.length === 0 && alertResult.vital_alerts.length === 0

  const LangToggle = () => alertResult ? (
    <button
      onClick={toggleLang}
      disabled={translating}
      style={{
        padding: '5px 14px', borderRadius: 6, fontSize: 12, fontWeight: 700,
        cursor: translating ? 'not-allowed' : 'pointer',
        border: '1px solid #d1d9e0',
        background: lang === 'fr' ? '#1e3a5f' : '#fff',
        color:      lang === 'fr' ? '#fff'    : '#374151',
        transition: 'all .15s',
      }}
    >
      {translating ? 'Traduction...' : lang === 'fr' ? 'EN' : 'FR'}
    </button>
  ) : null

  return (
    <Layout title="Alertes cliniques">

      {/* Patient selector */}
      <div className="card">
        <h2>Vérification des alertes cliniques</h2>
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 14 }}>
          <div className="form-group" style={{ flex: 1, minWidth: 220, marginBottom: 0 }}>
            <label>Patient</label>
            <select value={selectedId} onChange={e => handlePatientChange(e.target.value)}>
              <option value="">— Choisir un patient —</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.prenom} {p.nom}{p.date_naissance ? ` · ${p.date_naissance}` : ''}
                </option>
              ))}
            </select>
          </div>
          <button className="btn-primary" onClick={runAlerts} disabled={!selectedId || alertLoading}>
            {alertLoading ? 'Analyse en cours...' : 'Vérifier alertes biologiques et vitales'}
          </button>
          <button
            className="btn-secondary"
            onClick={runPrescription}
            disabled={!selectedId || rxLoading}
            style={{ background: '#1e3a5f', color: '#fff', border: 'none' }}
          >
            {rxLoading ? 'Analyse en cours...' : 'Analyse de prescription'}
          </button>
        </div>
        {rxLoading && (
          <div style={{ marginTop: 10, fontSize: 12, color: '#6b7a90' }}>
            Analyse en cours — cette opération peut prendre 30 à 60 secondes.
          </div>
        )}
      </div>

      {/* Alerts section */}
      {alertError && <div className="error-msg">{alertError}</div>}

      {alertResult && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
          <LangToggle />
        </div>
      )}

      {!alertResult && !alertLoading && (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', color: '#6b7a90' }}>
          Sélectionnez un patient et lancez la vérification des alertes.
        </div>
      )}

      {activeAlerts && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="label">Patient</div>
              <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>
                {activeAlerts.patient.prenom} {activeAlerts.patient.nom}
              </div>
            </div>
            <div className="stat-card">
              <div className="label">Total alertes</div>
              <div className="value" style={{ color: activeAlerts.summary.total > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {activeAlerts.summary.total}
              </div>
            </div>
            <div className="stat-card" style={{ borderLeft: '4px solid var(--danger)' }}>
              <div className="label">Critiques</div>
              <div className="value" style={{ color: '#a93333' }}>{activeAlerts.summary.critical}</div>
            </div>
            <div className="stat-card" style={{ borderLeft: '4px solid var(--warning)' }}>
              <div className="label">Avertissements</div>
              <div className="value" style={{ color: '#b56500' }}>{activeAlerts.summary.warning}</div>
            </div>
          </div>

          {!hasData && !noObs && (
            <div className="card" style={{ textAlign: 'center', padding: '32px 24px' }}>
              <div style={{ fontWeight: 600, color: 'var(--success)' }}>Aucune alerte détectée pour ce patient</div>
            </div>
          )}

          {noObs && activeAlerts.correlations.length === 0 && (
            <div className="card" style={{ color: '#6b7a90', textAlign: 'center', padding: '32px 24px' }}>
              Ce patient n'a pas encore d'observations enregistrées (labo ou constantes vitales).
              <br />
              <span style={{ fontSize: 13 }}>Ajoutez des observations dans l'onglet <strong>Clinique</strong> du dossier patient.</span>
            </div>
          )}

          {activeAlerts.lab_alerts.length > 0 && (
            <div className="card">
              <h2 style={{ marginBottom: 14 }}>
                Alertes Laboratoire
                <span className="badge badge-danger" style={{ marginLeft: 10, verticalAlign: 'middle' }}>
                  {activeAlerts.lab_alerts.length}
                </span>
              </h2>
              {activeAlerts.lab_alerts.map((a, i) => <AlertCard key={i} alert={a} />)}
            </div>
          )}

          {activeAlerts.vital_alerts.length > 0 && (
            <div className="card">
              <h2 style={{ marginBottom: 14 }}>
                Alertes Constantes Vitales
                <span className="badge badge-danger" style={{ marginLeft: 10, verticalAlign: 'middle' }}>
                  {activeAlerts.vital_alerts.length}
                </span>
              </h2>
              {activeAlerts.vital_alerts.map((a, i) => <AlertCard key={i} alert={a} />)}
            </div>
          )}

          {activeAlerts.correlations.length > 0 && (
            <div className="card">
              <h2 style={{ marginBottom: 6 }}>
                Corrélations cliniques
                <span className="badge badge-danger" style={{ marginLeft: 10, verticalAlign: 'middle' }}>
                  {activeAlerts.correlations.length}
                </span>
              </h2>
              <p style={{ color: '#6b7a90', fontSize: 13, marginBottom: 14 }}>
                Croisement entre les alertes et les médicaments actifs, conditions et allergies du patient.
              </p>
              {activeAlerts.correlations.map((c, i) => <AlertCard key={i} alert={c} />)}
            </div>
          )}
        </>
      )}

      {/* Prescription section */}
      {rxError && <div className="error-msg">{rxError}</div>}

      {rxLoading && (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', color: '#6b7a90' }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Analyse de la prescription en cours...</div>
          <div style={{ fontSize: 13 }}>Veuillez patienter 30 à 60 secondes.</div>
        </div>
      )}

      {rxResult && !rxLoading && (
        <>
          {rxResult.message ? (
            <div className="card" style={{ textAlign: 'center', padding: '32px 24px', color: '#6b7a90' }}>
              {rxResult.message}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
                <button
                  onClick={toggleRxLang}
                  disabled={rxTranslating}
                  style={{
                    padding: '5px 14px', borderRadius: 6, fontSize: 12, fontWeight: 700,
                    cursor: rxTranslating ? 'not-allowed' : 'pointer',
                    border: '1px solid #d1d9e0',
                    background: rxLang === 'fr' ? '#1e3a5f' : '#fff',
                    color:      rxLang === 'fr' ? '#fff'    : '#374151',
                    transition: 'all .15s',
                  }}
                >
                  {rxTranslating ? 'Traduction...' : rxLang === 'fr' ? 'EN' : 'FR'}
                </button>
              </div>

              {activeRx?.summary && <SummaryCard summary={activeRx.summary} />}
              {activeRx?.analyses?.length > 0 && (
                <div className="card">
                  <h2 style={{ marginBottom: 6 }}>
                    Analyse par médicament
                    <span className="badge" style={{
                      marginLeft: 10, verticalAlign: 'middle',
                      background: '#1e3a5f', color: '#fff', borderRadius: 4, padding: '2px 8px', fontSize: 11,
                    }}>
                      {activeRx.analyses.length} médicament{activeRx.analyses.length > 1 ? 's' : ''}
                    </span>
                  </h2>
                  <p style={{ color: '#6b7a90', fontSize: 13, marginBottom: 14 }}>
                    Analyse individualisée de chaque médicament actif au regard du profil clinique du patient.
                  </p>
                  {activeRx.analyses.map((item, i) => <RxAnalysisCard key={i} item={item} />)}
                </div>
              )}
            </>
          )}
        </>
      )}
    </Layout>
  )
}
