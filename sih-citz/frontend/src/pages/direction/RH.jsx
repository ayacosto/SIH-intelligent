import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function DirRH() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/direction/rh/medecins').then(r => setList(r.data)) }, [])
  return (
    <Layout title="Ressources humaines - Médecins">
      <div className="table-wrap">
        <table>
          <thead><tr><th>Médecin</th><th>Spécialité</th><th>Service</th><th>N° Ordre</th><th>Expérience</th><th>Consultations</th><th>Statut</th></tr></thead>
          <tbody>
            {list.map(m => (
              <tr key={m.id}>
                <td>Dr {m.prenom} {m.nom}</td>
                <td>{m.specialite}</td><td>{m.service||'—'}</td>
                <td>{m.numero_ordre||'—'}</td><td>{m.experience_annees||0} ans</td>
                <td>{m.nb_consultations}</td>
                <td><span className={`badge ${m.disponible?'badge-success':'badge-muted'}`}>{m.disponible?'Disponible':'Indisponible'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
