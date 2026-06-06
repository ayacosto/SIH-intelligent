import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

function fmtTime(s) {
  const m = Math.floor(s / 60).toString().padStart(2, '0')
  const ss = (s % 60).toString().padStart(2, '0')
  return `${m}:${ss}`
}

const SCRIBE_STYLE = `
@keyframes scribe-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50%       { transform: scale(1.12); opacity: .75; }
}
@keyframes scribe-ripple {
  0%   { transform: scale(1); opacity: .6; }
  100% { transform: scale(2.2); opacity: 0; }
}
.scribe-recording-btn {
  animation: scribe-pulse 1.4s ease-in-out infinite;
}
.scribe-ripple {
  animation: scribe-ripple 1.4s ease-out infinite;
}
`

const LANGUAGES = [
  { value: 'fr', label: 'Français' },
  { value: 'ar', label: 'العربية' },
  { value: 'en', label: 'English' },
]

export default function MedecinScribe() {
  const [step, setStep]           = useState('idle')
  const [patients, setPatients]   = useState([])
  const [patientId, setPatientId] = useState('')
  const [language, setLanguage]   = useState('fr')
  const [transcription, setTranscription] = useState('')
  const [fields, setFields]       = useState({ motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '' })
  const [timer, setTimer]         = useState(0)
  const [error, setError]         = useState('')
  const [savedId, setSavedId]     = useState(null)
  const [saving, setSaving]       = useState(false)

  const recorderRef = useRef(null)
  const chunksRef   = useRef([])
  const timerRef    = useRef(null)
  const streamRef   = useRef(null)

  useEffect(() => {
    api.get('/api/medecin/patients').then(r => setPatients(r.data))
    if (!document.getElementById('scribe-style')) {
      const s = document.createElement('style')
      s.id = 'scribe-style'
      s.textContent = SCRIBE_STYLE
      document.head.appendChild(s)
    }
  }, [])

  const startRecording = async () => {
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4']
        .find(t => MediaRecorder.isTypeSupported(t)) || ''
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {})
      chunksRef.current = []
      recorder.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data) }
      recorder.onstop = () => {
        stream.getTracks().forEach(t => t.stop())
        processAudio(recorder.mimeType)
      }
      recorder.start(200)
      recorderRef.current = recorder
      setTimer(0)
      timerRef.current = setInterval(() => setTimer(t => t + 1), 1000)
      setStep('recording')
    } catch {
      setError('Microphone inaccessible — vérifiez les permissions du navigateur.')
    }
  }

  const stopRecording = () => {
    clearInterval(timerRef.current)
    recorderRef.current?.stop()
    setStep('processing')
  }

  const processAudio = async (mimeType) => {
    const ext = (mimeType || 'audio/webm').split('/')[1].split(';')[0]
    const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' })
    const fd = new FormData()
    fd.append('audio', blob, `recording.${ext}`)
    fd.append('language', language)
    try {
      const r = await api.post('/api/medecin/scribe', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setTranscription(r.data.transcription || '')
      setFields({
        motif:        r.data.motif        || '',
        diagnostic:   r.data.diagnostic   || '',
        traitement:   r.data.traitement   || '',
        notes:        r.data.notes        || '',
        compte_rendu: r.data.compte_rendu || '',
      })
      setStep('results')
    } catch (e) {
      setError(e.response?.data?.detail || 'Erreur lors du traitement audio.')
      setStep('idle')
    }
  }

  const saveConsultation = async () => {
    if (!patientId) { setError('Sélectionnez un patient avant de sauvegarder.'); return }
    setSaving(true); setError('')
    try {
      const r = await api.post('/api/medecin/consultations', {
        patient_id:   Number(patientId),
        motif:        fields.motif        || null,
        diagnostic:   fields.diagnostic   || null,
        traitement:   fields.traitement   || null,
        notes:        fields.notes        || null,
        compte_rendu: fields.compte_rendu || null,
      })
      setSavedId(r.data.id)
      setStep('saved')
    } catch (e) {
      setError(e.response?.data?.detail || 'Erreur lors de la sauvegarde.')
    } finally { setSaving(false) }
  }

  const reset = () => {
    setStep('idle'); setTranscription(''); setTimer(0); setError(''); setSavedId(null)
    setFields({ motif: '', diagnostic: '', traitement: '', notes: '', compte_rendu: '' })
  }

  const S = {
    header: {
      borderBottom: '1px solid #e3e8ef', paddingBottom: 16, marginBottom: 24,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    },
    headerTitle: { fontSize: 20, fontWeight: 700, color: '#1a2233' },
    headerSub: { fontSize: 13, color: '#6b7a90', marginTop: 4 },
    card: { background: '#fff', border: '1px solid #e3e8ef', borderRadius: 8, padding: '20px 24px', marginBottom: 16 },
    label: { fontSize: 11, fontWeight: 700, color: '#6b7a90', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' },
    recordBtn: (recording) => ({
      width: 88, height: 88, borderRadius: '50%',
      background: recording ? '#dc2626' : '#1e3a5f',
      border: 'none', cursor: 'pointer', color: '#fff',
      fontSize: 13, fontWeight: 700, letterSpacing: '0.03em',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      boxShadow: recording ? '0 0 0 0 rgba(220,38,38,0.3)' : '0 4px 16px rgba(30,58,95,0.3)',
      transition: 'background .2s',
    }),
    langBtn: (active) => ({
      padding: '7px 18px', borderRadius: 6, fontSize: 13, fontWeight: 600, cursor: 'pointer',
      border: active ? '2px solid #1e3a5f' : '1px solid #d1d9e0',
      background: active ? '#1e3a5f' : '#fff',
      color: active ? '#fff' : '#374151',
      transition: 'all .15s',
    }),
  }

  return (
    <Layout title="Scribe médical">

      <div style={S.header}>
        <div>
          <div style={S.headerTitle}>Scribe médical</div>
          <div style={S.headerSub}>Enregistrement vocal — transcription et structuration automatique</div>
        </div>
        {step !== 'idle' && (
          <button className="btn-secondary btn-sm" onClick={reset}>Nouvelle session</button>
        )}
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 6, padding: '10px 14px', color: '#991b1b', fontSize: 13, marginBottom: 14 }}>
          {error}
        </div>
      )}

      {/* Patient */}
      {step !== 'saved' && (
        <div style={S.card}>
          <span style={S.label}>Patient</span>
          <select
            value={patientId}
            onChange={e => setPatientId(e.target.value)}
            style={{ width: '100%', padding: '8px 12px', borderRadius: 6, border: '1px solid #d1d9e0', fontSize: 14 }}
          >
            <option value="">— Sélectionner un patient —</option>
            {patients.map(p => <option key={p.id} value={p.id}>{p.nom} {p.prenom}</option>)}
          </select>
        </div>
      )}

      {/* Idle / Recording / Processing */}
      {(step === 'idle' || step === 'recording' || step === 'processing') && (
        <div style={{ ...S.card, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '40px 24px', gap: 24 }}>

          {step === 'idle' && (
            <>
              {/* Language selector */}
              <div style={{ width: '100%' }}>
                <span style={{ ...S.label, textAlign: 'center', display: 'block' }}>Langue de la session</span>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                  {LANGUAGES.map(l => (
                    <button key={l.value} style={S.langBtn(language === l.value)} onClick={() => setLanguage(l.value)}>
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ width: '100%', height: 1, background: '#e3e8ef' }} />

              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1a2233', marginBottom: 6 }}>Prêt à enregistrer</div>
                <div style={{ fontSize: 13, color: '#6b7a90' }}>Dictez vos observations, diagnostic et traitement</div>
              </div>
              <button style={S.recordBtn(false)} onClick={startRecording}>
                REC
              </button>
            </>
          )}

          {step === 'recording' && (
            <>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#dc2626', marginBottom: 4 }}>Enregistrement en cours</div>
                <div style={{ fontSize: 26, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: '#1a2233' }}>
                  {fmtTime(timer)}
                </div>
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="scribe-ripple" style={{
                  position: 'absolute', width: 88, height: 88, borderRadius: '50%',
                  background: 'rgba(220,38,38,0.2)', pointerEvents: 'none',
                }} />
                <button className="scribe-recording-btn" style={S.recordBtn(true)} onClick={stopRecording}>
                  STOP
                </button>
              </div>
            </>
          )}

          {step === 'processing' && (
            <>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1a2233', marginBottom: 6 }}>Traitement en cours</div>
                <div style={{ fontSize: 13, color: '#6b7a90' }}>Veuillez patienter...</div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                {[0, 1, 2].map(i => (
                  <div key={i} style={{
                    width: 9, height: 9, borderRadius: '50%', background: '#1e3a5f',
                    animation: `scribe-pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                  }} />
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Results */}
      {step === 'results' && (
        <>
          <div style={S.card}>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e3a5f', marginBottom: 10 }}>Transcription</div>
            <div style={{
              background: '#f8f9fc', border: '1px solid #e2e8f0', borderRadius: 6,
              padding: '12px 14px', fontSize: 13, lineHeight: 1.8, color: '#374151',
              maxHeight: 150, overflowY: 'auto', whiteSpace: 'pre-wrap',
            }}>
              {transcription}
            </div>
          </div>

          <div style={S.card}>
            <div style={{ fontWeight: 600, fontSize: 13, color: '#1e3a5f', marginBottom: 4 }}>Champs structurés</div>
            <div style={{ fontSize: 12, color: '#6b7a90', marginBottom: 18 }}>Vérifiez et corrigez si nécessaire avant sauvegarde</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
              {[
                { key: 'motif', label: 'Motif de consultation' },
                { key: 'diagnostic', label: 'Diagnostic' },
              ].map(({ key, label }) => (
                <div key={key} className="form-group" style={{ marginBottom: 0 }}>
                  <label style={S.label}>{label}</label>
                  <textarea
                    value={fields[key]}
                    onChange={e => setFields(f => ({ ...f, [key]: e.target.value }))}
                    rows={3}
                    placeholder={`${label}...`}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
              {[
                { key: 'traitement', label: 'Traitement prescrit' },
                { key: 'notes', label: 'Notes / Observations' },
              ].map(({ key, label }) => (
                <div key={key} className="form-group" style={{ marginBottom: 0 }}>
                  <label style={S.label}>{label}</label>
                  <textarea
                    value={fields[key]}
                    onChange={e => setFields(f => ({ ...f, [key]: e.target.value }))}
                    rows={3}
                    placeholder={`${label}...`}
                    style={{ resize: 'vertical' }}
                  />
                </div>
              ))}
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label style={S.label}>Compte-rendu</label>
              <textarea
                value={fields.compte_rendu}
                onChange={e => setFields(f => ({ ...f, compte_rendu: e.target.value }))}
                rows={5}
                placeholder="Résumé complet de la consultation..."
                style={{ resize: 'vertical' }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 24 }}>
            <button
              className="btn-primary"
              style={{ background: '#16a34a', border: 'none', padding: '10px 22px' }}
              onClick={saveConsultation}
              disabled={saving}
            >
              {saving ? 'Sauvegarde...' : 'Enregistrer la consultation'}
            </button>
            <button className="btn-secondary" onClick={reset}>Recommencer</button>
            {!patientId && (
              <span style={{ fontSize: 13, color: '#92400e' }}>Sélectionnez un patient pour sauvegarder</span>
            )}
          </div>
        </>
      )}

      {/* Saved */}
      {step === 'saved' && (
        <div style={{
          ...S.card,
          background: '#f0fdf4', border: '1px solid #86efac',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
          gap: 14, padding: '40px 24px', textAlign: 'center',
        }}>
          <div style={{ fontSize: 17, fontWeight: 700, color: '#14532d' }}>Consultation enregistrée</div>
          <div style={{ fontSize: 13, color: '#166534' }}>
            La consultation a été ajoutée au dossier du patient.
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            {patientId && (
              <Link to={`/medecin/patients/${patientId}`}>
                <button className="btn-primary">Ouvrir le dossier</button>
              </Link>
            )}
            <button className="btn-secondary" onClick={reset}>Nouvelle session</button>
          </div>
        </div>
      )}

    </Layout>
  )
}
