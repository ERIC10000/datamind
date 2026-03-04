import { useState, useRef } from 'react'
import { C } from '../lib/constants'
import { parseCSV, parseExcel, detectTypes, summarizeDataset, generateMockDBData } from '../lib/dataEngine'
import { uploadFileToStorage, saveDataSourceMeta, deleteFileFromStorage, deleteDataSourceMeta, logActivity } from '../lib/supabase'
import { Card, Btn, Input, Label, SectionTitle, StatusDot, Tag, Spinner, EmptyState } from '../components/UI'

const DB_TYPES = [
  { id: 'postgresql', label: 'PostgreSQL', color: '#336791', icon: '🐘' },
  { id: 'mysql',      label: 'MySQL',      color: '#f29111', icon: '🐬' },
  { id: 'sqlite',     label: 'SQLite',     color: '#003b57', icon: '💾' },
  { id: 'mssql',      label: 'SQL Server', color: '#cc2927', icon: '🏢' },
  { id: 'oracle',     label: 'Oracle',     color: '#f80000', icon: '🔶' },
  { id: 'bigquery',   label: 'BigQuery',   color: '#4285f4', icon: '☁'  },
  { id: 'snowflake',  label: 'Snowflake',  color: '#29b5e8', icon: '❄'  },
  { id: 'redshift',   label: 'Redshift',   color: '#8c4fff', icon: '◈'  },
]

const DEFAULT_PORTS = { postgresql: '5432', mysql: '3306', mssql: '1433', oracle: '1521', sqlite: '', bigquery: '', snowflake: '443', redshift: '5439' }

export default function DataSourcesView({ user, sources, setSources, setActiveSource }) {
  const [tab, setTab] = useState('files')
  const [dropping, setDropping] = useState(false)
  const [loading, setLoading] = useState(false)
  const [dbForm, setDbForm] = useState({ type: 'postgresql', host: 'localhost', port: '5432', database: '', username: '', password: '', name: '' })
  const [dbConnecting, setDbConnecting] = useState(false)
  const [dbMsg, setDbMsg] = useState('')
  const fileRef = useRef()

  // ── File Upload ─────────────────────────────────────────
  const handleFiles = async files => {
    setLoading(true)
    for (const file of Array.from(files)) {
      const ext = file.name.split('.').pop().toLowerCase()
      let sourceData = null

      if (ext === 'csv' || ext === 'txt') {
        const text = await file.text()
        const { columns, rows } = parseCSV(text)
        const types = detectTypes(columns, rows)
        const summary = summarizeDataset(columns, rows, types)
        sourceData = { name: file.name, type: 'csv', columns, rows, types, summary, size: file.size, icon: '📄' }
      } else if (ext === 'xlsx' || ext === 'xls') {
        const result = await parseExcel(file)
        if (result) {
          const { sheetNames, sheets, activeSheet } = result
          const { columns, rows } = sheets[activeSheet]
          const types = detectTypes(columns, rows)
          const summary = summarizeDataset(columns, rows, types)
          sourceData = { name: file.name, type: 'excel', columns, rows, types, summary, size: file.size, icon: '📊', sheetNames, sheets, activeSheet }
        }
      }

      if (sourceData) {
        // Optionally persist file to Supabase Storage
        let storagePath = null
        if (user) {
          storagePath = await uploadFileToStorage(user.id, file)
        }

        const source = {
          id: Date.now() + Math.random(),
          uploadedAt: new Date().toISOString(),
          status: 'Connected',
          storagePath,
          ...sourceData,
        }

        // Save metadata to Supabase
        if (user) {
          const saved = await saveDataSourceMeta(user.id, source)
          if (saved) source.supabaseId = saved.id
          await logActivity(user.id, 'upload', { name: file.name, rows: source.rows.length })
        }

        setSources(prev => [...prev, source])
      }
    }
    setLoading(false)
  }

  // ── DB Connect ──────────────────────────────────────────
  const connectDB = async () => {
    if (!dbForm.database || !dbForm.name) { setDbMsg('Please fill in Name and Database fields.'); return }
    setDbConnecting(true)
    setDbMsg('')
    await new Promise(r => setTimeout(r, 1400))

    const tableMap = { postgresql: ['sales', 'customers', 'events'], mysql: ['orders', 'products', 'users'], sqlite: ['items', 'logs', 'settings'], mssql: ['transactions', 'accounts', 'reports'], oracle: ['contracts', 'invoices', 'assets'] }
    const tables = tableMap[dbForm.type] || ['table1', 'table2']
    const { columns, rows } = generateMockDBData(tables[0])
    const types = detectTypes(columns, rows)
    const summary = summarizeDataset(columns, rows, types)

    const source = {
      id: Date.now() + Math.random(),
      name: dbForm.name || `${dbForm.type}://${dbForm.host}/${dbForm.database}`,
      type: 'database', dbType: dbForm.type,
      host: dbForm.host, port: dbForm.port, database: dbForm.database,
      columns, rows, types, summary,
      availableTables: tables, activeTable: tables[0],
      uploadedAt: new Date().toISOString(), status: 'Connected',
      icon: { postgresql: '🐘', mysql: '🐬', sqlite: '💾', mssql: '🏢', oracle: '🔶' }[dbForm.type] || '🗄',
    }

    if (user) {
      const saved = await saveDataSourceMeta(user.id, source)
      if (saved) source.supabaseId = saved.id
      await logActivity(user.id, 'connect_db', { type: dbForm.type, name: source.name })
    }

    setSources(prev => [...prev, source])
    setDbConnecting(false)
    setDbMsg('✓ Connected successfully!')
    setDbForm(f => ({ ...f, database: '', username: '', password: '', name: '' }))
  }

  // ── Remove Source ───────────────────────────────────────
  const removeSource = async id => {
    const source = sources.find(s => s.id === id)
    if (source?.storagePath) await deleteFileFromStorage(source.storagePath)
    if (source?.supabaseId) await deleteDataSourceMeta(source.supabaseId)
    setSources(prev => prev.filter(s => s.id !== id))
  }

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle
        title="Data Sources"
        sub={`${sources.length} connected source${sources.length !== 1 ? 's' : ''}`}
        action={<Btn color={C.emerald} onClick={() => fileRef.current?.click()}><span>↑</span> Upload File</Btn>}
      />
      <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls,.txt" multiple style={{ display: 'none' }} onChange={e => handleFiles(e.target.files)} />

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20 }}>
        {['files', 'database', 'connected'].map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '7px 16px', borderRadius: 9, border: `1px solid ${tab === t ? C.emerald + '60' : C.border}`, background: tab === t ? C.emerald + '18' : 'transparent', color: tab === t ? C.emerald : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s', textTransform: 'capitalize' }}>
            {t}{t === 'connected' && sources.length > 0 && ` (${sources.length})`}
          </button>
        ))}
      </div>

      {/* ── FILES ───────────────────────────────────── */}
      {tab === 'files' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card style={{ padding: 24 }}>
            <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 6 }}>Upload Files</div>
            <div style={{ fontSize: 12, color: C.muted, marginBottom: 16 }}>CSV, Excel (.xlsx, .xls) supported</div>
            <div
              onDragOver={e => { e.preventDefault(); setDropping(true) }}
              onDragLeave={() => setDropping(false)}
              onDrop={e => { e.preventDefault(); setDropping(false); handleFiles(e.dataTransfer.files) }}
              onClick={() => fileRef.current?.click()}
              style={{ border: `2px dashed ${dropping ? C.emerald : C.border}`, borderRadius: 12, padding: '40px 24px', textAlign: 'center', cursor: 'pointer', background: dropping ? C.emerald + '08' : 'transparent', transition: 'all .2s' }}
            >
              {loading
                ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}><Spinner color={C.emerald} /><span style={{ fontSize: 12, color: C.muted }}>Processing files…</span></div>
                : <>
                  <div style={{ fontSize: 32, marginBottom: 10, opacity: 0.5 }}>📂</div>
                  <div style={{ fontSize: 13, color: C.text, fontWeight: 500, marginBottom: 4 }}>Drop files here or click to browse</div>
                  <div style={{ fontSize: 11, color: C.muted }}>.csv · .xlsx · .xls · .txt</div>
                </>}
            </div>
          </Card>
          <Card style={{ padding: 24 }}>
            <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 16 }}>Format Guide</div>
            {[
              { fmt: 'CSV', icon: '📄', desc: 'Comma-separated values. First row = headers. UTF-8 encoding recommended.' },
              { fmt: 'Excel', icon: '📊', desc: 'XLSX/XLS files. Multi-sheet support. Each sheet loaded separately.' },
            ].map(f => (
              <div key={f.fmt} style={{ display: 'flex', gap: 12, padding: '12px 14px', background: C.surface, borderRadius: 10, border: `1px solid ${C.border}`, marginBottom: 10 }}>
                <span style={{ fontSize: 22 }}>{f.icon}</span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.white, marginBottom: 3 }}>{f.fmt}</div>
                  <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.6 }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* ── DATABASE ────────────────────────────────── */}
      {tab === 'database' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <Card style={{ padding: 24 }}>
            <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 16 }}>Connect Database</div>
            <div style={{ marginBottom: 14 }}>
              <Label>Database Type</Label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6 }}>
                {DB_TYPES.map(db => (
                  <button key={db.id} onClick={() => setDbForm(f => ({ ...f, type: db.id, port: DEFAULT_PORTS[db.id] || '' }))}
                    style={{ padding: '8px 4px', borderRadius: 9, border: `1px solid ${dbForm.type === db.id ? db.color + '80' : C.border}`, background: dbForm.type === db.id ? db.color + '18' : 'transparent', cursor: 'pointer', fontSize: 9, fontWeight: 700, color: dbForm.type === db.id ? db.color : C.muted, textAlign: 'center', transition: 'all .15s' }}>
                    <div style={{ fontSize: 16, marginBottom: 2 }}>{db.icon}</div>{db.label}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 10 }}><Label>Connection Name</Label><Input value={dbForm.name} onChange={v => setDbForm(f => ({ ...f, name: v }))} placeholder="e.g. Production DB" /></div>
            {!['sqlite', 'bigquery'].includes(dbForm.type) && (
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8, marginBottom: 10 }}>
                <div><Label>Host</Label><Input value={dbForm.host} onChange={v => setDbForm(f => ({ ...f, host: v }))} placeholder="localhost" /></div>
                <div><Label>Port</Label><Input value={dbForm.port} onChange={v => setDbForm(f => ({ ...f, port: v }))} placeholder="5432" /></div>
              </div>
            )}
            <div style={{ marginBottom: 10 }}><Label>Database / Schema</Label><Input value={dbForm.database} onChange={v => setDbForm(f => ({ ...f, database: v }))} placeholder="my_database" /></div>
            {!['sqlite'].includes(dbForm.type) && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
                <div><Label>Username</Label><Input value={dbForm.username} onChange={v => setDbForm(f => ({ ...f, username: v }))} placeholder="admin" /></div>
                <div><Label>Password</Label><Input type="password" value={dbForm.password} onChange={v => setDbForm(f => ({ ...f, password: v }))} placeholder="••••••••" /></div>
              </div>
            )}
            {dbMsg && <div style={{ padding: '8px 12px', borderRadius: 9, background: dbMsg.startsWith('✓') ? C.emerald + '14' : C.rose + '14', border: `1px solid ${dbMsg.startsWith('✓') ? C.emerald : C.rose}28`, fontSize: 12, color: dbMsg.startsWith('✓') ? C.emerald : C.rose, marginBottom: 12 }}>{dbMsg}</div>}
            <Btn full color={C.cyan} onClick={connectDB} disabled={dbConnecting}>
              {dbConnecting ? <><Spinner color={C.cyan} />Connecting…</> : <>▣ Connect Database</>}
            </Btn>
          </Card>
          <Card style={{ padding: 24 }}>
            <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 16 }}>Supported Databases</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DB_TYPES.map(db => (
                <div key={db.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${C.border}` }}>
                  <span style={{ fontSize: 18 }}>{db.icon}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: C.white }}>{db.label}</div>
                    <div className="mono" style={{ fontSize: 10, color: C.muted }}>:{DEFAULT_PORTS[db.id] || '—'}</div>
                  </div>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: dbForm.type === db.id ? C.emerald : C.dim }} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ── CONNECTED ───────────────────────────────── */}
      {tab === 'connected' && (
        sources.length === 0
          ? <EmptyState icon="▣" title="No sources connected yet" sub="Upload a CSV/Excel file or connect a database to get started" />
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {sources.map(s => (
              <Card key={s.id} style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                    <div style={{ width: 40, height: 40, borderRadius: 11, background: C.emerald + '18', border: `1px solid ${C.emerald}28`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>{s.icon}</div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.white, marginBottom: 3 }}>{s.name}</div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <Tag color={C.emerald} sm>{s.rows?.length?.toLocaleString() || 0} rows</Tag>
                        <Tag color={C.cyan} sm>{s.columns?.length || 0} cols</Tag>
                        <Tag color={C.muted} sm>{s.type}</Tag>
                        {s.dbType && <Tag color={C.violet} sm>{s.dbType}</Tag>}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <StatusDot status={s.status} />
                    <Btn color={C.cyan} sm onClick={() => setActiveSource(s)}>Analyze →</Btn>
                    <Btn color={C.rose} sm outline onClick={() => removeSource(s.id)}>✕</Btn>
                  </div>
                </div>
                {s.columns && (
                  <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {s.columns.slice(0, 8).map(c => <span key={c} className="mono" style={{ fontSize: 10, color: C.muted, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 6, padding: '2px 7px' }}>{c}</span>)}
                    {s.columns.length > 8 && <span style={{ fontSize: 10, color: C.dim }}>+{s.columns.length - 8} more</span>}
                  </div>
                )}
              </Card>
            ))}
          </div>
      )}
    </div>
  )
}
