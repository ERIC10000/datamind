import { useState, useMemo, useCallback, useEffect } from 'react'
import { C } from '../lib/constants'
import { detectTypes, summarizeDataset } from '../lib/dataEngine'
import { Card, Btn, Input, Select, Label, SectionTitle, Tag, EmptyState } from '../components/UI'

// ── Helper: apply all operations to rows ─────────────────
function applyOps(rows, columns, ops) {
  let r = rows.map(row => ({ ...row }))
  for (const op of ops) {
    if (op.type === 'drop_col') {
      r = r.map(row => { const n = { ...row }; delete n[op.col]; return n })
    } else if (op.type === 'rename_col') {
      r = r.map(row => { const n = { ...row }; n[op.newName] = n[op.col]; delete n[op.col]; return n })
    } else if (op.type === 'fill_nulls') {
      r = r.map(row => ({ ...row, [op.col]: (row[op.col] === '' || row[op.col] === null || row[op.col] === undefined) ? op.value : row[op.col] }))
    } else if (op.type === 'drop_nulls') {
      r = r.filter(row => row[op.col] !== '' && row[op.col] !== null && row[op.col] !== undefined)
    } else if (op.type === 'trim') {
      r = r.map(row => ({ ...row, [op.col]: typeof row[op.col] === 'string' ? row[op.col].trim() : row[op.col] }))
    } else if (op.type === 'uppercase') {
      r = r.map(row => ({ ...row, [op.col]: typeof row[op.col] === 'string' ? row[op.col].toUpperCase() : row[op.col] }))
    } else if (op.type === 'lowercase') {
      r = r.map(row => ({ ...row, [op.col]: typeof row[op.col] === 'string' ? row[op.col].toLowerCase() : row[op.col] }))
    } else if (op.type === 'drop_duplicates') {
      const seen = new Set()
      r = r.filter(row => { const k = JSON.stringify(row); if (seen.has(k)) return false; seen.add(k); return true })
    } else if (op.type === 'cast_number') {
      r = r.map(row => ({ ...row, [op.col]: isNaN(Number(row[op.col])) ? row[op.col] : Number(row[op.col]) }))
    } else if (op.type === 'cast_string') {
      r = r.map(row => ({ ...row, [op.col]: String(row[op.col] ?? '') }))
    } else if (op.type === 'replace') {
      r = r.map(row => ({ ...row, [op.col]: typeof row[op.col] === 'string' ? row[op.col].replaceAll(op.find, op.replace) : row[op.col] }))
    } else if (op.type === 'filter_rows') {
      r = r.filter(row => {
        const v = String(row[op.col] ?? '')
        if (op.cond === 'equals')      return v === op.value
        if (op.cond === 'not_equals')  return v !== op.value
        if (op.cond === 'contains')    return v.toLowerCase().includes(op.value.toLowerCase())
        if (op.cond === 'gt')          return Number(v) > Number(op.value)
        if (op.cond === 'lt')          return Number(v) < Number(op.value)
        if (op.cond === 'not_empty')   return v !== '' && v !== 'null' && v !== 'undefined'
        if (op.cond === 'is_empty')    return v === '' || v === 'null' || v === 'undefined'
        return true
      })
    } else if (op.type === 'clip') {
      r = r.map(row => {
        const v = Number(row[op.col])
        if (isNaN(v)) return row
        const clipped = Math.max(Number(op.min ?? -Infinity), Math.min(Number(op.max ?? Infinity), v))
        return { ...row, [op.col]: clipped }
      })
    }
  }
  return r
}

const OP_LABELS = {
  drop_col: '🗑 Drop column', rename_col: '✏️ Rename column', fill_nulls: '⬛ Fill nulls',
  drop_nulls: '🚫 Drop null rows', trim: '✂️ Trim whitespace', uppercase: '🔠 Uppercase',
  lowercase: '🔡 Lowercase', drop_duplicates: '🔁 Drop duplicates', cast_number: '🔢 Cast to number',
  cast_string: '🔤 Cast to string', replace: '🔄 Find & replace', filter_rows: '🔍 Filter rows', clip: '📏 Clip values',
}

export default function CleanView({ sources, setSources, user }) {
  const [selId, setSelId] = useState(null)
  const source = useMemo(() => sources.find(s => s.id === selId) || sources[0] || null, [selId, sources])
  const [ops, setOps] = useState([])
  const [addOp, setAddOp] = useState({ type: 'trim', col: '', value: '', newName: '', find: '', replace: '', cond: 'contains', min: '', max: '' })
  const [preview, setPreview] = useState(false)
  const [applied, setApplied] = useState(false)

  // Connectors for external cleaning tools (visible to data engineers)
  const connKey = `clean_connectors_${user?.id || 'anon'}`
  const [connectors, setConnectors] = useState([])
  const [connForm, setConnForm] = useState({ name: '', tool: 'openrefine', endpoint: '', apiKey: '' })

  useEffect(() => {
    try {
      const raw = localStorage.getItem(connKey)
      if (raw) setConnectors(JSON.parse(raw))
    } catch (e) { console.warn('load connectors', e) }
  }, [connKey])

  const saveConnectors = (next) => {
    setConnectors(next)
    try { localStorage.setItem(connKey, JSON.stringify(next)) } catch (e) { }
  }

  const addConnector = () => {
    if (!connForm.name || !connForm.tool || !connForm.endpoint) return
    const next = [{ id: Date.now().toString(), ...connForm, enabled: true }, ...connectors]
    saveConnectors(next)
    setConnForm({ name: '', tool: 'openrefine', endpoint: '', apiKey: '' })
  }

  const removeConnector = (id) => saveConnectors(connectors.filter(c => c.id !== id))
  const toggleConnector = (id) => saveConnectors(connectors.map(c => c.id === id ? { ...c, enabled: !c.enabled } : c))

  const testConnector = async (c) => {
    if (!c.endpoint) return alert('No endpoint configured')
    try {
      const sample = (source?.rows || []).slice(0, 5)
      const res = await fetch(c.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': c.apiKey || '' }, body: JSON.stringify({ name: source?.name, sample }) })
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
      alert('Test successful')
    } catch (e) {
      alert('Test failed: ' + (e.message || e))
    }
  }

  const currentCols = useMemo(() => {
    if (!source) return []
    let cols = [...(source.columns || [])]
    for (const op of ops) {
      if (op.type === 'drop_col') cols = cols.filter(c => c !== op.col)
      if (op.type === 'rename_col') cols = cols.map(c => c === op.col ? op.newName : c)
    }
    return cols
  }, [source, ops])

  const previewRows = useMemo(() => {
    if (!source?.rows || !preview) return []
    return applyOps(source.rows.slice(0, 5), source.columns, ops)
  }, [source, ops, preview])

  const issues = useMemo(() => {
    if (!source) return []
    const list = []
    source.columns?.forEach(col => {
      const s = source.summary?.[col]
      if (!s) return
      if (s.nulls > 0) list.push({ col, issue: `${s.nulls} null values`, severity: s.nulls > source.rows.length * 0.2 ? 'high' : 'medium', fix: 'fill_nulls' })
      if (s.type === 'string' && s.unique < 3 && s.count > 10) list.push({ col, issue: 'Very low cardinality', severity: 'low', fix: 'drop_col' })
    })
    // Duplicate check
    const seen = new Set(); let dupes = 0
    source.rows?.forEach(r => { const k = JSON.stringify(r); if (seen.has(k)) dupes++; else seen.add(k) })
    if (dupes > 0) list.push({ col: '(all)', issue: `${dupes} duplicate rows`, severity: dupes > 10 ? 'high' : 'medium', fix: 'drop_duplicates' })
    return list
  }, [source])

  const addOperation = () => {
    if (!addOp.type) return
    const op = { ...addOp, id: Date.now() }
    if (!op.col && op.type !== 'drop_duplicates') { op.col = currentCols[0] || '' }
    setOps(prev => [...prev, op])
    setAddOp(p => ({ ...p, value: '', newName: '', find: '', replace: '' }))
    setPreview(false)
    setApplied(false)
  }

  const applyToSource = () => {
    if (!source || !ops.length) return
    const newRows = applyOps(source.rows, source.columns, ops)
    const newCols = currentCols
    const newTypes = detectTypes(newCols, newRows)
    const newSummary = summarizeDataset(newCols, newRows, newTypes)
    setSources(prev => prev.map(s => s.id === source.id
      ? { ...s, rows: newRows, columns: newCols, types: newTypes, summary: newSummary, cleanedAt: new Date().toISOString() }
      : s
    ))
    setOps([])
    setPreview(false)
    setApplied(true)
    setTimeout(() => setApplied(false), 3000)
  }

  const exportClean = () => {
    if (!source) return
    const rows = applyOps(source.rows, source.columns, ops)
    const cols = currentCols
    const csv = [cols.join(','), ...rows.map(r => cols.map(c => JSON.stringify(r[c] ?? '')).join(','))].join('\n')
    const a = document.createElement('a'); a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv)
    a.download = source.name.replace(/\.[^.]+$/, '') + '-clean.csv'; a.click()
  }

  if (!sources.length) return (
    <div style={{ padding: 24 }}>
      <EmptyState icon="✦" title="No data sources connected" sub="Upload a CSV or Excel file first, then use the cleaner to fix issues" />
    </div>
  )

  const sevColor = { high: C.rose, medium: C.amber, low: C.muted }

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <SectionTitle
        title="Data Cleaner"
        sub="Detect issues, apply transformations, and export clean data"
        action={
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn sm color={C.cyan} outline onClick={() => setPreview(p => !p)} disabled={!ops.length}>{preview ? '◎ Hide Preview' : '◎ Preview'}</Btn>
            <Btn sm color={C.emerald} outline onClick={exportClean} disabled={!source}>↓ Export Clean CSV</Btn>
            <Btn sm color={C.accent} onClick={applyToSource} disabled={!ops.length || !source}>✓ Apply to Source</Btn>
          </div>
        }
      />

      {/* Source selector */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 20, flexWrap: 'wrap' }}>
        {sources.map(s => (
          <button key={s.id} onClick={() => { setSelId(s.id); setOps([]) }}
            style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '6px 14px', borderRadius: 9, border: `1px solid ${(selId || sources[0]?.id) === s.id ? C.accent + '60' : C.border}`, background: (selId || sources[0]?.id) === s.id ? C.accent + '18' : 'transparent', color: (selId || sources[0]?.id) === s.id ? C.accent : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}>
            <span>{s.icon}</span>{s.name.length > 22 ? s.name.slice(0, 22) + '…' : s.name}
          </button>
        ))}
      </div>

      {applied && (
        <div style={{ padding: '10px 16px', background: C.emerald + '18', border: `1px solid ${C.emerald}44`, borderRadius: 10, marginBottom: 16, fontSize: 13, color: C.emerald, display: 'flex', alignItems: 'center', gap: 8 }}>
          ✓ Transformations applied to source successfully
        </div>
      )}

      {source && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>

          {/* ── LEFT: Issues + Operations ─────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Data Quality Issues */}
            <Card style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div className="serif" style={{ fontSize: 15, color: C.white }}>Quality Issues</div>
                <Tag color={issues.length > 0 ? C.rose : C.emerald} sm>{issues.length > 0 ? `${issues.length} found` : 'Clean ✓'}</Tag>
              </div>
              {issues.length === 0 ? (
                <div style={{ padding: '20px 0', textAlign: 'center', color: C.muted, fontSize: 13 }}>✓ No issues detected in this dataset</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {issues.map((iss, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${sevColor[iss.severity]}28` }}>
                      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                        <div style={{ width: 6, height: 6, borderRadius: '50%', background: sevColor[iss.severity], flexShrink: 0 }} />
                        <div>
                          <div style={{ fontSize: 11, fontWeight: 600, color: C.text }}><span className="mono" style={{ color: C.cyan }}>{iss.col}</span></div>
                          <div style={{ fontSize: 11, color: C.muted }}>{iss.issue}</div>
                        </div>
                      </div>
                      <button
                        onClick={() => setOps(prev => [...prev, { id: Date.now(), type: iss.fix, col: iss.col, value: '0', cond: 'not_empty' }])}
                        style={{ fontSize: 10, padding: '4px 10px', borderRadius: 7, background: 'transparent', border: `1px solid ${sevColor[iss.severity]}44`, color: sevColor[iss.severity], cursor: 'pointer', fontWeight: 600 }}>
                        Quick Fix →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

              {/* Connectors (engineers only) */}
              {user?.role === 'engineer' && (
                <Card style={{ padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <div className="serif" style={{ fontSize: 15, color: C.white }}>External Cleaning Connectors</div>
                    <Tag color={connectors.length ? C.emerald : C.muted} sm>{connectors.length} configured</Tag>
                  </div>

                  <div style={{ display: 'grid', gap: 8, marginBottom: 8 }}>
                    {connectors.map(c => (
                      <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', background: C.surface, borderRadius: 8, border: `1px solid ${C.border}` }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 700, color: C.white }}>{c.name} <span style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>· {c.tool}</span></div>
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{c.endpoint}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <button onClick={() => toggleConnector(c.id)} style={{ padding: '6px 10px', borderRadius: 8, border: `1px solid ${c.enabled ? C.emerald+'44' : C.border}`, background: c.enabled ? C.emerald+'10' : 'transparent', color: c.enabled ? C.emerald : C.muted, cursor: 'pointer' }}>{c.enabled ? 'Connected' : 'Connect'}</button>
                          <button onClick={() => testConnector(c)} style={{ padding: '6px 10px', borderRadius: 8, border: `1px solid ${C.cyan}33`, background: 'transparent', color: C.cyan, cursor: 'pointer' }}>Test</button>
                          <button onClick={() => removeConnector(c.id)} style={{ padding: '6px 10px', borderRadius: 8, border: `1px solid ${C.rose}33`, background: 'transparent', color: C.rose, cursor: 'pointer' }}>Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px', gap: 8, marginTop: 6 }}>
                    <div>
                      <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Name</div>
                      <Input value={connForm.name} onChange={v => setConnForm(f => ({ ...f, name: v }))} placeholder="Connector name" />
                    </div>
                    <div>
                      <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Tool</div>
                      <Select value={connForm.tool} onChange={v => setConnForm(f => ({ ...f, tool: v }))}>
                        <option value="openrefine">OpenRefine</option>
                        <option value="great_expectations">Great Expectations</option>
                        <option value="custom">Custom</option>
                      </Select>
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Endpoint</div>
                      <Input value={connForm.endpoint} onChange={v => setConnForm(f => ({ ...f, endpoint: v }))} placeholder="https://example.com/ingest" />
                    </div>
                    <div style={{ gridColumn: '1 / -1' }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Btn color={C.emerald} onClick={addConnector}>+ Add Connector</Btn>
                        <Btn outline onClick={() => setConnForm({ name: '', tool: 'openrefine', endpoint: '', apiKey: '' })}>Clear</Btn>
                      </div>
                      <div style={{ fontSize: 12, color: C.dim, marginTop: 8 }}>Connectors are stored locally. Use secure server-side storage for production keys.</div>
                    </div>
                  </div>
                </Card>
              )}

            {/* Add Operation */}
            <Card style={{ padding: 20 }}>
              <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 14 }}>Add Transformation</div>

              <div style={{ marginBottom: 10 }}>
                <Label>Operation</Label>
                <Select value={addOp.type} onChange={v => setAddOp(p => ({ ...p, type: v }))}>
                  {Object.entries(OP_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </div>

              {addOp.type !== 'drop_duplicates' && (
                <div style={{ marginBottom: 10 }}>
                  <Label>Column</Label>
                  <Select value={addOp.col || currentCols[0] || ''} onChange={v => setAddOp(p => ({ ...p, col: v }))}>
                    {currentCols.map(c => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </div>
              )}

              {['fill_nulls', 'filter_rows', 'replace'].includes(addOp.type) && (
                <div style={{ marginBottom: 10 }}>
                  {addOp.type === 'filter_rows' && (
                    <div style={{ marginBottom: 8 }}>
                      <Label>Condition</Label>
                      <Select value={addOp.cond} onChange={v => setAddOp(p => ({ ...p, cond: v }))}>
                        <option value="equals">equals</option>
                        <option value="not_equals">not equals</option>
                        <option value="contains">contains</option>
                        <option value="gt">greater than</option>
                        <option value="lt">less than</option>
                        <option value="not_empty">is not empty</option>
                        <option value="is_empty">is empty</option>
                      </Select>
                    </div>
                  )}
                  {addOp.type === 'replace' && (
                    <div style={{ marginBottom: 8 }}>
                      <Label>Find text</Label>
                      <Input value={addOp.find} onChange={v => setAddOp(p => ({ ...p, find: v }))} placeholder="text to find" />
                    </div>
                  )}
                  {addOp.type === 'replace' ? (
                    <div><Label>Replace with</Label><Input value={addOp.replace} onChange={v => setAddOp(p => ({ ...p, replace: v }))} placeholder="replacement" /></div>
                  ) : (
                    <div><Label>Value</Label><Input value={addOp.value} onChange={v => setAddOp(p => ({ ...p, value: v }))} placeholder={addOp.cond === 'not_empty' ? 'no value needed' : 'value'} /></div>
                  )}
                </div>
              )}

              {addOp.type === 'rename_col' && (
                <div style={{ marginBottom: 10 }}>
                  <Label>New name</Label>
                  <Input value={addOp.newName} onChange={v => setAddOp(p => ({ ...p, newName: v }))} placeholder="new_column_name" />
                </div>
              )}

              {addOp.type === 'clip' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                  <div><Label>Min value</Label><Input value={addOp.min} onChange={v => setAddOp(p => ({ ...p, min: v }))} placeholder="e.g. 0" /></div>
                  <div><Label>Max value</Label><Input value={addOp.max} onChange={v => setAddOp(p => ({ ...p, max: v }))} placeholder="e.g. 1000" /></div>
                </div>
              )}

              <Btn full color={C.accent} onClick={addOperation}>+ Add Step</Btn>
            </Card>
          </div>

          {/* ── RIGHT: Pipeline + Preview ─────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>

            {/* Operation Pipeline */}
            <Card style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div className="serif" style={{ fontSize: 15, color: C.white }}>Transformation Pipeline</div>
                {ops.length > 0 && <Btn sm color={C.rose} outline onClick={() => { setOps([]); setPreview(false) }}>Clear All</Btn>}
              </div>
              {ops.length === 0 ? (
                <div style={{ padding: '24px 0', textAlign: 'center', color: C.muted, fontSize: 13 }}>
                  <div style={{ fontSize: 24, marginBottom: 8, opacity: 0.3 }}>⬡</div>
                  No operations yet — add transformations from the left panel
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {ops.map((op, i) => (
                    <div key={op.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${C.border}` }}>
                      <div style={{ width: 22, height: 22, borderRadius: 6, background: C.accent + '18', border: `1px solid ${C.accent}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, color: C.accent, fontWeight: 700, flexShrink: 0 }}>{i + 1}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{OP_LABELS[op.type]}</div>
                        <div style={{ fontSize: 10, color: C.muted }}>
                          {op.col && op.col !== '(all)' && <><span className="mono" style={{ color: C.cyan }}>{op.col}</span>{' '}</>}
                          {op.type === 'fill_nulls' && `→ "${op.value}"`}
                          {op.type === 'rename_col' && `→ "${op.newName}"`}
                          {op.type === 'replace' && `"${op.find}" → "${op.replace}"`}
                          {op.type === 'filter_rows' && `${op.cond} "${op.value}"`}
                          {op.type === 'clip' && `[${op.min || '−∞'}, ${op.max || '+∞'}]`}
                        </div>
                      </div>
                      <button onClick={() => setOps(p => p.filter((_, j) => j !== i))}
                        style={{ padding: '3px 8px', borderRadius: 6, background: 'transparent', border: `1px solid ${C.rose}33`, color: C.rose, cursor: 'pointer', fontSize: 11 }}>✕</button>
                    </div>
                  ))}
                  <div style={{ padding: '8px 12px', background: C.emerald + '0a', border: `1px solid ${C.emerald}22`, borderRadius: 9, fontSize: 11, color: C.muted, marginTop: 4 }}>
                    {ops.length} operation{ops.length !== 1 ? 's' : ''} · ~{source.rows?.length?.toLocaleString()} rows will be processed
                  </div>
                </div>
              )}
            </Card>

            {/* Dataset overview */}
            <Card style={{ padding: 20 }}>
              <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 14 }}>Dataset Overview</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 14 }}>
                {[
                  { l: 'Rows', v: source.rows?.length?.toLocaleString(), c: C.cyan },
                  { l: 'Columns', v: source.columns?.length, c: C.violet },
                  { l: 'After ops', v: ops.length > 0 ? applyOps(source.rows || [], source.columns || [], ops).length.toLocaleString() : '—', c: C.emerald },
                ].map((s, i) => (
                  <div key={i} style={{ padding: '10px 12px', background: C.surface, borderRadius: 9, border: `1px solid ${s.c}18`, textAlign: 'center' }}>
                    <div style={{ fontSize: 9, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 4 }}>{s.l}</div>
                    <div className="serif" style={{ fontSize: 18, color: s.c }}>{s.v}</div>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {source.columns?.slice(0, 8).map(col => {
                  const s = source.summary?.[col]
                  if (!s) return null
                  const nullPct = s.nulls / (source.rows?.length || 1)
                  return (
                    <div key={col} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="mono" style={{ fontSize: 10, color: C.muted, width: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flexShrink: 0 }}>{col}</span>
                      <div style={{ flex: 1, height: 4, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: `${Math.round((1 - nullPct) * 100)}%`, background: nullPct > 0.2 ? C.rose : nullPct > 0 ? C.amber : C.emerald, borderRadius: 99, transition: 'width .3s' }} />
                      </div>
                      <span style={{ fontSize: 9, color: nullPct > 0 ? C.amber : C.emerald, width: 40, textAlign: 'right', flexShrink: 0 }}>{Math.round((1 - nullPct) * 100)}% ok</span>
                    </div>
                  )
                })}
                {source.columns?.length > 8 && <div style={{ fontSize: 10, color: C.dim, textAlign: 'center', marginTop: 2 }}>+{source.columns.length - 8} more columns</div>}
              </div>
            </Card>

            {/* Preview panel */}
            {preview && previewRows.length > 0 && (
              <Card style={{ padding: 20 }}>
                <div className="serif" style={{ fontSize: 15, color: C.white, marginBottom: 12 }}>Preview (first 5 rows)</div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                    <thead>
                      <tr style={{ borderBottom: `1px solid ${C.border}` }}>
                        {currentCols.slice(0, 7).map(c => <th key={c} style={{ padding: '6px 8px', textAlign: 'left', color: C.muted, fontWeight: 600, fontSize: 9, letterSpacing: 0.5, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {previewRows.map((row, i) => (
                        <tr key={i} style={{ borderBottom: `1px solid ${C.border}18` }}>
                          {currentCols.slice(0, 7).map(c => <td key={c} style={{ padding: '6px 8px', color: typeof row[c] === 'number' ? C.cyan : C.text, whiteSpace: 'nowrap', maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>{row[c] === null || row[c] === undefined ? <span style={{ color: C.rose, fontSize: 9 }}>null</span> : String(row[c])}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
