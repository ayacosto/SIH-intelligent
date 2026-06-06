import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

// ── Constants ─────────────────────────────────────────────────────────────────

const BLOOD_GROUPS   = ['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−']
const COND_STATUSES  = [{ v: 'active', l: 'Active' }, { v: 'inactive', l: 'Inactive' }, { v: 'resolved', l: 'Résolue' }]
const MED_STATUSES   = [{ v: 'active', l: 'En cours' }, { v: 'stopped', l: 'Arrêté' }]
const CRITICALITIES  = [{ v: 'high', l: 'Haute' }, { v: 'low', l: 'Basse' }, { v: 'unable-to-assess', l: 'Inconnue' }]
// ── Step indicator ────────────────────────────────────────────────────────────

const STEPS = [
  { n: 1, label: 'Identité' },
  { n: 2, label: 'Données médicales & MedBrain' },
  { n: 3, label: 'Confirmation' },
]

function StepBar({ current }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 28 }}>
      {STEPS.map((s, i) => {
        const done   = current > s.n
        const active = current === s.n
        const col    = done ? '#22c55e' : active ? '#2563eb' : '#cbd5e1'
        const tcol   = done ? '#14532d' : active ? '#1d4ed8' : '#94a3b8'
        return (
          <div key={s.n} style={{ display: 'flex', alignItems: 'center', flex: i < STEPS.length - 1 ? 1 : 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', background: col,
                color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, fontSize: 13,
              }}>
                {done ? '✓' : s.n}
              </div>
              <span style={{ fontSize: 11, fontWeight: active ? 700 : 500, color: tcol, whiteSpace: 'nowrap', textAlign: 'center' }}>
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div style={{ flex: 1, height: 2, margin: '0 8px', marginBottom: 18, background: done ? '#22c55e' : '#e2e8f0' }} />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function Row({ children }) {
  return <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>{children}</div>
}
function Field({ label, required, hint, error, children }) {
  return (
    <div className="form-group" style={{ marginBottom: 0 }}>
      <label>
        {label}{required && <span style={{ color: '#ef4444' }}> *</span>}
        {hint && <span style={{ color: '#94a3b8', fontWeight: 400, fontSize: 11, marginLeft: 6 }}>{hint}</span>}
      </label>
      {children}
      {error && <div style={{ color: '#ef4444', fontSize: 12, marginTop: 3 }}>{error}</div>}
    </div>
  )
}

function SectionHeader({ icon, title, subtitle }) {
  return (
    <div style={{ marginTop: 24, marginBottom: 12, borderTop: '1px solid #e2e8f0', paddingTop: 18 }}>
      <div style={{ fontWeight: 700, fontSize: 14, color: '#1a2940', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span>{icon}</span> {title}
        <span style={{
          background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
          borderRadius: 10, padding: '1px 8px', fontSize: 10, fontWeight: 600,
        }}>
          MedBrain
        </span>
      </div>
      {subtitle && <div style={{ fontSize: 12, color: '#64748b', marginTop: 3 }}>{subtitle}</div>}
    </div>
  )
}

// ── Dynamic list component ────────────────────────────────────────────────────

function ListEditor({ items, onAdd, onRemove, onUpdate, addLabel, renderRow }) {
  return (
    <div>
      {items.map((item, i) => (
        <div key={i} style={{
          display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8,
          padding: '8px 10px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0',
        }}>
          <div style={{ flex: 1 }}>{renderRow(item, i, onUpdate)}</div>
          <button
            type="button"
            onClick={() => onRemove(i)}
            style={{
              background: 'none', border: '1px solid #fca5a5', color: '#dc2626',
              borderRadius: 6, padding: '3px 8px', cursor: 'pointer', fontSize: 13, flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={onAdd}
        style={{
          background: 'none', border: '1px dashed #94a3b8', color: '#64748b',
          borderRadius: 8, padding: '6px 14px', cursor: 'pointer', fontSize: 12, width: '100%',
        }}
      >
        + {addLabel}
      </button>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

const EMPTY_FORM = {
  nom: '', prenom: '', email: '', password: '',
  telephone: '', adresse: '', ville: '',
  date_naissance: '', sexe: '',
  groupe_sanguin: '', allergies: '', antecedents: '',
}
export default function NouveauPatient() {
const [step, setStep]         = useState(1)
  const [form, setForm]         = useState(EMPTY_FORM)
  const [errors, setErrors]     = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [created, setCreated]   = useState(null)

  // Structured MedBrain fields
  const [conditions,  setConditions]  = useState([])   // {name, clinical_status, onset_date}
  const [medications, setMedications] = useState([])   // {name, status, dosage_text}
  const [allergiesS,  setAllergiesS]  = useState([])   // {name, criticality, reactions_text}

  const emailRef = useRef(null)

  const set = (field) => (e) => {
    setForm(f => ({ ...f, [field]: e.target.value }))
    setErrors(er => ({ ...er, [field]: undefined }))
  }

  // ── Step 1 validation ────────────────────────────────────────────────────────

  const validateStep1 = () => {
    const e = {}
    if (!form.prenom.trim()) e.prenom = 'Champ obligatoire'
    if (!form.nom.trim())    e.nom    = 'Champ obligatoire'
    if (!form.email.trim())  e.email  = 'Champ obligatoire'
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Format email invalide'
    if (form.password.length < 6) e.password = 'Minimum 6 caractères'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // ── Submit patient ───────────────────────────────────────────────────────────

  const submitPatient = async () => {
    if (!validateStep1()) { setStep(1); return }
    setSubmitting(true)
    try {
      const r = await api.post('/api/medecin/patients', {
        nom:           form.nom.trim(),
        prenom:        form.prenom.trim(),
        email:         form.email.trim(),
        password:      form.password,
        telephone:     form.telephone     || null,
        adresse:       form.adresse       || null,
        ville:         form.ville         || null,
        date_naissance: form.date_naissance || null,
        sexe:          form.sexe           || null,
        groupe_sanguin: form.groupe_sanguin || null,
        allergies:     form.allergies      || null,
        antecedents:   form.antecedents    || null,
        conditions_initiales: conditions.filter(c => c.name.trim()).map(c => ({
          name: c.name.trim(), clinical_status: c.clinical_status,
          onset_date: c.onset_date || null,
        })),
        medications_initiales: medications.filter(m => m.name.trim()).map(m => ({
          name: m.name.trim(), status: m.status, dosage_text: m.dosage_text || null,
        })),
        allergies_initiales: allergiesS.filter(a => a.name.trim()).map(a => ({
          name: a.name.trim(), criticality: a.criticality,
          reactions: a.reactions_text ? a.reactions_text.split(',').map(r => r.trim()).filter(Boolean) : [],
        })),
      })
      setCreated(r.data)
      setStep(3)
    } catch (e) {
      const detail = e.response?.data?.detail || ''
      if (detail === 'email_taken') {
        // Pinpoint the error on the email field and jump back to step 1
        setErrors(er => ({ ...er, email: 'Cet email est déjà utilisé dans le système' }))
        setStep(1)
        setTimeout(() => emailRef.current?.focus(), 100)
      } else {
        setErrors(er => ({ ...er, _global: detail || 'Erreur lors de la création.' }))
      }
    } finally {
      setSubmitting(false)
    }
  }

  const resetAll = () => {
    setForm(EMPTY_FORM); setErrors({}); setCreated(null)
    setConditions([]); setMedications([]); setAllergiesS([])
    setStep(1)
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <Layout title="Nouveau patient">
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div style={{ marginBottom: 16 }}>
          <Link to="/medecin/patients" style={{ color: '#6b7a90', fontSize: 13, textDecoration: 'none' }}>
            ← Retour à la liste
          </Link>
        </div>

        <div className="card">
          <StepBar current={step} />

          {/* ══════════════════════════════════════════ STEP 1 — Identité */}
          {step === 1 && (
            <>
              <h2 style={{ marginBottom: 20 }}>Informations personnelles</h2>

              <Row>
                <Field label="Prénom" required error={errors.prenom}>
                  <input value={form.prenom} onChange={set('prenom')} placeholder="Mohamed" />
                </Field>
                <Field label="Nom" required error={errors.nom}>
                  <input value={form.nom} onChange={set('nom')} placeholder="Alaoui" />
                </Field>
              </Row>

              <Row>
                <Field
                  label="Email"
                  required
                  hint="(doit être unique dans le système)"
                  error={errors.email}
                >
                  <input
                    ref={emailRef}
                    type="email"
                    value={form.email}
                    onChange={set('email')}
                    placeholder="patient@example.com"
                    style={{ borderColor: errors.email ? '#ef4444' : undefined }}
                  />
                </Field>
                <Field label="Mot de passe temporaire" required error={errors.password}>
                  <input
                    type="password"
                    value={form.password}
                    onChange={set('password')}
                    placeholder="Min. 6 caractères"
                  />
                </Field>
              </Row>

              <Row>
                <Field label="Téléphone">
                  <input value={form.telephone} onChange={set('telephone')} placeholder="+212 6XX XXX XXX" />
                </Field>
                <Field label="Ville">
                  <input value={form.ville} onChange={set('ville')} placeholder="Casablanca" />
                </Field>
              </Row>

              <Row>
                <Field label="Date de naissance">
                  <input type="date" value={form.date_naissance} onChange={set('date_naissance')} />
                </Field>
                <Field label="Sexe">
                  <select value={form.sexe} onChange={set('sexe')}>
                    <option value="">-- Choisir --</option>
                    <option value="M">Masculin</option>
                    <option value="F">Féminin</option>
                  </select>
                </Field>
              </Row>

              <Field label="Adresse">
                <input value={form.adresse} onChange={set('adresse')} placeholder="Adresse complète (optionnel)" />
              </Field>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
                <button className="btn-primary" onClick={() => validateStep1() && setStep(2)}>
                  Suivant →
                </button>
              </div>
            </>
          )}

          {/* ══════════════════════════════════════════ STEP 2 — Médical + MedBrain */}
          {step === 2 && (
            <>
              <h2 style={{ marginBottom: 4 }}>Données médicales</h2>
              <p style={{ color: '#6b7a90', fontSize: 13, marginBottom: 18 }}>
                Renseignez les données de base <em>et</em> les données structurées MedBrain.
                Les champs marqués <span style={{
                  background: '#eff6ff', color: '#2563eb', border: '1px solid #bfdbfe',
                  borderRadius: 10, padding: '1px 6px', fontSize: 10, fontWeight: 600,
                }}>MedBrain</span> sont synchronisés immédiatement dans le fichier JSON
                et utilisés par les alertes cliniques, la priorisation et le chatbot.
              </p>

              {/* ── Données de base ── */}
              <Row>
                <Field label="Groupe sanguin">
                  <select value={form.groupe_sanguin} onChange={set('groupe_sanguin')}>
                    <option value="">-- Inconnu --</option>
                    {BLOOD_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
                  </select>
                </Field>
              </Row>

              <div className="form-group">
                <label>Allergies connues <span style={{ color: '#94a3b8', fontSize: 11 }}>(texte libre — résumé)</span></label>
                <textarea rows={2} value={form.allergies} onChange={set('allergies')}
                  placeholder="Ex : Pénicilline, arachides, latex…" style={{ resize: 'vertical' }} />
              </div>

              <div className="form-group">
                <label>Antécédents médicaux <span style={{ color: '#94a3b8', fontSize: 11 }}>(texte libre)</span></label>
                <textarea rows={3} value={form.antecedents} onChange={set('antecedents')}
                  placeholder="Ex : HTA depuis 2018, DT2, appendicite opérée 2012…" style={{ resize: 'vertical' }} />
              </div>

              {/* ── Pathologies structurées ── */}
              <SectionHeader
                icon="🩺"
                title="Pathologies / Conditions actives"
                subtitle="Chaque condition sera enregistrée dans la table patient_conditions et dans le fichier MedBrain JSON."
              />
              <ListEditor
                items={conditions}
                onAdd={() => setConditions(c => [...c, { name: '', clinical_status: 'active', onset_date: '' }])}
                onRemove={i => setConditions(c => c.filter((_, j) => j !== i))}
                onUpdate={(i, field, val) => setConditions(c => c.map((it, j) => j === i ? { ...it, [field]: val } : it))}
                addLabel="Ajouter une pathologie"
                renderRow={(item, i, upd) => (
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                    <input
                      placeholder="Nom de la condition (ex : Hypertension)"
                      value={item.name}
                      onChange={e => upd(i, 'name', e.target.value)}
                    />
                    <select value={item.clinical_status} onChange={e => upd(i, 'clinical_status', e.target.value)}>
                      {COND_STATUSES.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
                    </select>
                    <input
                      type="date"
                      title="Date de début (optionnel)"
                      value={item.onset_date}
                      onChange={e => upd(i, 'onset_date', e.target.value)}
                    />
                  </div>
                )}
              />

              {/* ── Médicaments structurés ── */}
              <SectionHeader
                icon="💊"
                title="Médicaments en cours"
                subtitle="Chaque médicament sera enregistré dans patient_medications et dans MedBrain JSON pour les vérifications d'interactions."
              />
              <ListEditor
                items={medications}
                onAdd={() => setMedications(m => [...m, { name: '', status: 'active', dosage_text: '' }])}
                onRemove={i => setMedications(m => m.filter((_, j) => j !== i))}
                onUpdate={(i, field, val) => setMedications(m => m.map((it, j) => j === i ? { ...it, [field]: val } : it))}
                addLabel="Ajouter un médicament"
                renderRow={(item, i, upd) => (
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
                    <input
                      placeholder="Nom du médicament (ex : Metformine)"
                      value={item.name}
                      onChange={e => upd(i, 'name', e.target.value)}
                    />
                    <input
                      placeholder="Dosage (ex : 500mg/j)"
                      value={item.dosage_text}
                      onChange={e => upd(i, 'dosage_text', e.target.value)}
                    />
                    <select value={item.status} onChange={e => upd(i, 'status', e.target.value)}>
                      {MED_STATUSES.map(s => <option key={s.v} value={s.v}>{s.l}</option>)}
                    </select>
                  </div>
                )}
              />

              {/* ── Allergies structurées ── */}
              <SectionHeader
                icon="⚠️"
                title="Allergies structurées"
                subtitle="Distinct du texte libre ci-dessus — ces allergies alimentent les alertes MedBrain avec criticité et réactions."
              />
              <ListEditor
                items={allergiesS}
                onAdd={() => setAllergiesS(a => [...a, { name: '', criticality: 'high', reactions_text: '' }])}
                onRemove={i => setAllergiesS(a => a.filter((_, j) => j !== i))}
                onUpdate={(i, field, val) => setAllergiesS(a => a.map((it, j) => j === i ? { ...it, [field]: val } : it))}
                addLabel="Ajouter une allergie"
                renderRow={(item, i, upd) => (
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 2fr', gap: 8 }}>
                    <input
                      placeholder="Allergène (ex : Pénicilline)"
                      value={item.name}
                      onChange={e => upd(i, 'name', e.target.value)}
                    />
                    <select value={item.criticality} onChange={e => upd(i, 'criticality', e.target.value)}>
                      {CRITICALITIES.map(c => <option key={c.v} value={c.v}>{c.l}</option>)}
                    </select>
                    <input
                      placeholder="Réactions séparées par virgule"
                      value={item.reactions_text}
                      onChange={e => upd(i, 'reactions_text', e.target.value)}
                    />
                  </div>
                )}
              />

              {errors._global && <div className="error-msg" style={{ marginTop: 14 }}>{errors._global}</div>}

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
                <button className="btn-secondary" onClick={() => setStep(1)}>← Retour</button>
                <button
                  className="btn-primary"
                  onClick={submitPatient}
                  disabled={submitting}
                  style={{ background: '#22c55e', border: 'none' }}
                >
                  {submitting ? '⏳ Enregistrement…' : '✓ Créer le patient'}
                </button>
              </div>
            </>
          )}

          {/* ══════════════════════════════════════════ STEP 3 — Confirmation */}
          {step === 3 && created && (
            <>
              <div style={{
                background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 10,
                padding: '20px 24px', marginBottom: 20, display: 'flex', gap: 16, alignItems: 'flex-start',
              }}>
                <div style={{ fontSize: 40 }}>✅</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 17, color: '#14532d', marginBottom: 6 }}>
                    Patient créé et synchronisé avec MedBrain !
                  </div>
                  <div style={{ fontSize: 13, color: '#166534', marginBottom: 10 }}>
                    <strong>{form.prenom} {form.nom}</strong> est enregistré en base de données
                    et dans le fichier JSON MedBrain. Il apparaît maintenant dans votre liste de patients,
                    dans les rendez-vous et dans les consultations.
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                    <span style={{ background:'#dcfce7', border:'1px solid #86efac', borderRadius:6, padding:'2px 8px', fontSize:12, fontWeight:600, color:'#14532d' }}>ID : {created.id}</span>
                    <span style={{ background:'#eff6ff', border:'1px solid #bfdbfe', borderRadius:6, padding:'2px 8px', fontSize:12, fontWeight:600, color:'#1d4ed8' }}>MedBrain : {created.medbrain_id}</span>
                    {created.nb_conditions > 0 && <span style={{ background:'#ecfdf5', border:'1px solid #6ee7b7', borderRadius:6, padding:'2px 8px', fontSize:12, color:'#065f46' }}>🩺 {created.nb_conditions} condition{created.nb_conditions > 1 ? 's' : ''}</span>}
                    {created.nb_medications > 0 && <span style={{ background:'#ecfdf5', border:'1px solid #6ee7b7', borderRadius:6, padding:'2px 8px', fontSize:12, color:'#065f46' }}>💊 {created.nb_medications} médicament{created.nb_medications > 1 ? 's' : ''}</span>}
                    {created.nb_allergies > 0 && <span style={{ background:'#fef2f2', border:'1px solid #fca5a5', borderRadius:6, padding:'2px 8px', fontSize:12, color:'#991b1b' }}>⚠ {created.nb_allergies} allergie{created.nb_allergies > 1 ? 's' : ''}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Link to={`/medecin/patients/${created.id}`}>
                      <button className="btn-primary">📋 Ouvrir le dossier médical</button>
                    </Link>
                    <Link to="/medecin/rdv">
                      <button className="btn-secondary" style={{ background:'#2563eb', color:'#fff', border:'none' }}>
                        📅 Planifier un rendez-vous
                      </button>
                    </Link>
                    <button className="btn-secondary" onClick={resetAll}>+ Nouveau patient</button>
                  </div>
                </div>
              </div>
              <div style={{ padding:'10px 14px', background:'#f8fafc', borderRadius:8, border:'1px solid #e2e8f0', fontSize:12, color:'#64748b' }}>
                💡 Pour planifier un rendez-vous, utilisez la section <strong>Rendez-vous</strong> dans le menu latéral — vous pourrez y sélectionner ce patient.
              </div>
            </>
          )}
        </div>
      </div>
    </Layout>
  )
}
