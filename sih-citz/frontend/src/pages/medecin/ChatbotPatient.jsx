import { useEffect, useRef, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

const BUBBLE_USER = {
  alignSelf: 'flex-end',
  background: '#1e3a5f',
  color: '#fff',
  borderRadius: '16px 16px 4px 16px',
  padding: '10px 14px',
  maxWidth: '72%',
  fontSize: 14,
  lineHeight: 1.6,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

const BUBBLE_AI = {
  alignSelf: 'flex-start',
  background: '#f1f5f9',
  color: '#1a2940',
  border: '1px solid #e3e8ef',
  borderRadius: '16px 16px 16px 4px',
  padding: '10px 14px',
  maxWidth: '78%',
  fontSize: 14,
  lineHeight: 1.7,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
}

const BADGE = (bg, color, border) => ({
  background: bg, color, border: `1px solid ${border}`,
  borderRadius: 4, padding: '2px 7px', fontSize: 11, fontWeight: 600,
})

const SUGGESTIONS_GENERAL = [
  'Quels médecins sont disponibles maintenant ?',
  'Liste tous les médecins de l\'hôpital',
  'Quelles hospitalisations sont en cours ?',
  'Quels sont mes rendez-vous aujourd\'hui ?',
  'Combien de patients ai-je en charge ?',
  'Cherche le patient Mohamed Alaoui',
]

const SUGGESTIONS_PATIENT = [
  'Quels sont les diagnostics différentiels ?',
  'Y a-t-il des interactions médicamenteuses à risque ?',
  'Quels examens complémentaires recommandes-tu ?',
  'Quel traitement suggères-tu ?',
  'Y a-t-il des contre-indications à signaler ?',
  'Quel est le risque cardiovasculaire ?',
]

function AiText({ text }) {
  return (
    <div>
      {text.split('\n').map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/)
        return (
          <div key={i} style={{ marginBottom: line === '' ? 6 : 0 }}>
            {parts.map((p, j) =>
              p.startsWith('**') && p.endsWith('**')
                ? <strong key={j}>{p.slice(2, -2)}</strong>
                : p
            )}
          </div>
        )
      })}
    </div>
  )
}

function TypingDots() {
  return (
    <div style={{ alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 4, padding: '8px 4px' }}>
      {[0, 1, 2].map(i => (
        <span key={i} style={{
          width: 7, height: 7, borderRadius: '50%', background: '#1e3a5f',
          animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
          display: 'inline-block',
        }} />
      ))}
    </div>
  )
}

export default function ChatbotPatient() {
  const [patients, setPatients]           = useState([])
  const [selectedId, setSelectedId]       = useState('')
  const [dossier, setDossier]             = useState(null)
  const [loadingDossier, setLoadingDossier] = useState(false)
  const [messages, setMessages]           = useState([])
  const [input, setInput]                 = useState('')
  const [sending, setSending]             = useState(false)
  const [error, setError]                 = useState(null)

  const bottomRef = useRef(null)
  const inputRef  = useRef(null)

  useEffect(() => {
    api.get('/api/medecin/patients').then(r => setPatients(r.data))
    setMessages([{
      role: 'assistant',
      content: 'Je suis ici pour vous aider. Sélectionnez un patient pour une analyse clinique ou posez directement votre question.',
    }])
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  const handleSelectPatient = async (id) => {
    setSelectedId(id)
    setError(null)
    setDossier(null)

    if (!id) {
      setMessages([{
        role: 'assistant',
        content: 'Aucun patient sélectionné. Posez vos questions sur la gestion hospitalière ou choisissez un patient.',
      }])
      return
    }

    setLoadingDossier(true)
    try {
      const r = await api.get(`/api/medecin/patients/${id}/dossier`)
      setDossier(r.data)
      const p = r.data.patient
      const activeConds = (p.conditions || []).filter(c => c.clinical_status === 'active')
      const activeMeds  = (p.medications  || []).filter(m => m.status === 'active')

      setMessages([{
        role: 'assistant',
        content: [
          `Dossier chargé : **${p.prenom} ${p.nom}**${p.date_naissance ? ` · né(e) le ${p.date_naissance}` : ''}`,
          p.groupe_sanguin ? `Groupe sanguin : ${p.groupe_sanguin}` : '',
          activeConds.length ? `Conditions actives : ${activeConds.map(c => c.name).join(', ')}` : 'Aucune condition active.',
          activeMeds.length  ? `Médicaments en cours : ${activeMeds.map(m => m.name).join(', ')}` : 'Aucun médicament actif.',
          '',
          'Que voulez-vous savoir sur ce patient ?',
        ].filter(Boolean).join('\n'),
      }])
    } catch {
      setError('Impossible de charger le dossier patient.')
    } finally {
      setLoadingDossier(false)
    }
  }

  const sendMessage = async (text) => {
    const msg = (text || input).trim()
    if (!msg || sending) return

    setInput('')
    setError(null)
    const newHistory = [...messages, { role: 'user', content: msg }]
    setMessages(newHistory)
    setSending(true)

    try {
      const r = await api.post('/api/medecin/chat', {
        message: msg,
        history: messages,
        patient_id: selectedId ? parseInt(selectedId) : null,
      })
      setMessages([...newHistory, { role: 'assistant', content: r.data.response }])
    } catch (e) {
      setError(e.response?.data?.detail || 'Erreur lors de la communication avec l\'assistant.')
      setMessages(newHistory)
    } finally {
      setSending(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  const resetChat = () => handleSelectPatient(selectedId)

  const patient     = dossier?.patient
  const activeConds = patient?.conditions?.filter(c => c.clinical_status === 'active') || []
  const activeMeds  = patient?.medications?.filter(m => m.status === 'active')         || []
  const allergies   = patient?.allergies_structured || []
  const suggestions = selectedId ? SUGGESTIONS_PATIENT : SUGGESTIONS_GENERAL

  return (
    <Layout title="Assistant clinique">

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50%       { opacity: 1;   transform: scale(1.1); }
        }
      `}</style>

      {/* Selector */}
      <div className="card">
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ flex: 1 }}>
            <h2 style={{ margin: '0 0 14px' }}>Assistant clinique</h2>
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ marginBottom: 0, minWidth: 280, flex: 1, maxWidth: 400 }}>
                <label>Patient (optionnel — pour analyse clinique ciblée)</label>
                <select value={selectedId} onChange={e => handleSelectPatient(e.target.value)}>
                  <option value="">— Sans patient (mode général) —</option>
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.prenom} {p.nom}{p.date_naissance ? ` · ${p.date_naissance}` : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{
                padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 600,
                background: selectedId ? '#dbeafe' : '#f1f5f9',
                color:      selectedId ? '#1d4ed8' : '#374151',
                border:     selectedId ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                whiteSpace: 'nowrap',
              }}>
                {selectedId ? 'Mode clinique' : 'Mode général'}
              </div>
            </div>
          </div>
        </div>

        {patient && (
          <div style={{ marginTop: 14, padding: '10px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e3e8ef' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6b7a90', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Profil rapide
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              {patient.groupe_sanguin && (
                <span style={BADGE('#fef9c3', '#713f12', '#fde68a')}>Gr. {patient.groupe_sanguin}</span>
              )}
              {activeConds.map(c => <span key={c.id} style={BADGE('#dbeafe', '#1d4ed8', '#bfdbfe')}>{c.name}</span>)}
              {activeMeds.map(m  => <span key={m.id} style={BADGE('#d1fae5', '#065f46', '#a7f3d0')}>{m.name}</span>)}
              {allergies.map(a   => <span key={a.id} style={BADGE('#fee2e2', '#991b1b', '#fca5a5')}>Allergie : {a.name}</span>)}
              {!activeConds.length && !activeMeds.length && !allergies.length && (
                <span style={{ color: '#6b7a90', fontSize: 12 }}>Aucune donnée clinique structurée</span>
              )}
            </div>
          </div>
        )}

        {loadingDossier && (
          <div style={{ marginTop: 10, color: '#6b7a90', fontSize: 13 }}>Chargement du dossier...</div>
        )}
      </div>

      {/* Chat */}
      <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: 600, overflow: 'hidden' }}>

        {/* Header */}
        <div style={{
          padding: '12px 18px', borderBottom: '1px solid #e3e8ef',
          background: '#1e3a5f', color: '#fff', borderRadius: '8px 8px 0 0',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              {selectedId && patient ? `${patient.prenom} ${patient.nom}` : 'Assistant clinique'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 10, padding: '2px 8px', fontSize: 11 }}>
              {messages.length} messages
            </span>
            <button
              onClick={resetChat}
              style={{
                background: 'rgba(255,255,255,0.15)', border: 'none', color: '#fff',
                borderRadius: 10, padding: '2px 10px', fontSize: 11, cursor: 'pointer',
              }}
            >
              Réinitialiser
            </button>
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {messages.map((m, i) => (
            <div key={i} style={m.role === 'user' ? BUBBLE_USER : BUBBLE_AI}>
              {m.role === 'assistant' ? (
                <>
                  <div style={{ fontSize: 10, fontWeight: 700, color: '#6b7a90', marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Assistant
                  </div>
                  <AiText text={m.content} />
                </>
              ) : m.content}
            </div>
          ))}
          {sending && <TypingDots />}
          <div ref={bottomRef} />
        </div>

        {/* Suggestions */}
        {messages.length <= 1 && !sending && (
          <div style={{ padding: '8px 18px 6px', borderTop: '1px solid #f1f5f9', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, color: '#9ca3af', alignSelf: 'center', marginRight: 2 }}>Suggestions :</span>
            {suggestions.map((s, i) => (
              <button
                key={i}
                onClick={() => sendMessage(s)}
                disabled={sending}
                style={{
                  background: '#f1f5f9', border: '1px solid #e3e8ef', color: '#374151',
                  borderRadius: 20, padding: '4px 12px', fontSize: 12, cursor: 'pointer', whiteSpace: 'nowrap',
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{ padding: '8px 18px', background: '#fdecec', color: '#6b1a1a', fontSize: 12, borderTop: '1px solid #f5c6c6' }}>
            {error}
          </div>
        )}

        {/* Input */}
        <div style={{
          padding: '12px 18px', borderTop: '1px solid #e3e8ef',
          display: 'flex', gap: 10, alignItems: 'flex-end',
          background: '#fafbfc', borderRadius: '0 0 8px 8px',
        }}>
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              selectedId
                ? 'Question clinique sur ce patient... (Entrée pour envoyer)'
                : 'Question sur la gestion de l\'hôpital... (Entrée pour envoyer)'
            }
            disabled={sending}
            rows={2}
            style={{
              flex: 1, resize: 'none', border: '1px solid #e3e8ef',
              borderRadius: 8, padding: '10px 14px', fontSize: 14,
              fontFamily: 'inherit', lineHeight: 1.5,
              background: sending ? '#f5f7fa' : '#fff', outline: 'none',
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || sending}
            style={{
              background: input.trim() && !sending ? '#1e3a5f' : '#e3e8ef',
              color: input.trim() && !sending ? '#fff' : '#9ca3af',
              border: 'none', borderRadius: 8,
              padding: '10px 20px', fontSize: 14, fontWeight: 600,
              cursor: input.trim() && !sending ? 'pointer' : 'not-allowed',
              whiteSpace: 'nowrap', transition: 'background 0.2s',
            }}
          >
            {sending ? '...' : 'Envoyer'}
          </button>
        </div>
      </div>

    </Layout>
  )
}
