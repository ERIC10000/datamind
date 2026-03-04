import { useState, useEffect, useMemo } from 'react'
import { C } from '../lib/constants'
import { Card, Btn, Input, SectionTitle, Tag, EmptyState } from '../components/UI'
import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ScatterChart, Scatter, CartesianGrid, PieChart, Pie } from 'recharts'

const PAGE_SIZE = 20

export default function AnalyzeView({ sources, activeSource, setActiveSource }) {
  const [selId, setSelId] = useState(activeSource?.id || null)
  const source = useMemo(() => sources.find(s => s.id === selId) || sources[0] || null, [selId, sources])
  const [tab, setTab] = useState('profile')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)

  useEffect(() => {
    if (activeSource) { setSelId(activeSource.id); setActiveSource(null) }
  }, [activeSource])

  const filteredRows = useMemo(() => {
    if (!source?.rows) return []
    if (!filter) return source.rows
    const q = filter.toLowerCase()
    return source.rows.filter(row => Object.values(row).some(v => String(v).toLowerCase().includes(q)))
  }, [source, filter])

  const pageRows = filteredRows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const totalPages = Math.ceil(filteredRows.length / PAGE_SIZE)

  if (!sources.length) return (
    <div style={{ padding: 24 }}>
      <EmptyState icon="◎" title="No data sources connected" sub="Go to Data Sources to upload a CSV, Excel file or connect a database" />
    </div>
  )

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle title="Analyze" sub="Explore, filter, and profile your data" />

      {/* Source selector */}
      <div style={{ marginBottom: 18, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        {sources.map(s => (
          <button key={s.id} onClick={() => { setSelId(s.id); setPage(0); setFilter('') }}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 14px', borderRadius: 9, border: `1px solid ${selId === s.id ? C.cyan + '60' : C.border}`, background: selId === s.id ? C.cyan + '18' : 'transparent', color: selId === s.id ? C.cyan : C.muted, fontSize: 12, fontWeight: selId === s.id ? 600 : 400, cursor: 'pointer', transition: 'all .15s' }}>
            <span style={{ fontSize: 14 }}>{s.icon}</span>{s.name.length > 22 ? s.name.slice(0, 22) + '…' : s.name}
          </button>
        ))}
      </div>

      {source && <>
        {/* Tabs */}
        <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
          {['profile', 'table', 'stats', 'eda'].map(t => (
            <button key={t} onClick={() => setTab(t)}
              style={{ padding: '7px 16px', borderRadius: 9, border: `1px solid ${tab === t ? C.cyan + '60' : C.border}`, background: tab === t ? C.cyan + '18' : 'transparent', color: tab === t ? C.cyan : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s', textTransform: 'capitalize' }}>
              {t}
            </button>
          ))}
        </div>

        {/* PROFILE */}
        {tab === 'profile' && <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 10, marginBottom: 16 }}>
            {[
              { l: 'Rows', v: source.rows?.length?.toLocaleString(), c: C.cyan, i: '◎' },
              { l: 'Columns', v: source.columns?.length, c: C.violet, i: '▣' },
              { l: 'Size', v: source.size ? `${(source.size / 1024).toFixed(1)} KB` : '—', c: C.amber, i: '◈' },
              { l: 'Null Values', v: source.summary ? Object.values(source.summary).reduce((a, s) => a + (s.nulls || 0), 0) : 0, c: C.rose, i: '⚠' },
            ].map((s, i) => (
              <Card key={i} style={{ padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.l}</span>
                  <span style={{ fontSize: 14, color: s.c }}>{s.i}</span>
                </div>
                <div className="serif" style={{ fontSize: 22, color: C.white }}>{s.v}</div>
              </Card>
            ))}
          </div>
          <Card style={{ padding: 20 }}>
            <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 14 }}>Column Profile</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {source.columns?.map(col => {
                const s = source.summary?.[col]
                if (!s) return null
                return (
                  <div key={col} style={{ display: 'grid', gridTemplateColumns: '160px 80px 1fr', gap: 12, alignItems: 'center', padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${C.border}` }}>
                    <span className="mono" style={{ fontSize: 12, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{col}</span>
                    <Tag color={s.type === 'number' ? C.cyan : s.type === 'date' ? C.amber : C.muted} sm>{s.type}</Tag>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, color: C.muted }}>Count: <span style={{ color: C.text }}>{s.count}</span></span>
                      <span style={{ fontSize: 11, color: C.muted }}>Null: <span style={{ color: s.nulls > 0 ? C.rose : C.emerald }}>{s.nulls}</span></span>
                      <span style={{ fontSize: 11, color: C.muted }}>Unique: <span style={{ color: C.text }}>{s.unique}</span></span>
                      {s.type === 'number' && <>
                        <span style={{ fontSize: 11, color: C.muted }}>Min: <span style={{ color: C.text }}>{s.min?.toLocaleString()}</span></span>
                        <span style={{ fontSize: 11, color: C.muted }}>Max: <span style={{ color: C.text }}>{s.max?.toLocaleString()}</span></span>
                        <span style={{ fontSize: 11, color: C.muted }}>Avg: <span style={{ color: C.text }}>{s.mean?.toLocaleString()}</span></span>
                      </>}
                      {s.type === 'string' && s.topValues && <span style={{ fontSize: 11, color: C.muted }}>Top: <span style={{ color: C.text }}>{s.topValues.slice(0, 3).join(', ')}</span></span>}
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>}

        {/* TABLE */}
        {tab === 'table' && <Card style={{ padding: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 10 }}>
            <Input value={filter} onChange={v => { setFilter(v); setPage(0) }} placeholder="Filter rows…" style={{ maxWidth: 280 }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: C.muted }}>{filteredRows.length.toLocaleString()} rows</span>
              <Btn sm color={C.emerald} onClick={() => {
                const csv = [source.columns.join(','), ...filteredRows.map(r => source.columns.map(c => JSON.stringify(r[c] || '')).join(','))].join('\n')
                const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv); a.download = source.name.replace(/\.[^.]+$/, '') + '-export.csv'; a.click()
              }}>↓ Export CSV</Btn>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                  {source.columns?.map(c => <th key={c} style={{ padding: '8px 10px', textAlign: 'left', color: C.muted, fontWeight: 600, fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{c}</th>)}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, i) => (
                  <tr key={i} style={{ borderBottom: `1px solid ${C.border}18` }}
                    onMouseEnter={e => e.currentTarget.style.background = C.raised}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                    {source.columns?.map(c => <td key={c} style={{ padding: '9px 10px', color: typeof row[c] === 'number' ? C.cyan : C.text, whiteSpace: 'nowrap', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row[c] === null || row[c] === undefined ? '' : String(row[c])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <Btn sm color={C.muted} outline disabled={page === 0} onClick={() => setPage(p => p - 1)}>← Prev</Btn>
            <span style={{ fontSize: 12, color: C.muted }}>Page {page + 1} of {totalPages}</span>
            <Btn sm color={C.muted} outline disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}>Next →</Btn>
          </div>}
        </Card>}

        {/* STATS */}
        {tab === 'stats' && <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {source.columns?.filter(c => source.types?.[c] === 'number').map(col => {
            const s = source.summary?.[col]
            if (!s) return null
            return (
              <Card key={col} style={{ padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span className="mono" style={{ fontSize: 12, color: C.text }}>{col}</span>
                  <Tag color={C.cyan} sm>numeric</Tag>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 12 }}>
                  {[{ l: 'Min', v: s.min?.toLocaleString() }, { l: 'Avg', v: s.mean?.toLocaleString() }, { l: 'Max', v: s.max?.toLocaleString() }].map(m => (
                    <div key={m.l} style={{ textAlign: 'center', padding: 8, background: C.surface, borderRadius: 8 }}>
                      <div style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>{m.l}</div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: C.white }}>{m.v}</div>
                    </div>
                  ))}
                </div>
                <div style={{ height: 8, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                  <div style={{ height: '100%', background: `linear-gradient(90deg,${C.accent},${C.violet})`, width: '100%', borderRadius: 99 }} />
                </div>
              </Card>
            )
          })}
          {!source.columns?.some(c => source.types?.[c] === 'number') &&
            <div style={{ gridColumn: '1/-1' }}><EmptyState icon="◎" title="No numeric columns found" sub="This dataset has no numeric columns to compute statistics for" /></div>}
        </div>}

        {/* EDA */}
        {tab === 'eda' && (
          <div style={{ display: 'grid', gap: 12 }}>
            <Card style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <div className="serif" style={{ fontSize: 15, color: C.white }}>Exploratory Data Analysis</div>
                <div style={{ fontSize: 12, color: C.muted }}>Select a column and analysis</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                <select onChange={e => setFilter('') || setPage(0)} style={{ display: 'none' }} />
                <div style={{ width: 260 }}>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Column</div>
                  <select id="eda-col" style={{ width: '100%', padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
                    {source.columns?.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Btn sm color={C.cyan} onClick={() => { const el = document.getElementById('eda-col'); if (el) setEDACol(el.value) }}>Analyze</Btn>
                </div>
              </div>

              <EDAWrap source={source} />
            </Card>
          </div>
        )}
      </>}
    </div>
  )
}

function EDAWrap({ source }) {
  const [col, setCol] = useState(source?.columns?.[0] || '')
  const [selectedNums, setSelectedNums] = useState(() => (source?.columns || []).filter(c => source.types?.[c] === 'number').slice(0, 3))

  useEffect(() => { setCol(source?.columns?.[0] || ''); setSelectedNums((source?.columns || []).filter(c => source.types?.[c] === 'number').slice(0,3)) }, [source])

  if (!source) return null

  const vals = (source.rows || []).map(r => r[col]).filter(v => v !== undefined)
  const isNum = source.types?.[col] === 'number'

  // value counts
  const counts = {}
  vals.forEach(v => { const k = v === null || v === undefined || v === '' ? '(blank)' : String(v); counts[k] = (counts[k] || 0) + 1 })
  const countData = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,12).map(([name,value])=>({ name, value }))

  // histogram for numeric
  let hist = []
  if (isNum) {
    const nums = vals.map(v => Number(v)).filter(n => !isNaN(n))
    if (nums.length) {
      const mn = Math.min(...nums), mx = Math.max(...nums)
      const bins = 12; const step = (mx - mn) / bins || 1
      const buckets = Array.from({length: bins}, (_,i) => ({ name: `${(mn + i*step).toFixed(1)}`, value: 0 }))
      nums.forEach(n => { const idx = Math.min(Math.floor((n - mn) / step), bins - 1); buckets[idx].value++ })
      hist = buckets
    }
  }

  // missingness heatmap (sample rows)
  const sampleRows = (source.rows || []).slice(0, 80)
  const missCols = source.columns || []

  // pairwise scatter pairs
  const numericCols = (source.columns || []).filter(c => source.types?.[c] === 'number')
  const pairCols = selectedNums.slice(0, 4)

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
      <Card style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="serif" style={{ fontSize: 14, color: C.white }}>Value Distribution</div>
          <Tag color={C.muted} sm>{isNum ? 'Numeric' : 'Categorical'}</Tag>
        </div>
        {isNum ? (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={hist}><XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} /><Tooltip /><Bar dataKey="value" fill={C.accent}><Cell /></Bar></BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={countData} layout="vertical"><XAxis type="number" tick={{ fill: C.muted, fontSize: 9 }} /><YAxis dataKey="name" type="category" tick={{ fill: C.muted, fontSize: 9 }} width={120} /><Tooltip /><Bar dataKey="value" fill={C.violet} /></BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card style={{ padding: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="serif" style={{ fontSize: 14, color: C.white }}>Missingness (sample)</div>
          <Tag color={C.muted} sm>{missCols.length} cols</Tag>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
          <div style={{ width: 160 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Columns</div>
            <select style={{ width: '100%', padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
              {missCols.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ fontSize: 12, color: C.muted }}>{sampleRows.length} rows sampled</div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(sampleRows.length, 80)}, 8px)`, gap: 4, padding: 6 }}>
            {sampleRows.map((r, i) => (
              <div key={i} style={{ display: 'grid', gap: 4 }}>
                {missCols.slice(0, 12).map((c, j) => (
                  <div key={j} title={`${c}: ${r[c] === null || r[c] === undefined || r[c] === '' ? 'missing' : 'value'}`} style={{ width: 8, height: 8, background: (r[c] === null || r[c] === undefined || r[c] === '') ? C.rose : C.emerald, borderRadius: 2 }} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card style={{ padding: 14, gridColumn: '1 / -1' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <div className="serif" style={{ fontSize: 14, color: C.white }}>Pairwise Scatter Matrix</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ fontSize: 11, color: C.muted }}>Pick numeric columns</div>
            <select multiple value={pairCols} onChange={e => setSelectedNums(Array.from(e.target.selectedOptions).map(o => o.value))} style={{ minWidth: 220, padding: '6px', background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
              {numericCols.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${pairCols.length}, 1fr)`, gap: 8 }}>
          {pairCols.map((colA, i) => (
            <div key={colA} style={{ display: 'grid', gap: 8 }}>
              {pairCols.map((colB, j) => {
                const data = (source.rows || []).slice(0, 500).map(r => ({ x: Number(r[colB]) || 0, y: Number(r[colA]) || 0 })).filter(p => !isNaN(p.x) && !isNaN(p.y))
                return (
                  <div key={colB} style={{ padding: 6, background: C.surface, borderRadius: 8 }}>
                    <div style={{ fontSize: 10, color: C.muted, marginBottom: 6 }}>{colA} vs {colB}</div>
                    <div style={{ height: 120 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart>
                          <CartesianGrid stroke={C.border} strokeDasharray="3 3" />
                          <XAxis dataKey="x" tick={{ fill: C.muted, fontSize: 9 }} />
                          <YAxis dataKey="y" tick={{ fill: C.muted, fontSize: 9 }} />
                          <Tooltip />
                          <Scatter data={data} fill={C.accent} opacity={0.65} />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
