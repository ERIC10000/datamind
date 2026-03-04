import { supabaseAdmin } from '../index.js'

/**
 * requireAuth middleware
 * Validates the Bearer token from the Authorization header using Supabase.
 * Attaches req.user if valid.
 */
export async function requireAuth(req, res, next) {
  if (!supabaseAdmin) {
    // If Supabase not configured, pass through in demo mode
    req.user = { id: 'demo-user', email: 'demo@datamind.io', role: 'admin' }
    return next()
  }

  const token = req.headers.authorization?.replace('Bearer ', '')
  if (!token) return res.status(401).json({ error: 'No authorization token provided' })

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !user) return res.status(401).json({ error: 'Invalid or expired token' })

  req.user = user
  next()
}
