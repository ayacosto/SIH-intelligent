import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api, auth } from '../../lib/api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)
  const nav = useNavigate()

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setLoading(true)
    try {
      const { data } = await api.post('/api/auth/login', { email, password })
      auth.setSession(data)
      nav(`/${data.role}`)
    } catch (e) {
      setErr(e.response?.data?.detail || 'Erreur de connexion')
    } finally { setLoading(false) }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>Connexion</h1>
        <p className="sub">Accédez à votre espace SIH Intelligent</p>
        {err && <div className="error-msg">{err}</div>}
        <form onSubmit={submit}>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Mot de passe</label>
            <input type="password" value={password} onChange={e=>setPassword(e.target.value)} required />
          </div>
          <button className="btn-primary" style={{width: '100%'}} disabled={loading}>
            {loading ? 'Connexion...' : 'Se connecter'}
          </button>
        </form>
        <p style={{marginTop: 16, fontSize: 14, textAlign: 'center'}}>
          Nouveau patient ? <Link to="/register">Créer un compte</Link>
        </p>
        <p style={{marginTop: 8, fontSize: 13, textAlign: 'center'}}>
          <Link to="/">← Retour à l'accueil</Link>
        </p>
        <details style={{marginTop: 20, fontSize: 12, color: '#6b7a90'}}>
          <summary style={{cursor: 'pointer'}}>Comptes de démonstration</summary>
          <div style={{padding: 10, background: '#f5f7fa', borderRadius: 6, marginTop: 8}}>
            <div>admin@citz.ma / Citz@2025</div>
            <div>direction@citz.ma / Citz@2025</div>
            <div>dr.haddad@citz.ma / Citz@2025</div>
            <div>inf.mansouri@citz.ma / Citz@2025</div>
            <div>patient1@example.com / Citz@2025</div>
          </div>
        </details>
      </div>
    </div>
  )
}
