import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || ''

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' }
})

api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('sih_token')
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})

api.interceptors.response.use(r => r, err => {
  if (err.response?.status === 401) {
    localStorage.removeItem('sih_token')
    localStorage.removeItem('sih_user')
    if (!window.location.pathname.startsWith('/login') && !window.location.pathname.startsWith('/register') && window.location.pathname !== '/') {
      window.location.href = '/login'
    }
  }
  return Promise.reject(err)
})

export const auth = {
  user: () => {
    try { return JSON.parse(localStorage.getItem('sih_user') || 'null') }
    catch { return null }
  },
  setSession: (data) => {
    localStorage.setItem('sih_token', data.access_token)
    localStorage.setItem('sih_user', JSON.stringify({
      id: data.user_id, role: data.role, nom: data.nom, prenom: data.prenom
    }))
  },
  logout: () => {
    localStorage.removeItem('sih_token')
    localStorage.removeItem('sih_user')
    window.location.href = '/login'
  }
}
