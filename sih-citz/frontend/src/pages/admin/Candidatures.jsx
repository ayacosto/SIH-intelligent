import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminCandidatures() {
  const [list, setList] = useState([])
  const [filter, setFilter] = useState('')
  const [sel, setSel] = useState(null)
  const load = () => api.get('/api/admin/candidatures' + (filter?`?statut=${filter}`:'')).then(r => setList(r.data))
  useEffect(() => { load() }, [filter])

  const update = async (id, statut) => { await api.patch(`/api/admin/candidatures/${id}`, {statut}); load(); setSel(null) }
  const badge = s => ({nouvelle:'badge-info', en_cours:'badge-warning', acceptee:'badge-success', rejetee:'badge-danger'})[s] || ''

  return (
    <Layout title="Candidatures">
      <div className="toolbar">
        <select value={filter} onChange={e=>setFilter(e.target.value)}>
          <option value="">Toutes</option>
          {['nouvelle','en_cours','acceptee','rejetee'].map(s=><option key={s}>{s}</option>)}
        </select>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Nom</th><th>Email</th><th>Catégorie</th><th>Poste</th><th>Statut</th><th></th></tr></thead>
          <tbody>
            {list.map(c => (
              <tr key={c.id}>
                <td>{c.date_creation}</td>
                <td>{c.nom} {c.prenom}</td><td>{c.email}</td>
                <td>{c.categorie}</td><td>{c.poste_souhaite||'—'}</td>
                <td><span className={`badge ${badge(c.statut)}`}>{c.statut}</span></td>
                <td><button className="btn-secondary btn-sm" onClick={()=>setSel(c)}>Détails</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel && (
        <div className="modal-overlay" onClick={()=>setSel(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h2>{sel.prenom} {sel.nom}</h2>
            <p><strong>Email :</strong> {sel.email}</p>
            <p><strong>Téléphone :</strong> {sel.telephone || '—'}</p>
            <p><strong>Ville :</strong> {sel.ville || '—'}</p>
            <p><strong>Catégorie :</strong> {sel.categorie}</p>
            <p><strong>Poste :</strong> {sel.poste_souhaite || '—'}</p>
            <p><strong>Spécialité :</strong> {sel.specialite || '—'}</p>
            <p><strong>Niveau études :</strong> {sel.niveau_etudes || '—'}</p>
            <p><strong>Diplôme :</strong> {sel.diplome_principal || '—'}</p>
            <p><strong>Expérience :</strong> {sel.annees_experience} ans</p>
            <p><strong>Lettre :</strong></p>
            <p style={{background:'#f5f7fa', padding:10, borderRadius:6}}>{sel.lettre_motivation || '—'}</p>
            <div className="modal-actions">
              <button className="btn-secondary" onClick={()=>setSel(null)}>Fermer</button>
              <button className="btn-secondary" onClick={()=>update(sel.id,'en_cours')}>En cours</button>
              <button className="btn-danger" onClick={()=>update(sel.id,'rejetee')}>Rejeter</button>
              <button className="btn-primary" onClick={()=>update(sel.id,'acceptee')}>Accepter</button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  )
}
