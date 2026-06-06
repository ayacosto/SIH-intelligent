import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <div>
      <header className="public-nav">
        <Link to="/" className="logo">SIH Intelligent</Link>
        <div className="links">
          <Link to="/medecins">Nos médecins</Link>
          <Link to="/candidature">Carrières</Link>
          <Link to="/login">Connexion</Link>
          <Link to="/register"><button className="btn-primary">S'inscrire</button></Link>
        </div>
      </header>

      <section className="hero">
        <h1>Votre santé, notre priorité</h1>
        <p>SIH Intelligent — Système d'Information Hospitalier. Une équipe pluridisciplinaire à votre service avec des plateaux techniques modernes.</p>
        <div className="cta-row">
          <Link to="/register"><button className="btn-primary">Créer un compte patient</button></Link>
          <Link to="/medecins"><button className="btn-secondary">Voir les médecins</button></Link>
        </div>
      </section>

      <section className="section">
        <h2>Nos services</h2>
        <div className="grid-3">
          <div className="feature-card"><h3>Cardiologie</h3><p>Soins intensifs cardiaques et explorations fonctionnelles.</p></div>
          <div className="feature-card"><h3>Pédiatrie</h3><p>Suivi des enfants et néonatalogie.</p></div>
          <div className="feature-card"><h3>Gynécologie</h3><p>Suivi de grossesse et chirurgie gynécologique.</p></div>
          <div className="feature-card"><h3>Chirurgie</h3><p>Bloc opératoire moderne et chirurgie viscérale.</p></div>
          <div className="feature-card"><h3>Urgences</h3><p>Service d'urgences disponible 24h/24, 7j/7.</p></div>
          <div className="feature-card"><h3>Médecine interne</h3><p>Médecine polyvalente et bilans complets.</p></div>
        </div>
      </section>

      <section className="section">
        <h2>Espace patient en ligne</h2>
        <div className="grid-3">
          <div className="feature-card"><h3>Prise de RDV</h3><p>Choisissez votre médecin et votre créneau en ligne, en présentiel ou en téléconsultation.</p></div>
          <div className="feature-card"><h3>Dossier médical</h3><p>Consultez vos antécédents, allergies, ordonnances et historique 24/7.</p></div>
          <div className="feature-card"><h3>Notifications</h3><p>Rappels automatiques de vos rendez-vous et messagerie sécurisée.</p></div>
        </div>
      </section>

      <footer style={{background: '#0f2433', color: 'white', padding: '32px', textAlign: 'center'}}>
        <p>© 2025 SIH Intelligent</p>
      </footer>
    </div>
  )
}
