import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminPatients() {
  const [list, setList] = useState([])
  const [q, setQ] = useState('')
  const load = () => api.get('/api/admin/patients' + (q?`?q=${q}`:'')).then(r => setList(r.data))
  useEffect(() => { load() }, [])
  return (
    <Layout title="Patients">
      <div className="toolbar">
        <input placeholder="Rechercher..." value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&load()} />
        <button className="btn-primary btn-sm" onClick={load}>Rechercher</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Nom</th><th>Email</th><th>Téléphone</th><th>Date naissance</th><th>Sexe</th><th>Groupe</th></tr></thead>
          <tbody>
            {list.map(p => (
              <tr key={p.id}>
                <td>{p.id}</td><td>{p.nom} {p.prenom}</td><td>{p.email}</td>
                <td>{p.telephone||'—'}</td><td>{p.date_naissance||'—'}</td>
                <td>{p.sexe||'—'}</td><td>{p.groupe_sanguin||'—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
