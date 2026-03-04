import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '⚠️  Supabase env vars missing. Running in demo (local-only) mode.\n' +
    'Copy .env.example → .env and fill in your Supabase credentials to enable persistence.'
  )
}

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

// ── Auth helpers ─────────────────────────────────────────

export async function signIn(email, password) {
  if (!supabase) return { error: null, user: null, demo: true }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  return { data, error }
}

export async function signUp(email, password, meta = {}) {
  if (!supabase) return { error: null, user: null, demo: true }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: meta },
  })
  return { data, error }
}

export async function signOut() {
  if (!supabase) return
  await supabase.auth.signOut()
}

export function onAuthStateChange(callback) {
  if (!supabase) return () => {}
  const { data: { subscription } } = supabase.auth.onAuthStateChange(callback)
  return () => subscription.unsubscribe()
}

// ── Data Sources ─────────────────────────────────────────

export async function fetchDataSources(userId) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('data_sources')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) { console.error(error); return [] }
  return data
}

export async function saveDataSourceMeta(userId, source) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('data_sources')
    .upsert({
      id: source.supabaseId || undefined,
      user_id: userId,
      name: source.name,
      type: source.type,
      db_type: source.dbType || null,
      icon: source.icon,
      row_count: source.rows?.length || 0,
      col_count: source.columns?.length || 0,
      file_size: source.size || null,
      storage_path: source.storagePath || null,
      metadata: {
        columns: source.columns,
        types: source.types,
        summary: source.summary,
        availableTables: source.availableTables,
      },
      status: source.status || 'Connected',
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()
  if (error) { console.error(error); return null }
  return data
}

export async function deleteDataSourceMeta(id) {
  if (!supabase) return
  await supabase.from('data_sources').delete().eq('id', id)
}

// ── File Storage ─────────────────────────────────────────

export async function uploadFileToStorage(userId, file) {
  if (!supabase) return null
  const path = `${userId}/${Date.now()}-${file.name}`
  const { data, error } = await supabase.storage
    .from('datasets')
    .upload(path, file, { upsert: false })
  if (error) { console.error(error); return null }
  return path
}

export async function deleteFileFromStorage(path) {
  if (!supabase) return
  await supabase.storage.from('datasets').remove([path])
}

// ── Visualizations ────────────────────────────────────────

export async function saveVisualization(userId, viz) {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('visualizations')
    .upsert({
      id: viz.id || undefined,
      user_id: userId,
      source_id: viz.sourceId || null,
      name: viz.name,
      chart_type: viz.chartType,
      config: viz.config || {},
      updated_at: new Date().toISOString(),
    })
    .select()
    .single()
  if (error) { console.error(error); return null }
  return data
}

export async function fetchVisualizations(userId) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('visualizations')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) { console.error(error); return [] }
  return data
}

// ── Activity Log ──────────────────────────────────────────

export async function logActivity(userId, action, details = {}) {
  if (!supabase) return
  await supabase.from('activity_log').insert({ user_id: userId, action, details })
}
