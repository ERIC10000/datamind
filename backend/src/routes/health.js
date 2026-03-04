import { Router } from 'express'
import { supabaseAdmin } from '../index.js'

const router = Router()

router.get('/', async (req, res) => {
  let dbStatus = 'not_configured'

  if (supabaseAdmin) {
    try {
      const { error } = await supabaseAdmin.from('profiles').select('id').limit(1)
      dbStatus = error ? 'error' : 'connected'
    } catch {
      dbStatus = 'error'
    }
  }

  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    services: {
      api: 'running',
      database: dbStatus,
    },
  })
})

export default router
