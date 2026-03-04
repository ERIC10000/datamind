import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { createClient } from '@supabase/supabase-js'

import authRoutes from './routes/auth.js'
import sourcesRoutes from './routes/sources.js'
import healthRoutes from './routes/health.js'

const app = express()
const PORT = process.env.PORT || 3001

// ── Middleware ────────────────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}))
app.use(express.json({ limit: '50mb' }))
app.use(express.urlencoded({ extended: true }))

// ── Supabase admin client ─────────────────────────────────
export const supabaseAdmin = process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  : null

if (!supabaseAdmin) {
  console.warn('⚠️  Supabase not configured — API running in limited mode.')
}

// ── Routes ────────────────────────────────────────────────
app.use('/api/health',  healthRoutes)
app.use('/api/auth',    authRoutes)
app.use('/api/sources', sourcesRoutes)

// ── 404 fallback ──────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

// ── Error handler ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error(err.stack)
  res.status(500).json({ error: 'Internal server error', message: err.message })
})

// ── Start ─────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ⬡  DataMind API
  ─────────────────────────────────────
  🚀  Listening on  http://localhost:${PORT}
  🗄  Supabase:      ${supabaseAdmin ? '✓ connected' : '✗ not configured'}
  🌍  Environment:  ${process.env.NODE_ENV || 'development'}
  `)
})
