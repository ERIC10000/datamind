import { useState, useEffect } from 'react'
import { CSS } from './lib/constants'
import { useAuth } from './lib/useAuth'
import { fetchDataSources } from './lib/supabase'

import Login from './components/Login'
import { Sidebar, Topbar } from './components/Nav'

import DashboardView from './views/DashboardView'
import DataSourcesView from './views/DataSourcesView'
import AnalyzeView from './views/AnalyzeView'
import CleanView from './views/CleanView'
import VisualizeView from './views/VisualizeView'
import { ReportsView, SettingsView } from './views/ReportsAndSettings'
import AIIntegrationsView from './views/AIIntegrationsView'

export default function App() {
  const auth = useAuth()
  const [active, setActive] = useState('dashboard')
  const [sources, setSources] = useState([])
  const [activeSource, setActiveSource] = useState(null)

  // Load persisted data sources from Supabase when user logs in
  useEffect(() => {
    if (!auth.user || !auth.isSupabase) return
    fetchDataSources(auth.user.id).then(saved => {
      if (saved.length > 0) {
        // These are metadata-only records — rows are not persisted to DB
        // (large datasets stay client-side; only schema/metadata is saved)
        setSources(saved.map(s => ({
          id: s.id,
          supabaseId: s.id,
          name: s.name,
          type: s.type,
          dbType: s.db_type,
          icon: s.icon,
          columns: s.metadata?.columns || [],
          types: s.metadata?.types || {},
          summary: s.metadata?.summary || {},
          rows: [],   // rows are not persisted — user re-uploads to get data
          status: s.status,
          storagePath: s.storage_path,
          savedOnly: true, // marker: rows need to be re-uploaded
        })))
      }
    })
  }, [auth.user?.id])

  if (auth.loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#050710', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <style>{CSS}</style>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div className="spin" style={{ width: 32, height: 32, border: '2px solid #6366f133', borderTopColor: '#6366f1', borderRadius: '50%' }} />
          <div style={{ fontSize: 13, color: '#3d5169' }}>Loading DataMind…</div>
        </div>
      </div>
    )
  }

  if (!auth.user) return <Login auth={auth} />

  const views = {
    dashboard:  <DashboardView sources={sources} setActive={setActive} />,
    connect:    <DataSourcesView user={auth.user} sources={sources} setSources={setSources} setActiveSource={s => { setActiveSource(s); setActive('analyze') }} />,
    analyze:    <AnalyzeView sources={sources} activeSource={activeSource} setActiveSource={setActiveSource} />,
    clean:      <CleanView user={auth.user} sources={sources} setSources={setSources} />,
    visualize:  <VisualizeView user={auth.user} sources={sources} />,
    ai:         <AIIntegrationsView user={auth.user} />, 
    reports:    <ReportsView user={auth.user} sources={sources} />,
    settings:   <SettingsView user={auth.user} sources={sources} setSources={setSources} />,
  }

  return (
    <div style={{ minHeight: '100vh', background: '#050710', display: 'flex' }}>
      <style>{CSS}</style>
      <Sidebar user={auth.user} active={active} setActive={setActive} logout={auth.logout} sourceCount={sources.length} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
        <Topbar user={auth.user} active={active} />
        <main style={{ flex: 1, overflowY: 'auto' }}>
          {views[active] || views.dashboard}
        </main>
      </div>
    </div>
  )
}
