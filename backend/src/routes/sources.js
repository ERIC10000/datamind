import { Router } from 'express'
import { supabaseAdmin } from '../index.js'
import { requireAuth } from '../middleware/auth.js'

const router = Router()

// GET /api/sources — list user's data sources
router.get('/', requireAuth, async (req, res) => {
  if (!supabaseAdmin) return res.json({ sources: [] })

  const { data, error } = await supabaseAdmin
    .from('data_sources')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })

  if (error) return res.status(500).json({ error: error.message })
  res.json({ sources: data })
})

// POST /api/sources — save a data source record
router.post('/', requireAuth, async (req, res) => {
  if (!supabaseAdmin) return res.json({ source: req.body })

  const { name, type, db_type, icon, row_count, col_count, file_size, storage_path, metadata, status } = req.body

  const { data, error } = await supabaseAdmin
    .from('data_sources')
    .insert({
      user_id: req.user.id,
      name, type, db_type, icon,
      row_count: row_count || 0,
      col_count: col_count || 0,
      file_size, storage_path,
      metadata: metadata || {},
      status: status || 'Connected',
    })
    .select()
    .single()

  if (error) return res.status(500).json({ error: error.message })
  res.status(201).json({ source: data })
})

// DELETE /api/sources/:id — remove a data source
router.delete('/:id', requireAuth, async (req, res) => {
  if (!supabaseAdmin) return res.json({ success: true })

  // Verify ownership before deleting
  const { data: source } = await supabaseAdmin
    .from('data_sources')
    .select('user_id, storage_path')
    .eq('id', req.params.id)
    .single()

  if (!source || source.user_id !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized' })
  }

  // Delete associated file from storage if exists
  if (source.storage_path) {
    await supabaseAdmin.storage.from('datasets').remove([source.storage_path])
  }

  const { error } = await supabaseAdmin
    .from('data_sources')
    .delete()
    .eq('id', req.params.id)

  if (error) return res.status(500).json({ error: error.message })
  res.json({ success: true })
})

// GET /api/sources/stats — usage stats for current user
router.get('/stats', requireAuth, async (req, res) => {
  if (!supabaseAdmin) return res.json({ stats: {} })

  const { data: sources } = await supabaseAdmin
    .from('data_sources')
    .select('type, row_count, col_count, status')
    .eq('user_id', req.user.id)

  if (!sources) return res.json({ stats: {} })

  const stats = {
    total: sources.length,
    totalRows: sources.reduce((a, s) => a + (s.row_count || 0), 0),
    byType: sources.reduce((acc, s) => { acc[s.type] = (acc[s.type] || 0) + 1; return acc }, {}),
    connected: sources.filter(s => s.status === 'Connected').length,
  }

  res.json({ stats })
})

export default router
