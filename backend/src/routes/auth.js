import { Router } from 'express'
import { supabaseAdmin } from '../index.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// GET /api/auth/me — get current user profile
router.get('/me', requireAuth, async (req, res) => {
  if (!supabaseAdmin) {
    return res.json({ user: req.user })
  }

  const { data, error } = await supabaseAdmin
    .from('profiles')
    .select('*')
    .eq('id', req.user.id)
    .single()

  if (error) return res.status(404).json({ error: 'Profile not found' })
  res.json({ user: data })
})

// GET /api/auth/users — list all users (admin only)
router.get('/users', requireAuth, async (req, res) => {
  if (!supabaseAdmin) {
    return res.json({ users: [] })
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', req.user.id)
    .single()

  if (profile?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' })
  }

  const { data, error } = await supabaseAdmin.from('profiles').select('*')
  if (error) return res.status(500).json({ error: error.message })
  res.json({ users: data })
})

export default router
