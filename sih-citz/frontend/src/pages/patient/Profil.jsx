import { useEffect, useState } from 'react'
import Layout from '../../components/Layout.jsx'
import { api } from '../../lib/api'

export default function PatientProfil() {
  const [d, setD] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { api.get('/api/patient/dossier').then(r => setD(r.data)) }, [])

  const save = async e => {
    e.preventDefault()
    await api.patch('/api/patient/profil', {
      groupe_sanguin: d.groupe_sanguin, allergies: d.allergies, antecedents: d.antecedents,
      ville: d.ville, sexe: d.sexe, date_naissance: d.date_naissance
    })
    setMsg('Profil mis à jour'); setTimeout(() => setMsg(''), 2000)
  }
  if (!d) return <Layout title="Mon profil">Chargement...</Layout>
  const upd = k => e => setD({...d, [k]: e.target.value})

  return (
    <Layout title="Mon profil">
      <div className="card" style={{maxWidth:680}}>
        {msg && <div className="success-msg">{msg}</div>}
        <form onSubmit={save}>
          <div className="form-row">
            <div className="form-group"><label>Groupe sanguin</label>
              <select value={d.groupe_sanguin || ''} onChange={upd('groupe_sanguin')}>
                <option value="">—</option>
                {['O+','O-','A+','A-','B+','B-','AB+','AB-'].map(g=><option key={g}>{g}</option>)}
              </select>
            </div>
            <div className="form-group"><label>Sexe</label>
              <select value={d.sexe || ''} onChange={upd('sexe')}>
                <option value="">—</option><option value="M">Masculin</option><option value="F">Féminin</option>
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Date de naissance</label><input type="date" value={d.date_naissance || ''} onChange={upd('date_naissance')} /></div>
            <div className="form-group"><label>Ville</label><input value={d.ville || ''} onChange={upd('ville')} /></div>
          </div>
          <div className="form-group"><label>Allergies</label><textarea value={d.allergies || ''} onChange={upd('allergies')} /></div>
          <div className="form-group"><label>Antécédents</label><textarea value={d.antecedents || ''} onChange={upd('antecedents')} /></div>
          <button className="btn-primary">Enregistrer</button>
        </form>
      </div>
    </Layout>
  )
}
