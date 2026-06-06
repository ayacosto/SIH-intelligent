import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api, auth } from '../../lib/api'

export default function Register() {
  const [f, setF] = useState({nom:'', prenom:'', email:'', password:'', telephone:'', date_naissance:'', sexe:'M', ville:''})
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const nav = useNavigate()
  const upd = k => e => setF({...f, [k]: e.target.value})

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setLoading(true)
    try {
      const payload = {...f}; if (!payload.date_naissance) delete payload.date_naissance
      const { data } = await api.post('/api/auth/register', payload)
      auth.setSession(data); nav('/patient')
    } catch (e) {
      setErr(e.response?.data?.detail || 'Erreur')
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>Inscription patient</h1>
        <p className="sub">Créez votre compte pour accéder aux services en ligne</p>
        {err && <div className="error-msg">{err}</div>}
        <form onSubmit={submit}>
          <div className="form-row">
            <div className="form-group"><label>Prénom</label><input value={f.prenom} onChange={upd('prenom')} required /></div>
            <div className="form-group"><label>Nom</label><input value={f.nom} onChange={upd('nom')} required /></div>
          </div>
          <div className="form-group"><label>Email</label><input type="email" value={f.email} onChange={upd('email')} required /></div>
          <div className="form-group"><label>Mot de passe</label><input type="password" value={f.password} onChange={upd('password')} required minLength="6" /></div>
          <div className="form-row">
            <div className="form-group"><label>Téléphone</label><input value={f.telephone} onChange={upd('telephone')} /></div>
            <div className="form-group"><label>Ville</label><input value={f.ville} onChange={upd('ville')} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Date de naissance</label><input type="date" value={f.date_naissance} onChange={upd('date_naissance')} /></div>
            <div className="form-group"><label>Sexe</label>
              <select value={f.sexe} onChange={upd('sexe')}><option value="M">Masculin</option><option value="F">Féminin</option></select>
            </div>
          </div>
          <button className="btn-primary" style={{width:'100%'}} disabled={loading}>{loading?'...':'Créer mon compte'}</button>
        </form>
        <p style={{marginTop: 16, fontSize: 14, textAlign:'center'}}>
          Déjà inscrit ? <Link to="/login">Se connecter</Link>
        </p>
      </div>
    </div>
  )
}
