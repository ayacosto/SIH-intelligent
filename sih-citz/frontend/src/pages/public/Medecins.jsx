import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

export default function Medecins() {
  const [meds, setMeds] = useState([])
  useEffect(() => { api.get('/api/public/medecins').then(r => setMeds(r.data)) }, [])
  return (
    <div>
      <header className="public-nav">
        <Link to="/" className="logo">SIH Intelligent</Link>
        <div className="links">
          <Link to="/medecins">Nos médecins</Link>
          <Link to="/candidature">Carrières</Link>
          <Link to="/login"><button className="btn-primary">Connexion</button></Link>
        </div>
      </header>
      <section className="section">
        <h2>Nos médecins</h2>
        <div className="grid-3">
          {meds.map(m => (
            <div key={m.id} className="feature-card">
              <h3>Dr. {m.prenom} {m.nom}</h3>
              <p style={{color:'#6b7a90', marginBottom:8}}>{m.specialite}{m.sous_specialite ? ` · ${m.sous_specialite}` : ''}</p>
              {m.service && <p style={{fontSize:13, marginBottom:8}}>Service : {m.service}</p>}
              {m.biographie && <p style={{fontSize:14, marginBottom:8}}>{m.biographie}</p>}
              {m.horaires && <p style={{fontSize:13, color:'#6b7a90'}}>Horaires : {m.horaires}</p>}
              <span className={`badge ${m.disponible ? 'badge-success' : 'badge-muted'}`} style={{marginTop:10, display:'inline-block'}}>
                {m.disponible ? 'Disponible' : 'Indisponible'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
