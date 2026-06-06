import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function AdminAudit() {
  const [list, setList] = useState([])
  useEffect(() => { api.get('/api/admin/audit-logs').then(r => setList(r.data)) }, [])
  return (
    <Layout title="Journal d'audit">
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Ressource</th><th>ID</th><th>Détails</th></tr></thead>
          <tbody>
            {list.length===0 && <tr><td colSpan="6" className="empty-state">Aucune entrée</td></tr>}
            {list.map(a => (
              <tr key={a.id}>
                <td>{a.timestamp}</td><td>{a.user||'—'}</td>
                <td><span className="badge badge-info">{a.action}</span></td>
                <td>{a.ressource||'—'}</td><td>{a.ressource_id||'—'}</td>
                <td style={{fontSize:12, color:'#6b7a90'}}>{a.details||'—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Layout>
  )
}
