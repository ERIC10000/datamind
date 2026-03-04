import { useState, useMemo, useEffect } from 'react'
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area,
  PieChart, Pie, Cell, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, ComposedChart,
  FunnelChart, Funnel, LabelList, ReferenceLine,
} from 'recharts'
import { C } from '../lib/constants'
import { buildAggregation, buildTimeSeries } from '../lib/dataEngine'
import { saveVisualization, logActivity } from '../lib/supabase'
import { Card, Btn, Input, Select, Label, SectionTitle, EmptyState, ChartTooltip } from '../components/UI'

const CHART_TYPES = [
  { id: 'bar',       label: 'Bar',        icon: '▦', group: 'Comparison' },
  { id: 'hbar',      label: 'Horiz. Bar', icon: '▬', group: 'Comparison' },
  { id: 'line',      label: 'Line',       icon: '╱', group: 'Trend' },
  { id: 'area',      label: 'Area',       icon: '▲', group: 'Trend' },
  { id: 'composed',  label: 'Bar+Line',   icon: '⊞', group: 'Trend' },
  { id: 'pie',       label: 'Pie',        icon: '◔', group: 'Composition' },
  { id: 'donut',     label: 'Donut',      icon: '◎', group: 'Composition' },
  { id: 'funnel',    label: 'Funnel',     icon: '▽', group: 'Composition' },
  { id: 'scatter',   label: 'Scatter',    icon: '⁘', group: 'Distribution' },
  { id: 'histogram', label: 'Histogram',  icon: '▐', group: 'Distribution' },
  { id: 'radar',     label: 'Radar',      icon: '✦', group: 'Comparison' },
  { id: 'waterfall', label: 'Waterfall',  icon: '⬦', group: 'Comparison' },
]

const SCHEMES = [
  C.CHART,
  ['#22d3ee','#6366f1','#10b981','#f59e0b','#f43f5e','#a78bfa'],
  ['#f43f5e','#fb923c','#fbbf24','#a3e635','#34d399','#38bdf8'],
  ['#818cf8','#c084fc','#f472b6','#fb7185','#fda4af','#fecdd3'],
  ['#34d399','#10b981','#059669','#047857','#065f46','#064e3b'],
]

function buildHistogram(rows, col, bins = 10) {
  const vals = rows.map(r => Number(r[col])).filter(v => !isNaN(v))
  if (!vals.length) return []
  const mn = Math.min(...vals), mx = Math.max(...vals)
  const step = (mx - mn) / bins || 1
  const buckets = Array.from({ length: bins }, (_, i) => ({
    name: `${(mn + i * step).toFixed(1)}`,
    value: 0,
  }))
  vals.forEach(v => {
    const idx = Math.min(Math.floor((v - mn) / step), bins - 1)
    buckets[idx].value++
  })
  return buckets
}

function buildWaterfall(data) {
  let running = 0
  return data.slice(0, 12).map(d => {
    const base = running
    running += d.value
    return { ...d, base, delta: d.value, positive: d.value >= 0 }
  })
}

export default function VisualizeView({ user, sources }) {
  const [selId, setSelId]               = useState(null)
  const [chartType, setChartType]       = useState('bar')
  const [xCol, setXCol]                 = useState('')
  const [yCol, setYCol]                 = useState('')
  const [yCol2, setYCol2]               = useState('')
  const [aggType, setAggType]           = useState('sum')
  const [colorScheme, setColorScheme]   = useState(0)
  const [savedCharts, setSavedCharts]   = useState([])
  const [chartTitle, setChartTitle]     = useState('')
  const [histBins, setHistBins]         = useState(10)
  const [showGrid, setShowGrid]         = useState(true)
  const [showLegend, setShowLegend]     = useState(true)
  const [chartGroup, setChartGroup]     = useState('all')

  const source   = useMemo(() => sources.find(s => s.id === selId) || sources[0] || null, [selId, sources])
  const numCols  = useMemo(() => source?.columns?.filter(c => source.types?.[c] === 'number') || [], [source])
  const strCols  = useMemo(() => source?.columns?.filter(c => source.types?.[c] !== 'number') || [], [source])
  const dateCols = useMemo(() => source?.columns?.filter(c => source.types?.[c] === 'date') || [], [source])

  useEffect(() => {
    if (source) {
      setXCol(strCols[0] || dateCols[0] || source.columns?.[0] || '')
      setYCol(numCols[0] || '')
      setYCol2(numCols[1] || '')
    }
  }, [source?.id])

  const chartData = useMemo(() => {
    if (!source?.rows) return []
    if (chartType === 'histogram') return yCol ? buildHistogram(source.rows, yCol, histBins) : []
    if (!xCol || !yCol) return []
    return source.types?.[xCol] === 'date'
      ? buildTimeSeries(source.rows, xCol, yCol)
      : buildAggregation(source.rows, xCol, yCol, aggType)
  }, [source, xCol, yCol, aggType, chartType, histBins])

  const chartData2 = useMemo(() => {
    if (!yCol2 || !source?.rows || !xCol) return []
    return source.types?.[xCol] === 'date'
      ? buildTimeSeries(source.rows, xCol, yCol2)
      : buildAggregation(source.rows, xCol, yCol2, aggType)
  }, [source, xCol, yCol2, aggType])

  const mergedData = useMemo(() => {
    if (!yCol2 || !chartData2.length) return chartData
    return chartData.map((d, i) => ({ ...d, [yCol2]: chartData2[i]?.value || 0 }))
  }, [chartData, chartData2, yCol2])

  const colors = SCHEMES[colorScheme % SCHEMES.length]

  const gridEl   = showGrid ? <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} /> : null
  const legendEl = showLegend ? <Legend wrapperStyle={{ fontSize: 11, color: C.muted, paddingTop: 8 }} /> : null
  const axisX    = <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 10 }} angle={-25} textAnchor="end" interval="preserveStartEnd" />
  const axisY    = <YAxis tick={{ fill: C.muted, fontSize: 10 }} width={52} />
  const tip      = <Tooltip content={<ChartTooltip />} />
  const cp       = { data: mergedData, margin: { top: 10, right: 20, left: 0, bottom: 48 } }
  const H        = 320

  const renderChart = () => {
    if (!chartData.length) return <EmptyState icon="◆" title="No data to display" sub="Select columns to build a chart" />

    if (chartType === 'bar') return (
      <ResponsiveContainer width="100%" height={H}>
        <BarChart {...cp}>{gridEl}{axisX}{axisY}{tip}{legendEl}
          <Bar dataKey="value" name={yCol} fill={colors[0]} radius={[4,4,0,0]} />
          {yCol2 && <Bar dataKey={yCol2} name={yCol2} fill={colors[1]} radius={[4,4,0,0]} />}
        </BarChart>
      </ResponsiveContainer>
    )

    if (chartType === 'hbar') {
      const hd = [...chartData].sort((a,b) => b.value - a.value)
      return (
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={hd} layout="vertical" margin={{ top:10, right:20, left:60, bottom:10 }}>
            {gridEl}
            <XAxis type="number" tick={{ fill: C.muted, fontSize: 10 }} />
            <YAxis type="category" dataKey="name" tick={{ fill: C.muted, fontSize: 10 }} width={64} />
            {tip}{legendEl}
            <Bar dataKey="value" name={yCol} radius={[0,4,4,0]}>
              {hd.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'line') return (
      <ResponsiveContainer width="100%" height={H}>
        <LineChart {...cp}>{gridEl}{axisX}{axisY}{tip}{legendEl}
          <Line type="monotone" dataKey="value" name={yCol} stroke={colors[0]} strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
          {yCol2 && <Line type="monotone" dataKey={yCol2} name={yCol2} stroke={colors[1]} strokeWidth={2} dot={false} strokeDasharray="5 3" />}
        </LineChart>
      </ResponsiveContainer>
    )

    if (chartType === 'area') return (
      <ResponsiveContainer width="100%" height={H}>
        <AreaChart {...cp}>
          <defs>
            <linearGradient id="ag1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors[0]} stopOpacity={0.4} />
              <stop offset="100%" stopColor={colors[0]} stopOpacity={0.02} />
            </linearGradient>
            {yCol2 && <linearGradient id="ag2" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={colors[1]} stopOpacity={0.3} />
              <stop offset="100%" stopColor={colors[1]} stopOpacity={0.02} />
            </linearGradient>}
          </defs>
          {gridEl}{axisX}{axisY}{tip}{legendEl}
          <Area type="monotone" dataKey="value" name={yCol} stroke={colors[0]} fill="url(#ag1)" strokeWidth={2.5} />
          {yCol2 && <Area type="monotone" dataKey={yCol2} name={yCol2} stroke={colors[1]} fill="url(#ag2)" strokeWidth={2} />}
        </AreaChart>
      </ResponsiveContainer>
    )

    if (chartType === 'composed') return (
      <ResponsiveContainer width="100%" height={H}>
        <ComposedChart {...cp}>{gridEl}{axisX}{axisY}{tip}{legendEl}
          <Bar dataKey="value" name={yCol} fill={colors[0]} radius={[3,3,0,0]} opacity={0.85} />
          {yCol2 && <Line type="monotone" dataKey={yCol2} name={yCol2} stroke={colors[1]} strokeWidth={2.5} dot={false} />}
        </ComposedChart>
      </ResponsiveContainer>
    )

    if (chartType === 'pie') {
      const sd = chartData.slice(0, 8)
      return (
        <ResponsiveContainer width="100%" height={H + 40}>
          <PieChart>
            <Pie data={sd} dataKey="value" nameKey="name" cx="50%" cy="46%" outerRadius={130}
              label={({ name, percent }) => percent > 0.04 ? `${(percent * 100).toFixed(0)}%` : ''} labelLine={{ stroke: C.muted }}>
              {sd.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
            </Pie>
            {tip}{legendEl}
          </PieChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'donut') {
      const sd = chartData.slice(0, 8)
      return (
        <ResponsiveContainer width="100%" height={H + 40}>
          <PieChart>
            <Pie data={sd} dataKey="value" nameKey="name" cx="50%" cy="46%"
              innerRadius={85} outerRadius={130} paddingAngle={2}
              label={({ percent }) => percent > 0.05 ? `${(percent * 100).toFixed(0)}%` : ''}>
              {sd.map((_, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
            </Pie>
            {tip}{legendEl}
          </PieChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'funnel') {
      const fd = chartData.slice(0, 7).map((d, i) => ({ ...d, fill: colors[i % colors.length] }))
      return (
        <ResponsiveContainer width="100%" height={H + 40}>
          <FunnelChart margin={{ top:20, right:20, bottom:20, left:20 }}>
            {tip}
            <Funnel dataKey="value" data={fd} isAnimationActive>
              <LabelList position="center" fill={C.white} fontSize={11} fontWeight={600} />
            </Funnel>
          </FunnelChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'scatter') {
      const sd = source.rows?.slice(0, 400)
        .map(r => ({ x: Number(r[xCol]) || 0, y: Number(r[yCol]) || 0 }))
        .filter(p => !isNaN(p.x) && !isNaN(p.y)) || []
      return (
        <ResponsiveContainer width="100%" height={H}>
          <ScatterChart margin={{ top:10, right:20, left:0, bottom:10 }}>
            {gridEl}
            <XAxis dataKey="x" name={xCol} tick={{ fill: C.muted, fontSize: 10 }} />
            <YAxis dataKey="y" name={yCol} tick={{ fill: C.muted, fontSize: 10 }} width={50} />
            {tip}
            <Scatter name="points" data={sd} fill={colors[0]} opacity={0.65} />
          </ScatterChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'histogram') {
      const hd = buildHistogram(source.rows, yCol, histBins)
      return (
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={hd} margin={{ top:10, right:20, left:0, bottom:48 }} barCategoryGap={2}>
            {gridEl}
            <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} angle={-30} textAnchor="end" />
            <YAxis tick={{ fill: C.muted, fontSize: 10 }} width={40} />
            {tip}
            <Bar dataKey="value" name="Frequency" fill={colors[0]} radius={[2,2,0,0]}>
              {hd.map((_, i) => <Cell key={i} fill={`${colors[0]}${Math.round(80 + (i / hd.length) * 175).toString(16).padStart(2,'0')}`} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'radar') {
      const rd = chartData.slice(0,10).map(d => ({
        subject: d.name, [yCol]: d.value,
        ...(yCol2 ? { [yCol2]: chartData2.find(x => x.name === d.name)?.value || 0 } : {})
      }))
      return (
        <ResponsiveContainer width="100%" height={H + 40}>
          <RadarChart data={rd} margin={{ top:20, right:30, bottom:20, left:30 }}>
            <PolarGrid stroke={C.border} />
            <PolarAngleAxis dataKey="subject" tick={{ fill: C.muted, fontSize: 10 }} />
            <PolarRadiusAxis tick={{ fill: C.dim, fontSize: 9 }} />
            <Radar name={yCol} dataKey={yCol} stroke={colors[0]} fill={colors[0]} fillOpacity={0.25} strokeWidth={2} />
            {yCol2 && <Radar name={yCol2} dataKey={yCol2} stroke={colors[1]} fill={colors[1]} fillOpacity={0.15} strokeWidth={2} strokeDasharray="5 3" />}
            {legendEl}{tip}
          </RadarChart>
        </ResponsiveContainer>
      )
    }

    if (chartType === 'waterfall') {
      const wf = buildWaterfall(chartData)
      return (
        <ResponsiveContainer width="100%" height={H}>
          <BarChart data={wf} margin={{ top:10, right:20, left:0, bottom:48 }}>
            {gridEl}{axisX}
            <YAxis tick={{ fill: C.muted, fontSize: 10 }} width={52} />
            {tip}
            <Bar dataKey="base" fill="transparent" stackId="wf" />
            <Bar dataKey="delta" stackId="wf" radius={[3,3,0,0]}>
              {wf.map((d, i) => <Cell key={i} fill={d.positive ? C.emerald : C.rose} />)}
            </Bar>
            <ReferenceLine y={0} stroke={C.border} strokeWidth={1.5} />
          </BarChart>
        </ResponsiveContainer>
      )
    }

    return null
  }

  const saveChart = async () => {
    if (!chartData.length) return
    const chart = {
      id: Date.now(),
      title: chartTitle || `${chartType} — ${yCol} by ${xCol}`,
      chartType, xCol, yCol, yCol2, aggType,
      sourceId: source?.id, sourceName: source?.name,
      data: mergedData, colors, savedAt: new Date().toLocaleTimeString(),
    }
    setSavedCharts(prev => [...prev, chart])
    setChartTitle('')
    if (user) {
      await saveVisualization(user.id, { name: chart.title, chartType: chart.chartType, config: { xCol, yCol, yCol2, aggType }, sourceId: source?.supabaseId })
      await logActivity(user.id, 'create_viz', { title: chart.title, chartType })
    }
  }

  if (!sources.length) return (
    <div style={{ padding: 24 }}>
      <EmptyState icon="◆" title="No data sources connected" sub="Go to Data Sources to upload a file or connect a database" />
    </div>
  )

  const groups = ['all', ...new Set(CHART_TYPES.map(c => c.group))]
  const visibleTypes = chartGroup === 'all' ? CHART_TYPES : CHART_TYPES.filter(c => c.group === chartGroup)

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle title="Visualize" sub="12 chart types — build, customize & save" />

      {sources.length > 1 && (
        <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
          {sources.map(s => (
            <button key={s.id} onClick={() => setSelId(s.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 9, border: `1px solid ${(selId === s.id || (!selId && source?.id === s.id)) ? C.violet + '60' : C.border}`, background: (selId === s.id || (!selId && source?.id === s.id)) ? C.violet + '18' : 'transparent', color: (selId === s.id || (!selId && source?.id === s.id)) ? C.violet : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}>
              <span style={{ fontSize: 14 }}>{s.icon}</span>{s.name.length > 20 ? s.name.slice(0, 20) + '…' : s.name}
            </button>
          ))}
        </div>
      )}

      {source && (
        <div style={{ display: 'grid', gridTemplateColumns: '290px 1fr', gap: 16 }}>

          {/* ── Left: Controls ────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

            <Card style={{ padding: 16 }}>
              <div className="serif" style={{ fontSize: 14, color: C.white, marginBottom: 10 }}>Chart Type</div>
              <div style={{ display: 'flex', gap: 4, marginBottom: 10, flexWrap: 'wrap' }}>
                {groups.map(g => (
                  <button key={g} onClick={() => setChartGroup(g)}
                    style={{ padding: '3px 9px', borderRadius: 6, border: `1px solid ${chartGroup === g ? C.violet + '60' : C.border}`, background: chartGroup === g ? C.violet + '18' : 'transparent', color: chartGroup === g ? C.violet : C.muted, fontSize: 9, fontWeight: 700, cursor: 'pointer', textTransform: 'capitalize' }}>
                    {g}
                  </button>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 5 }}>
                {visibleTypes.map(ct => (
                  <button key={ct.id} onClick={() => setChartType(ct.id)}
                    style={{ padding: '9px 4px', borderRadius: 9, border: `1px solid ${chartType === ct.id ? C.violet + '70' : C.border}`, background: chartType === ct.id ? C.violet + '1a' : 'transparent', cursor: 'pointer', color: chartType === ct.id ? C.violet : C.muted, fontSize: 9, fontWeight: 700, textAlign: 'center', transition: 'all .12s' }}>
                    <div style={{ fontSize: 17, marginBottom: 3 }}>{ct.icon}</div>{ct.label}
                  </button>
                ))}
              </div>
            </Card>

            <Card style={{ padding: 16 }}>
              <div className="serif" style={{ fontSize: 14, color: C.white, marginBottom: 12 }}>Data Mapping</div>
              {chartType !== 'histogram' && (
                <div style={{ marginBottom: 10 }}>
                  <Label>X Axis / Category</Label>
                  <Select value={xCol} onChange={setXCol}>
                    <option value="">— select —</option>
                    {source.columns?.map(c => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
              )}
              <div style={{ marginBottom: 10 }}>
                <Label>{chartType === 'histogram' ? 'Column (distribution)' : 'Y Axis / Value'}</Label>
                <Select value={yCol} onChange={setYCol}>
                  <option value="">— select —</option>
                  {source.columns?.map(c => <option key={c} value={c}>{c}</option>)}
                </Select>
              </div>
              {['bar','line','area','composed','radar'].includes(chartType) && (
                <div style={{ marginBottom: 10 }}>
                  <Label>Y Axis 2 (optional)</Label>
                  <Select value={yCol2} onChange={setYCol2}>
                    <option value="">— none —</option>
                    {numCols.map(c => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
              )}
              {['bar','hbar','line','area','composed','waterfall'].includes(chartType) && source.types?.[xCol] !== 'date' && (
                <div style={{ marginBottom: 4 }}>
                  <Label>Aggregation</Label>
                  <Select value={aggType} onChange={setAggType}>
                    <option value="sum">Sum</option>
                    <option value="avg">Average</option>
                  </Select>
                </div>
              )}
              {chartType === 'histogram' && (
                <div style={{ marginTop: 8 }}>
                  <Label>Bins: {histBins}</Label>
                  <input type="range" min={4} max={30} value={histBins} onChange={e => setHistBins(Number(e.target.value))}
                    style={{ width: '100%', accentColor: C.violet, cursor: 'pointer', marginTop: 4 }} />
                </div>
              )}
            </Card>

            <Card style={{ padding: 16 }}>
              <div className="serif" style={{ fontSize: 14, color: C.white, marginBottom: 10 }}>Appearance</div>
              <Label>Color Palette</Label>
              <div style={{ display: 'flex', gap: 5, marginBottom: 12, flexWrap: 'wrap' }}>
                {SCHEMES.map((scheme, i) => (
                  <button key={i} onClick={() => setColorScheme(i)}
                    style={{ display: 'flex', gap: 2, padding: 4, borderRadius: 8, border: `2px solid ${colorScheme === i ? C.white : C.border}`, cursor: 'pointer', background: 'transparent' }}>
                    {scheme.slice(0, 5).map((c, j) => <div key={j} style={{ width: 9, height: 9, borderRadius: 2, background: c }} />)}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: C.muted, cursor: 'pointer' }}>
                  <input type="checkbox" checked={showGrid} onChange={e => setShowGrid(e.target.checked)} style={{ accentColor: C.violet }} />
                  Grid
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: C.muted, cursor: 'pointer' }}>
                  <input type="checkbox" checked={showLegend} onChange={e => setShowLegend(e.target.checked)} style={{ accentColor: C.violet }} />
                  Legend
                </label>
              </div>
              <Label>Chart Title</Label>
              <Input value={chartTitle} onChange={setChartTitle} placeholder={`${CHART_TYPES.find(c=>c.id===chartType)?.label} — ${yCol || 'metric'}`} />
            </Card>

            <Btn full color={C.violet} onClick={saveChart} disabled={!chartData.length}>◆ Save Chart</Btn>
          </div>

          {/* ── Right: Chart + Gallery ─────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Card style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                  <div className="serif" style={{ fontSize: 17, color: C.white }}>
                    {chartTitle || CHART_TYPES.find(c => c.id === chartType)?.label + ' Chart'}
                  </div>
                  {chartData.length > 0 && (
                    <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>
                      {chartData.length} data points · {source.name}
                    </div>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: 320 }}>
                  {CHART_TYPES.slice(0, 6).map(ct => (
                    <button key={ct.id} onClick={() => setChartType(ct.id)}
                      style={{ padding: '4px 8px', borderRadius: 7, border: `1px solid ${chartType === ct.id ? C.violet + '60' : C.border}`, background: chartType === ct.id ? C.violet + '18' : 'transparent', color: chartType === ct.id ? C.violet : C.muted, fontSize: 10, cursor: 'pointer' }}>
                      {ct.icon} {ct.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ minHeight: 340 }}>
                {(chartType === 'histogram' ? !!yCol : (!!xCol && !!yCol))
                  ? renderChart()
                  : <EmptyState icon="◆" title="Select columns to build chart" sub="Use the Data Mapping panel on the left" />}
              </div>
            </Card>

            {savedCharts.length > 0 && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="serif" style={{ fontSize: 15, color: C.white }}>Saved Charts ({savedCharts.length})</div>
                  <button onClick={() => setSavedCharts([])} style={{ fontSize: 11, color: C.muted, background: 'none', border: 'none', cursor: 'pointer' }}>Clear all</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  {savedCharts.map(sc => (
                    <Card key={sc.id} style={{ padding: 16 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{sc.title}</div>
                          <div style={{ fontSize: 10, color: C.muted }}>{sc.chartType} · {sc.sourceName} · {sc.savedAt}</div>
                        </div>
                        <Btn sm color={C.rose} outline onClick={() => setSavedCharts(p => p.filter(c => c.id !== sc.id))}>✕</Btn>
                      </div>
                      <ResponsiveContainer width="100%" height={150}>
                        {sc.chartType === 'pie' || sc.chartType === 'donut'
                          ? <PieChart><Pie data={sc.data.slice(0,6)} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={55} innerRadius={sc.chartType === 'donut' ? 28 : 0}>{sc.data.slice(0,6).map((_,i) => <Cell key={i} fill={sc.colors[i%sc.colors.length]}/>)}</Pie><Tooltip content={<ChartTooltip/>}/></PieChart>
                          : <BarChart data={sc.data.slice(0,12)} margin={{top:4,right:4,left:0,bottom:16}}><CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false}/><XAxis dataKey="name" tick={{fill:C.muted,fontSize:8}} angle={-20} textAnchor="end"/><YAxis tick={{fill:C.muted,fontSize:8}} width={32}/><Tooltip content={<ChartTooltip/>}/><Bar dataKey="value" radius={[2,2,0,0]}>{sc.data.slice(0,12).map((_,i) => <Cell key={i} fill={sc.colors[i%sc.colors.length]}/>)}</Bar></BarChart>
                        }
                      </ResponsiveContainer>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
