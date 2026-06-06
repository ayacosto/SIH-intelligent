import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

export default function Candidature() {
  const [f, setF] = useState({nom:'', prenom:'', email:'', telephone:'', date_naissance:'', ville:'',
    categorie:'medical', poste_souhaite:'', specialite:'', niveau_etudes:'', diplome_principal:'',
    annees_experience:0, lettre_motivation:''})
  const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  const upd = k => e => setF({...f, [k]: k==='annees_experience' ? Number(e.target.value) : e.target.value})

  const submit = async e => {
    e.preventDefault(); setErr(''); setMsg('')
    try {
      const p = {...f}; if (!p.date_naissance) delete p.date_naissance
      await api.post('/api/public/candidatures', p)
      setMsg('Votre candidature a bien été reçue. Nous vous contacterons rapidement.')
      setF({nom:'', prenom:'', email:'', telephone:'', date_naissance:'', ville:'',
        categorie:'medical', poste_souhaite:'', specialite:'', niveau_etudes:'', diplome_principal:'',
        annees_experience:0, lettre_motivation:''})
    } catch (e) { setErr(e.response?.data?.detail || 'Erreur') }
  }

  return (
    <div>
      <header className="public-nav">
        <Link to="/" className="logo">SIH Intelligent</Link>
        <div className="links">
          <Link to="/medecins">Nos médecins</Link>
          <Link to="/login"><button className="btn-primary">Connexion</button></Link>
        </div>
      </header>
      <section className="section" style={{maxWidth: 720}}>
        <h2>Rejoignez notre équipe</h2>
        <p style={{textAlign:'center', color:'#6b7a90', marginBottom:24}}>
          Déposez votre candidature pour intégrer SIH Intelligent.
        </p>
        <div className="card">
          {msg && <div className="success-msg">{msg}</div>}
          {err && <div className="error-msg">{err}</div>}
          <form onSubmit={submit}>
            <div className="form-row">
              <div className="form-group"><label>Prénom *</label><input value={f.prenom} onChange={upd('prenom')} required /></div>
              <div className="form-group"><label>Nom *</label><input value={f.nom} onChange={upd('nom')} required /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Email *</label><input type="email" value={f.email} onChange={upd('email')} required /></div>
              <div className="form-group"><label>Téléphone</label><input value={f.telephone} onChange={upd('telephone')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Date de naissance</label><input type="date" value={f.date_naissance} onChange={upd('date_naissance')} /></div>
              <div className="form-group"><label>Ville</label><input value={f.ville} onChange={upd('ville')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Catégorie *</label>
                <select value={f.categorie} onChange={upd('categorie')}>
                  <option value="medical">Médical</option>
                  <option value="paramedical">Paramédical</option>
                  <option value="administratif">Administratif</option>
                  <option value="technique">Technique</option>
                  <option value="spontane">Candidature spontanée</option>
                </select>
              </div>
              <div className="form-group"><label>Poste souhaité</label><input value={f.poste_souhaite} onChange={upd('poste_souhaite')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Spécialité</label><input value={f.specialite} onChange={upd('specialite')} /></div>
              <div className="form-group"><label>Années d'expérience</label><input type="number" min="0" value={f.annees_experience} onChange={upd('annees_experience')} /></div>
            </div>
            <div className="form-row">
              <div className="form-group"><label>Niveau d'études</label><input value={f.niveau_etudes} onChange={upd('niveau_etudes')} placeholder="Bac+5, Doctorat..." /></div>
              <div className="form-group"><label>Diplôme principal</label><input value={f.diplome_principal} onChange={upd('diplome_principal')} /></div>
            </div>
            <div className="form-group"><label>Lettre de motivation</label>
              <textarea rows="6" value={f.lettre_motivation} onChange={upd('lettre_motivation')} />
            </div>
            <button className="btn-primary" style={{width:'100%'}}>Envoyer ma candidature</button>
          </form>
        </div>
      </section>
    </div>
  )
}
