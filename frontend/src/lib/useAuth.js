import { useState, useEffect } from 'react'
import { supabase, signIn, signUp, signOut, onAuthStateChange } from '../lib/supabase'
import { SEED_USERS, ROLES } from '../lib/constants'

/**
 * useAuth — works in two modes:
 *   • Supabase mode: when VITE_SUPABASE_URL is set — real auth via Supabase
 *   • Demo mode: in-memory only, uses SEED_USERS — no persistence required
 */
export function useAuth() {
  const [user, setUser] = useState(null)
  const [users, setUsers] = useState(SEED_USERS)   // only used in demo mode
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const isSupabase = !!supabase

  // Listen for Supabase auth state changes
  useEffect(() => {
    if (!isSupabase) { setLoading(false); return }

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const profile = await fetchProfile(session.user.id)
        setUser(profile || sessionToUser(session.user))
      }
      setLoading(false)
    })

    return onAuthStateChange(async (event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        const profile = await fetchProfile(session.user.id)
        setUser(profile || sessionToUser(session.user))
      } else if (event === 'SIGNED_OUT') {
        setUser(null)
      }
    })
  }, [])

  async function fetchProfile(userId) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    if (!data) return null
    return {
      id: data.id,
      name: data.name,
      email: data.email,
      role: data.role,
      avatar: data.avatar || data.name.slice(0, 2).toUpperCase(),
    }
  }

  function sessionToUser(authUser) {
    return {
      id: authUser.id,
      name: authUser.user_metadata?.name || authUser.email.split('@')[0],
      email: authUser.email,
      role: authUser.user_metadata?.role || 'analyst',
      avatar: (authUser.user_metadata?.name || authUser.email).slice(0, 2).toUpperCase(),
    }
  }

  // ── Login ─────────────────────────────────────────────────
  async function login(email, password) {
    setError('')
    if (isSupabase) {
      const { data, error: err } = await signIn(email, password)
      if (err) { setError(err.message); return false }
      return !!data.user
    }
    // Demo mode — match against seed users
    const u = users.find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password)
    if (u) { setUser(u); return true }
    setError('Invalid credentials.')
    return false
  }

  // ── Register ──────────────────────────────────────────────
  async function register(name, email, password, role) {
    setError('')
    if (isSupabase) {
      const { data, error: err } = await signUp(email, password, { name, role })
      if (err) { setError(err.message); return false }
      return !!data.user
    }
    // Demo mode
    if (users.find(x => x.email.toLowerCase() === email.toLowerCase())) {
      setError('Email already exists.')
      return false
    }
    const u = {
      id: String(Date.now()),
      name, email, password, role,
      avatar: name.split(' ').map(x => x[0]).join('').toUpperCase().slice(0, 2),
    }
    setUsers(a => [...a, u])
    setUser(u)
    return true
  }

  // ── Logout ────────────────────────────────────────────────
  async function logout() {
    if (isSupabase) await signOut()
    setUser(null)
  }

  return {
    user,
    login,
    register,
    logout,
    error,
    clearErr: () => setError(''),
    loading,
    isSupabase,
  }
}
