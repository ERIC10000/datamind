import { useState, useMemo, useEffect } from 'react'
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, ComposedChart, ReferenceLine,
} from 'recharts'
import { C, ROLES } from '../lib/constants'
import { buildAggregation } from '../lib/dataEngine'
import { logActivity } from '../lib/supabase'
import { Card, Btn, SectionTitle, Tag, EmptyState, ChartTooltip } from '../components/UI'

// ── Stat helpers ─────────────────────────────────────────
function computeStats(rows, col) {
  const vals = rows.map(r => Number(r[col])).filter(v => !isNaN(v)).sort((a,b) => a-b)
  if (!vals.length) return null
  const sum = vals.reduce((a,v) => a+v, 0)
  const mean = sum / vals.length
  const mid = Math.floor(vals.length / 2)
  const median = vals.length % 2 === 0 ? (vals[mid-1]+vals[mid])/2 : vals[mid]
  const variance = vals.reduce((a,v) => a+(v-mean)**2, 0) / vals.length
  const stddev = Math.sqrt(variance)
  const q1 = vals[Math.floor(vals.length*0.25)]
  const q3 = vals[Math.floor(vals.length*0.75)]
  return { min: vals[0], max: vals[vals.length-1], mean, median, stddev, sum, q1, q3, count: vals.length }
}

function pearsonCorr(rows, colA, colB) {
  const pairs = rows.map(r => [Number(r[colA]), Number(r[colB])]).filter(([a,b]) => !isNaN(a) && !isNaN(b))
  if (pairs.length < 2) return 0
  const n = pairs.length
  const mA = pairs.reduce((s,[a])=>s+a,0)/n
  const mB = pairs.reduce((s,[,b])=>s+b,0)/n
  const num = pairs.reduce((s,[a,b])=>s+(a-mA)*(b-mB),0)
  const dA = Math.sqrt(pairs.reduce((s,[a])=>s+(a-mA)**2,0))
  const dB = Math.sqrt(pairs.reduce((s,[,b])=>s+(b-mB)**2,0))
  return dA && dB ? num/(dA*dB) : 0
}

function MetricCard({ label, value, sub, color = C.cyan, icon }) {
  return (
    <div style={{ padding: '16px 18px', background: C.surface, borderRadius: 12, border: `1px solid ${color}22`, position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', right: 14, top: 14, fontSize: 18, opacity: 0.25, color }}>{icon}</div>
      <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 6 }}>{label}</div>
      <div className="serif" style={{ fontSize: 26, color, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.muted }}>{sub}</div>}
    </div>
  )
}

function SectionDivider({ title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '8px 0 4px' }}>
      <div className="serif-i" style={{ fontSize: 13, color: C.muted, whiteSpace: 'nowrap' }}>{title}</div>
      <div style={{ flex: 1, height: 1, background: C.border }} />
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORT: Executive Summary
// ══════════════════════════════════════════════════════════
function ExecutiveReport({ src }) {
  const numCols = src.columns?.filter(c => src.types?.[c] === 'number') || []
  const strCols = src.columns?.filter(c => src.types?.[c] === 'string') || []
  const totalNulls = src.summary ? Object.values(src.summary).reduce((a, s) => a + (s.nulls || 0), 0) : 0
  const completeness = src.rows?.length ? Math.round(((src.rows.length * src.columns.length - totalNulls) / (src.rows.length * src.columns.length)) * 100) : 0

  // Top categorical distributions
  const topDist = strCols.slice(0, 1).map(col => {
    const counts = {}
    src.rows?.forEach(r => { const v = String(r[col] || '(blank)'); counts[v] = (counts[v] || 0) + 1 })
    return { col, data: Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([name,value]) => ({ name: name.length > 14 ? name.slice(0,14)+'…' : name, value })) }
  })

  // Key numeric metrics
  const keyStats = numCols.slice(0, 4).map(col => ({
    col,
    ...computeStats(src.rows || [], col)
  })).filter(Boolean)

  // Trend (first numeric over index)
  const trendData = (src.rows || []).slice(0, 40).map((r, i) => ({ i, value: Number(r[numCols[0]]) || 0 }))
  // User-configurable title + main visual selection
  const [title, setTitle] = useState(src.name || 'Executive Summary')
  const [mainVisual, setMainVisual] = useState('kpis') // kpis | distribution | trend | pie

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Header with editable title and visual picker */}
      <div style={{ padding: '18px 20px', background: `linear-gradient(135deg, ${C.card}, ${C.raised})`, borderRadius: 14, border: `1px solid ${C.border}`, position: 'relative', overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 }}>Executive Summary</div>
            <input value={title} onChange={e => setTitle(e.target.value)} style={{ fontSize: 22, background: 'transparent', border: 'none', color: C.white, fontFamily: 'Instrument Serif, Georgia, serif', width: '100%' }} />
            <div style={{ fontSize: 12, color: C.muted, marginTop: 6 }}>Generated {new Date().toLocaleDateString()}</div>
          </div>
          <div style={{ width: 260, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: C.muted }}>Main visual</div>
            <select value={mainVisual} onChange={e => setMainVisual(e.target.value)} style={{ padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
              <option value="kpis">KPI Summary</option>
              <option value="distribution">Top Distribution</option>
              <option value="trend">Value Trend</option>
              <option value="pie">Category Pie</option>
            </select>
            <div style={{ fontSize: 12, color: C.dim }}>Pick the visual to highlight in the report header.</div>
          </div>
        </div>
      </div>

      {/* Main visual area */}
      <div>
        {mainVisual === 'kpis' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
            <MetricCard label="Total Records" value={src.rows?.length?.toLocaleString() || '—'} sub="rows in dataset" color={C.cyan} icon="◎" />
            <MetricCard label="Dimensions" value={src.columns?.length || 0} sub="total columns" color={C.violet} icon="▣" />
            <MetricCard label="Data Quality" value={`${completeness}%`} sub={`${totalNulls} nulls`} color={completeness > 90 ? C.emerald : C.amber} icon="◈" />
            <MetricCard label="Numeric Cols" value={numCols.length} sub={`${strCols.length} text`} color={C.sky} icon="⁘" />
          </div>
        )}

        {mainVisual === 'distribution' && topDist[0] && (
          <Card style={{ padding: 18, marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <div className="mono" style={{ fontSize: 13, color: C.white }}>{topDist[0].col}</div>
              <Tag color={C.muted} sm>{topDist[0].data.length} categories</Tag>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={topDist[0].data} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false} />
                <XAxis type="number" tick={{ fill: C.muted, fontSize: 9 }} />
                <YAxis type="category" dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} width={120} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="value" radius={[0,4,4,0]}>
                  {topDist[0].data.map((_, i) => <Cell key={i} fill={C.CHART[i % C.CHART.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
        )}

        {mainVisual === 'trend' && numCols.length > 0 && (
          <Card style={{ padding: 18, marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div className="mono" style={{ fontSize: 13, color: C.white }}>{numCols[0]}</div>
              <Tag color={C.muted} sm>first 40 rows</Tag>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={trendData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <defs>
                  <linearGradient id="execg2" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={C.accent} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={C.accent} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                <XAxis dataKey="i" tick={{ fill: C.muted, fontSize: 9 }} />
                <YAxis tick={{ fill: C.muted, fontSize: 9 }} width={40} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="value" stroke={C.accent} fill="url(#execg2)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        )}

        {mainVisual === 'pie' && topDist[0] && (
          <Card style={{ padding: 18, marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <div className="mono" style={{ fontSize: 13, color: C.white }}>{topDist[0].col}</div>
              <Tag color={C.muted} sm>{topDist[0].data.length} categories</Tag>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Tooltip content={<ChartTooltip />} />
                <Pie data={topDist[0].data} dataKey="value" nameKey="name" outerRadius={80} label>
                  {topDist[0].data.map((_, i) => <Cell key={i} fill={C.CHART[i % C.CHART.length]} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </Card>
        )}
      </div>

      {/* Numeric stats table */}
      {keyStats.length > 0 && (
        <Card style={{ padding: 20 }}>
          <SectionDivider title="Numeric Summary Statistics" />
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginTop: 12 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                {['Column', 'Count', 'Min', 'Q1', 'Median', 'Mean', 'Q3', 'Max', 'Std Dev'].map(h => (
                  <th key={h} style={{ padding: '7px 10px', textAlign: h === 'Column' ? 'left' : 'right', color: C.muted, fontWeight: 600, fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {keyStats.map(s => (
                <tr key={s.col} style={{ borderBottom: `1px solid ${C.border}18` }}
                  onMouseEnter={e => e.currentTarget.style.background = C.raised}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <td style={{ padding: '9px 10px' }}><span className="mono" style={{ fontSize: 11, color: C.text }}>{s.col}</span></td>
                  {[s.count, s.min, s.q1, s.median, s.mean, s.q3, s.max, s.stddev].map((v, i) => (
                    <td key={i} style={{ padding: '9px 10px', textAlign: 'right', color: C.cyan, fontVariantNumeric: 'tabular-nums' }}>{typeof v === 'number' ? v.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORT: Data Quality
// ══════════════════════════════════════════════════════════
function QualityReport({ src }) {
  const totalCells = (src.rows?.length || 0) * (src.columns?.length || 0)
  const totalNulls = src.summary ? Object.values(src.summary).reduce((a,s) => a+(s.nulls||0), 0) : 0
  const completeness = totalCells ? ((totalCells - totalNulls) / totalCells * 100) : 100

  // Duplicate check
  const seen = new Set(); let dupes = 0
  src.rows?.forEach(r => { const k = JSON.stringify(r); if (seen.has(k)) dupes++; else seen.add(k) })

  // Per-column quality
  const colQuality = src.columns?.map(col => {
    const s = src.summary?.[col]
    if (!s) return null
    const nullPct = (s.nulls || 0) / (src.rows?.length || 1) * 100
    const score = Math.round(100 - nullPct - (s.unique === 1 ? 20 : 0))
    return { col, type: s.type, nulls: s.nulls || 0, nullPct, unique: s.unique, score }
  }).filter(Boolean) || []

  const qualityData = colQuality.map(c => ({ name: c.col.length > 12 ? c.col.slice(0,12)+'…' : c.col, score: c.score, nulls: c.nullPct }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10 }}>
        <MetricCard label="Completeness" value={`${completeness.toFixed(1)}%`} sub={`${totalNulls.toLocaleString()} nulls`} color={completeness>90?C.emerald:completeness>70?C.amber:C.rose} icon="◈" />
        <MetricCard label="Duplicate Rows" value={dupes.toLocaleString()} sub={dupes > 0 ? 'should be removed' : 'none found ✓'} color={dupes > 0 ? C.amber : C.emerald} icon="🔁" />
        <MetricCard label="Columns" value={src.columns?.length} sub="total fields" color={C.violet} icon="▣" />
        <MetricCard label="Quality Score" value={`${Math.round(completeness - (dupes > 0 ? 10 : 0))}`} sub="out of 100" color={completeness>85?C.emerald:C.amber} icon="✦" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Card style={{ padding: 20 }}>
          <SectionDivider title="Column Quality Scores" />
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={qualityData} margin={{ top: 10, right: 10, left: 0, bottom: 48 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} angle={-30} textAnchor="end" />
              <YAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 9 }} width={32} />
              <Tooltip content={<ChartTooltip />} />
              <ReferenceLine y={80} stroke={C.emerald} strokeDasharray="4 3" strokeOpacity={0.5} />
              <Bar dataKey="score" name="Quality %" radius={[4,4,0,0]}>
                {qualityData.map((d, i) => <Cell key={i} fill={d.score > 80 ? C.emerald : d.score > 50 ? C.amber : C.rose} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card style={{ padding: 20 }}>
          <SectionDivider title="Null Rate per Column" />
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={qualityData} layout="vertical" margin={{ left: 0, right: 20, top: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fill: C.muted, fontSize: 9 }} tickFormatter={v => `${v}%`} />
              <YAxis type="category" dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} width={88} />
              <Tooltip content={<ChartTooltip />} formatter={v => `${v.toFixed(1)}%`} />
              <Bar dataKey="nulls" name="Null %" radius={[0,4,4,0]}>
                {qualityData.map((d, i) => <Cell key={i} fill={d.nulls > 20 ? C.rose : d.nulls > 5 ? C.amber : C.emerald} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card style={{ padding: 20 }}>
        <SectionDivider title="Column-Level Quality Detail" />
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, marginTop: 12 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.border}` }}>
              {['Column', 'Type', 'Null Count', 'Null Rate', 'Unique Values', 'Quality'].map(h => (
                <th key={h} style={{ padding: '7px 10px', textAlign: 'left', color: C.muted, fontWeight: 600, fontSize: 10, letterSpacing: 0.4, textTransform: 'uppercase' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {colQuality.map(c => (
              <tr key={c.col} style={{ borderBottom: `1px solid ${C.border}18` }}
                onMouseEnter={e => e.currentTarget.style.background = C.raised}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <td style={{ padding: '9px 10px' }}><span className="mono" style={{ fontSize: 11, color: C.text }}>{c.col}</span></td>
                <td style={{ padding: '9px 10px' }}><Tag color={c.type === 'number' ? C.cyan : c.type === 'date' ? C.amber : C.muted} sm>{c.type}</Tag></td>
                <td style={{ padding: '9px 10px', color: c.nulls > 0 ? C.rose : C.muted }}>{c.nulls.toLocaleString()}</td>
                <td style={{ padding: '9px 10px', color: C.muted }}>{c.nullPct.toFixed(1)}%</td>
                <td style={{ padding: '9px 10px', color: C.text }}>{c.unique.toLocaleString()}</td>
                <td style={{ padding: '9px 10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 60, height: 5, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${c.score}%`, background: c.score > 80 ? C.emerald : c.score > 50 ? C.amber : C.rose, borderRadius: 99 }} />
                    </div>
                    <span style={{ fontSize: 11, color: C.muted }}>{c.score}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORT: Distributions
// ══════════════════════════════════════════════════════════
function DistributionsReport({ src }) {
  const strCols = src.columns?.filter(c => src.types?.[c] === 'string') || []
  const numCols = src.columns?.filter(c => src.types?.[c] === 'number') || []

  const catDists = strCols.slice(0, 6).map(col => {
    const counts = {}
    src.rows?.forEach(r => { const v = String(r[col] || '(blank)'); counts[v] = (counts[v] || 0) + 1 })
    const data = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,7).map(([name,value]) => ({ name: name.length>14?name.slice(0,14)+'…':name, value }))
    const total = data.reduce((a,d)=>a+d.value,0)
    return { col, data, total }
  })

  // Histogram data for numeric
  const numHists = numCols.slice(0, 4).map(col => {
    const vals = src.rows?.map(r => Number(r[col])).filter(v => !isNaN(v)) || []
    if (!vals.length) return null
    const mn = Math.min(...vals), mx = Math.max(...vals)
    const bins = 8; const step = (mx-mn)/bins || 1
    const buckets = Array.from({length: bins}, (_,i) => ({ name: (mn+i*step).toFixed(1), value: 0 }))
    vals.forEach(v => { const idx = Math.min(Math.floor((v-mn)/step), bins-1); buckets[idx].value++ })
    return { col, data: buckets }
  }).filter(Boolean)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {catDists.length > 0 && (
        <>
          <SectionDivider title="Categorical Distributions" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {catDists.map(({ col, data, total }) => (
              <Card key={col} style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span className="mono" style={{ fontSize: 12, color: C.white }}>{col}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <Tag color={C.muted} sm>{total.toLocaleString()} rows</Tag>
                    <Tag color={C.violet} sm>{data.length} categories</Tag>
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={170}>
                  <BarChart data={data} layout="vertical" margin={{left:0, right:10, top:0, bottom:0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} horizontal={false}/>
                    <XAxis type="number" tick={{ fill: C.muted, fontSize: 9 }} />
                    <YAxis type="category" dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} width={86} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name="Count" radius={[0,4,4,0]}>
                      {data.map((_,i) => <Cell key={i} fill={C.CHART[i%C.CHART.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            ))}
          </div>
        </>
      )}

      {numHists.length > 0 && (
        <>
          <SectionDivider title="Numeric Distributions (Histograms)" />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {numHists.map(({ col, data }) => (
              <Card key={col} style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span className="mono" style={{ fontSize: 12, color: C.white }}>{col}</span>
                  <Tag color={C.cyan} sm>histogram</Tag>
                </div>
                <ResponsiveContainer width="100%" height={150}>
                  <BarChart data={data} margin={{top:5, right:10, left:0, bottom:20}} barCategoryGap={2}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false}/>
                    <XAxis dataKey="name" tick={{fill:C.muted,fontSize:8}} angle={-30} textAnchor="end"/>
                    <YAxis tick={{fill:C.muted,fontSize:9}} width={32}/>
                    <Tooltip content={<ChartTooltip/>}/>
                    <Bar dataKey="value" name="Frequency" fill={C.accent} radius={[2,2,0,0]} opacity={0.85}/>
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            ))}
          </div>
        </>
      )}

      {catDists.length === 0 && numHists.length === 0 && (
        <EmptyState icon="◉" title="No distributable columns" sub="Upload a dataset with categorical or numeric columns" />
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORT: Correlation Matrix
// ══════════════════════════════════════════════════════════
function CorrelationReport({ src }) {
  const numCols = src.columns?.filter(c => src.types?.[c] === 'number').slice(0, 8) || []

  const matrix = useMemo(() => {
    if (!src.rows || numCols.length < 2) return []
    return numCols.map(colA => ({
      col: colA,
      corrs: numCols.map(colB => ({ col: colB, r: pearsonCorr(src.rows, colA, colB) }))
    }))
  }, [src, numCols])

  const scatterPairs = useMemo(() => {
    const pairs = []
    for (let i = 0; i < Math.min(numCols.length, 3); i++) {
      for (let j = i+1; j < Math.min(numCols.length, 4); j++) {
        const r = pearsonCorr(src.rows || [], numCols[i], numCols[j])
        pairs.push({ colA: numCols[i], colB: numCols[j], r })
      }
    }
    return pairs.sort((a,b) => Math.abs(b.r) - Math.abs(a.r)).slice(0, 4)
  }, [src, numCols])

  if (numCols.length < 2) return (
    <EmptyState icon="◉" title="Need 2+ numeric columns" sub="Load a dataset with multiple numeric columns to view correlations" />
  )

  const corrColor = (r) => {
    if (r > 0.7)  return C.emerald
    if (r > 0.3)  return C.sky
    if (r < -0.7) return C.rose
    if (r < -0.3) return '#fb923c'
    return C.dim
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Heatmap-style matrix */}
      <Card style={{ padding: 20 }}>
        <SectionDivider title="Pearson Correlation Matrix" />
        <div style={{ overflowX: 'auto', marginTop: 12 }}>
          <table style={{ borderCollapse: 'collapse', fontSize: 11 }}>
            <thead>
              <tr>
                <th style={{ width: 100 }} />
                {numCols.map(c => (
                  <th key={c} style={{ padding: '6px 8px', color: C.muted, fontWeight: 600, fontSize: 9, textTransform: 'uppercase', letterSpacing: 0.4, maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map(row => (
                <tr key={row.col}>
                  <td style={{ padding: '4px 8px', color: C.muted, fontSize: 10, whiteSpace: 'nowrap', maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis' }}><span className="mono">{row.col}</span></td>
                  {row.corrs.map(({ col, r }) => (
                    <td key={col} style={{ padding: 3, textAlign: 'center' }}>
                      <div style={{
                        width: 56, height: 32, borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center',
                        background: col === row.col ? C.border : `${corrColor(r)}${Math.round(Math.abs(r) * 140 + 20).toString(16).padStart(2,'0')}`,
                        fontSize: 11, fontWeight: 600, color: Math.abs(r) > 0.5 ? C.white : C.muted,
                        fontVariantNumeric: 'tabular-nums',
                      }}>
                        {col === row.col ? '1.00' : r.toFixed(2)}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
          {[['Strong +', C.emerald], ['Moderate +', C.sky], ['Moderate −', '#fb923c'], ['Strong −', C.rose]].map(([l, c]) => (
            <div key={l} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, color: C.muted }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: c }} />{l}
            </div>
          ))}
        </div>
      </Card>

      {/* Scatter plots for top correlated pairs */}
      <SectionDivider title="Strongest Relationships" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        {scatterPairs.map(({ colA, colB, r }) => {
          const data = src.rows?.slice(0,300).map(row => ({ x: Number(row[colA])||0, y: Number(row[colB])||0 })).filter(p=>!isNaN(p.x)&&!isNaN(p.y))||[]
          const color = corrColor(r)
          return (
            <Card key={`${colA}-${colB}`} style={{ padding: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <div style={{ fontSize: 11, color: C.muted }}>
                  <span className="mono" style={{ color: C.cyan }}>{colA}</span> vs <span className="mono" style={{ color: C.violet }}>{colB}</span>
                </div>
                <div style={{ fontSize: 11, fontWeight: 700, color }}>r = {r.toFixed(3)}</div>
              </div>
              <ResponsiveContainer width="100%" height={160}>
                <ScatterChart margin={{ top:5, right:10, bottom:5, left:0 }}>
                  <CartesianGrid stroke={C.border} strokeDasharray="3 3" />
                  <XAxis dataKey="x" name={colA} tick={{ fill:C.muted, fontSize:9 }} />
                  <YAxis dataKey="y" name={colB} tick={{ fill:C.muted, fontSize:9 }} width={40} />
                  <Tooltip content={<ChartTooltip />} />
                  <Scatter data={data} fill={color} opacity={0.6} />
                </ScatterChart>
              </ResponsiveContainer>
            </Card>
          )
        })}
      </div>
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORT: Trend Analysis
// ══════════════════════════════════════════════════════════
function TrendReport({ src }) {
  const numCols = src.columns?.filter(c => src.types?.[c] === 'number') || []
  const strCols = src.columns?.filter(c => src.types?.[c] !== 'number') || []

  // Aggregate top categorical col vs each numeric
  const aggData = useMemo(() => {
    if (!strCols[0] || !src.rows) return []
    return numCols.slice(0, 3).map(nc => ({
      col: nc,
      data: buildAggregation(src.rows, strCols[0], nc, 'sum').slice(0, 10)
    }))
  }, [src, numCols, strCols])

  // Time-like: index trend for numeric cols
  const trendData = (src.rows || []).slice(0, 50).map((r, i) => {
    const obj = { i }
    numCols.slice(0, 3).forEach(c => { obj[c] = Number(r[c]) || 0 })
    return obj
  })

  if (!numCols.length) return <EmptyState icon="╱" title="No numeric columns" sub="Trend analysis requires numeric data" />

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Multi-series trend */}
      <Card style={{ padding: 20 }}>
        <SectionDivider title="Multi-Series Trend (first 50 rows)" />
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
            <XAxis dataKey="i" tick={{ fill: C.muted, fontSize: 9 }} />
            <YAxis tick={{ fill: C.muted, fontSize: 10 }} width={48} />
            <Tooltip content={<ChartTooltip />} />
            <Legend wrapperStyle={{ fontSize: 11, color: C.muted }} />
            {numCols.slice(0, 4).map((c, i) => (
              <Line key={c} type="monotone" dataKey={c} stroke={C.CHART[i]} strokeWidth={2} dot={false}
                strokeDasharray={i > 0 ? '5 3' : undefined} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* Aggregation comparison */}
      {aggData.length > 0 && strCols[0] && (
        <>
          <SectionDivider title={`Aggregated by "${strCols[0]}"`} />
          <div style={{ display: 'grid', gridTemplateColumns: aggData.length > 1 ? '1fr 1fr' : '1fr', gap: 12 }}>
            {aggData.map(({ col, data }) => (
              <Card key={col} style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span className="mono" style={{ fontSize: 12, color: C.white }}>{col}</span>
                  <Tag color={C.muted} sm>sum by {strCols[0]}</Tag>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <ComposedChart data={data} margin={{ top:5, right:10, left:0, bottom:40 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill:C.muted, fontSize:9 }} angle={-25} textAnchor="end" />
                    <YAxis tick={{ fill:C.muted, fontSize:9 }} width={42} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="value" name={col} fill={C.accent} radius={[4,4,0,0]} opacity={0.85} />
                    <Line type="monotone" dataKey="value" stroke={C.cyan} strokeWidth={2} dot={false} strokeOpacity={0.5} />
                  </ComposedChart>
                </ResponsiveContainer>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  REPORTS VIEW (main)
// ══════════════════════════════════════════════════════════
const REPORT_TABS = [
  { id: 'executive',     label: 'Executive',     icon: '◈', desc: 'High-level overview with KPIs' },
  { id: 'quality',       label: 'Data Quality',  icon: '✦', desc: 'Completeness, nulls, duplicates' },
  { id: 'distributions', label: 'Distributions', icon: '▐', desc: 'Category & numeric histograms' },
  { id: 'correlations',  label: 'Correlations',  icon: '⁘', desc: 'Pearson matrix & scatter plots' },
  { id: 'trends',        label: 'Trends',        icon: '╱', desc: 'Multi-series & aggregated trends' },
]

export function ReportsView({ user, sources }) {
  const [tab, setTab]   = useState('executive')
  const [selId, setSelId] = useState(null)
  const activeSrc = useMemo(() => sources.find(s => s.id === selId) || sources[0], [selId, sources])

  const exportJSON = async () => {
    if (!activeSrc) return
    const data = JSON.stringify({ source: activeSrc.name, columns: activeSrc.columns, rows: activeSrc.rows }, null, 2)
    const a = document.createElement('a'); a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(data); a.download = activeSrc.name + '-report.json'; a.click()
    if (user) await logActivity(user.id, 'export', { name: activeSrc.name, format: 'json' })
  }

  const exportCSV = async () => {
    if (!activeSrc) return
    const csv = [activeSrc.columns.join(','), ...activeSrc.rows.map(r => activeSrc.columns.map(c => JSON.stringify(r[c] || '')).join(','))].join('\n')
    const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv); a.download = activeSrc.name + '-report.csv'; a.click()
    if (user) await logActivity(user.id, 'export', { name: activeSrc.name, format: 'csv' })
  }

  if (!sources.length) return (
    <div style={{ padding: 24 }}>
      <EmptyState icon="◉" title="No data sources connected" sub="Connect a data source first to generate reports" />
    </div>
  )

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle title="Reports" sub="5 professional report templates — executive, quality, distributions, correlations & trends"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn color={C.emerald} sm onClick={exportCSV} disabled={!activeSrc}>↓ CSV</Btn>
            <Btn color={C.cyan}    sm onClick={exportJSON} disabled={!activeSrc}>↓ JSON</Btn>
          </div>
        }
      />

      {/* Source selector */}
      {sources.length > 1 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
          {sources.map(s => (
            <button key={s.id} onClick={() => setSelId(s.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 9, border: `1px solid ${(selId===s.id||(!selId&&activeSrc?.id===s.id)) ? C.amber+'60' : C.border}`, background: (selId===s.id||(!selId&&activeSrc?.id===s.id)) ? C.amber+'18' : 'transparent', color: (selId===s.id||(!selId&&activeSrc?.id===s.id)) ? C.amber : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}>
              <span>{s.icon}</span>{s.name.length > 22 ? s.name.slice(0,22)+'…' : s.name}
            </button>
          ))}
        </div>
      )}

      {/* Report tab selector — card style */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 8, marginBottom: 20 }}>
        {REPORT_TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            style={{ padding: '12px 10px', borderRadius: 12, border: `1px solid ${tab===t.id ? C.amber+'70' : C.border}`, background: tab===t.id ? C.amber+'14' : C.surface, cursor: 'pointer', textAlign: 'center', transition: 'all .15s' }}>
            <div style={{ fontSize: 18, marginBottom: 4, color: tab===t.id ? C.amber : C.dim }}>{t.icon}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: tab===t.id ? C.amber : C.muted, marginBottom: 2 }}>{t.label}</div>
            <div style={{ fontSize: 9, color: C.dim, lineHeight: 1.3 }}>{t.desc}</div>
          </button>
        ))}
      </div>

      {activeSrc && (() => {
        if (!activeSrc.rows?.length) return (
          <Card style={{ padding: 32, textAlign: 'center' }}>
            <div style={{ fontSize: 28, marginBottom: 12, opacity: 0.3 }}>◉</div>
            <div style={{ fontSize: 14, color: C.muted }}>This source has no row data loaded.</div>
            <div style={{ fontSize: 12, color: C.dim, marginTop: 4 }}>Re-upload the file in Data Sources to populate reports.</div>
          </Card>
        )
        if (tab === 'executive')     return <ExecutiveReport     src={activeSrc} />
        if (tab === 'quality')       return <QualityReport       src={activeSrc} />
        if (tab === 'distributions') return <DistributionsReport src={activeSrc} />
        if (tab === 'correlations')  return <CorrelationReport   src={activeSrc} />
        if (tab === 'trends')        return <TrendReport         src={activeSrc} />
      })()}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
//  SETTINGS VIEW
// ══════════════════════════════════════════════════════════
export function SettingsView({ user, sources, setSources }) {
  const role = ROLES[user.role]
  // Appearance settings (persisted)
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('dm_theme') || 'dark' } catch (e) { return 'dark' }
  })
  const [font, setFont] = useState(() => {
    try { return localStorage.getItem('dm_font') || 'geist' } catch (e) { return 'geist' }
  })
  const [scale, setScale] = useState(() => {
    try { return localStorage.getItem('dm_scale') || '14' } catch (e) { return '14' }
  })

  // Apply appearance changes
  const applyAppearance = (t, f, s) => {
    try {
      localStorage.setItem('dm_theme', t)
      localStorage.setItem('dm_font', f)
      localStorage.setItem('dm_scale', s)
    } catch (e) {}
    document.body.style.background = t === 'dark' ? C.bg : '#f7fafc'
    document.body.style.color = t === 'dark' ? C.text : '#0f172a'
    document.body.style.fontFamily = f === 'serif' ? 'Instrument Serif, Georgia, serif' : f === 'mono' ? 'Geist Mono, monospace' : 'Geist, system-ui, sans-serif'
    document.documentElement.style.fontSize = `${s}px`
  }

  useEffect(() => { applyAppearance(theme, font, scale) }, [])
  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle title="Settings" />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card style={{ padding: 20 }}>
          <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 16 }}>Account</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', background: C.surface, borderRadius: 12, border: `1px solid ${C.border}` }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: role?.color+'18', border:`1px solid ${role?.color}28`, display:'flex', alignItems:'center', justifyContent:'center', fontSize: 14, fontWeight: 700, color: role?.color }}>{user.avatar}</div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 600, color: C.white }}>{user.name}</div>
              <div style={{ fontSize: 11, color: C.muted }}>{user.email}</div>
              <Tag color={role?.color} sm>{role?.label}</Tag>
            </div>
          </div>
        </Card>
        <Card style={{ padding: 20, gridColumn: '1 / -1' }}>
          <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 12 }}>Appearance</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: 10, alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Theme</div>
              <select value={theme} onChange={e => setTheme(e.target.value)} style={{ width: '100%', padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
                <option value="dark">Dark</option>
                <option value="light">Light</option>
              </select>
            </div>
            <div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Font</div>
              <select value={font} onChange={e => setFont(e.target.value)} style={{ width: '100%', padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
                <option value="geist">Sans (default)</option>
                <option value="serif">Serif</option>
                <option value="mono">Mono</option>
              </select>
            </div>
            <div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Text size</div>
              <select value={scale} onChange={e => setScale(e.target.value)} style={{ width: '100%', padding: '8px 10px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 8, color: C.text }}>
                <option value="13">13px</option>
                <option value="14">14px (default)</option>
                <option value="15">15px</option>
                <option value="16">16px</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
            <Btn color={C.emerald} onClick={() => applyAppearance(theme, font, scale)}>Apply</Btn>
            <Btn outline onClick={() => { setTheme('dark'); setFont('geist'); setScale('14'); applyAppearance('dark', 'geist', '14') }}>Reset</Btn>
          </div>
          <div style={{ fontSize: 12, color: C.dim, marginTop: 10 }}>Appearance preferences are stored locally in your browser.</div>
        </Card>
        <Card style={{ padding: 20 }}>
          <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 16 }}>Data Management</div>
          <div style={{ marginBottom: 10, padding: '12px 14px', background: C.surface, borderRadius: 10, border: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: C.white }}>Connected Sources</div>
              <div style={{ fontSize: 11, color: C.muted }}>{sources.length} source{sources.length !== 1 ? 's' : ''} loaded</div>
            </div>
            <Btn sm color={C.rose} outline onClick={() => setSources([])}>Clear All</Btn>
          </div>
          {sources.map(s => (
            <div key={s.id} style={{ padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${C.border}`, marginBottom: 6, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <span>{s.icon}</span>
                <span style={{ fontSize: 12, color: C.text }}>{s.name}</span>
                <Tag color={C.muted} sm>{s.rows?.length?.toLocaleString() || 0} rows</Tag>
              </div>
              <Btn sm color={C.rose} outline onClick={() => setSources(p => p.filter(x => x.id !== s.id))}>✕</Btn>
            </div>
          ))}
        </Card>
      </div>
    </div>
  )
}
