import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

export default function MedecinPatients() {
  const [list, setList] = useState([])
  const [q, setQ] = useState('')
  const load = () => api.get('/api/medecin/patients' + (q ? `?q=${q}` : '')).then(r => setList(r.data))
  useEffect(() => { load() }, [])
  return (
    <Layout title="Mes patients">
      <div className="toolbar">
        <input placeholder="Rechercher (nom, email)..." value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&load()} />
        <button className="btn-primary btn-sm" onClick={load}>Rechercher</button>
        <Link to="/medecin/patients/nouveau">
          <button className="btn-primary btn-sm" style={{ background: '#22c55e', border: 'none' }}>
            + Nouveau patient
          </button>
        </Link>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Nom</th><th>Email</th><th>Téléphone</th><th>Date naissance</th><th>Groupe</th><th>Action</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan="6" className="empty-state">Aucun patient</td></tr>}
            {list.map(p => (
              <tr key={p.id}>
                <td>{p.nom} {p.prenom}</td>
                <td>{p.email}</td>
                <td>{p.telephone || '—'}</td>
                <td>{p.date_naissance || '—'}</td>
                <td>{p.groupe_sanguin || '—'}</td>
                <td><Link to={`/medecin/patients/${p.id}`}><button className="btn-primary btn-sm">Dossier</button></Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
