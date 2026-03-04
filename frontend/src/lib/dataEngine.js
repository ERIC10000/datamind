import * as XLSX from 'xlsx'

// ── CSV Parser ────────────────────────────────────────────

export function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/)
  if (!lines.length) return { columns: [], rows: [] }
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''))
  const rows = lines.slice(1).map(line => {
    const vals = line.match(/(".*?"|[^,]+|(?<=,)(?=,)|^(?=,)|(?<=,)$)/g) || []
    const obj = {}
    headers.forEach((h, i) => {
      let v = (vals[i] || '').trim().replace(/^"|"$/g, '')
      obj[h] = isNaN(v) || v === '' ? v : Number(v)
    })
    return obj
  })
  return { columns: headers, rows }
}

// ── Excel Parser ──────────────────────────────────────────

export async function parseExcel(file) {
  return new Promise(resolve => {
    const reader = new FileReader()
    reader.onload = e => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' })
        const sheetNames = wb.SheetNames
        const sheets = {}
        sheetNames.forEach(name => {
          const ws = wb.Sheets[name]
          const json = XLSX.utils.sheet_to_json(ws, { defval: '' })
          const columns = json.length ? Object.keys(json[0]) : []
          sheets[name] = { columns, rows: json }
        })
        resolve({ sheetNames, sheets, activeSheet: sheetNames[0] })
      } catch (err) {
        console.error('Excel parse error:', err)
        resolve(null)
      }
    }
    reader.readAsArrayBuffer(file)
  })
}

// ── Type Detection ────────────────────────────────────────

export function detectTypes(columns, rows) {
  const types = {}
  columns.forEach(col => {
    const vals = rows.slice(0, 20).map(r => r[col]).filter(v => v !== null && v !== '')
    const numCount = vals.filter(v => !isNaN(v) && v !== '').length
    const dateCount = vals.filter(v => typeof v === 'string' && /\d{4}-\d{2}/.test(v)).length
    if (numCount / vals.length > 0.7) types[col] = 'number'
    else if (dateCount / vals.length > 0.5) types[col] = 'date'
    else types[col] = 'string'
  })
  return types
}

// ── Dataset Summary ───────────────────────────────────────

export function summarizeDataset(columns, rows, types) {
  const summary = {}
  columns.forEach(col => {
    const vals = rows.map(r => r[col]).filter(v => v !== '' && v !== null && v !== undefined)
    if (types[col] === 'number') {
      const nums = vals.map(Number).filter(n => !isNaN(n))
      summary[col] = {
        type: 'number',
        count: nums.length,
        nulls: rows.length - nums.length,
        min: Math.min(...nums),
        max: Math.max(...nums),
        mean: +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2),
        unique: new Set(nums).size,
      }
    } else {
      const unique = [...new Set(vals)]
      summary[col] = {
        type: types[col] || 'string',
        count: vals.length,
        nulls: rows.length - vals.length,
        unique: unique.length,
        topValues: unique.slice(0, 5),
      }
    }
  })
  return summary
}

// ── Aggregation Builders ──────────────────────────────────

export function buildAggregation(rows, xCol, yCol, aggType = 'sum') {
  const groups = {}
  rows.forEach(row => {
    const key = String(row[xCol] || '(blank)').slice(0, 20)
    const val = Number(row[yCol]) || 0
    if (!groups[key]) groups[key] = { key, value: 0, count: 0 }
    groups[key].value += val
    groups[key].count++
  })
  return Object.values(groups)
    .map(g => ({
      name: g.key,
      value: aggType === 'avg' ? +(g.value / g.count).toFixed(2) : Math.round(g.value),
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 20)
}

export function buildTimeSeries(rows, dateCol, valueCol) {
  const groups = {}
  rows.forEach(row => {
    const key = String(row[dateCol] || '').slice(0, 7) // YYYY-MM
    if (!key) return
    const val = Number(row[valueCol]) || 0
    if (!groups[key]) groups[key] = { name: key, value: 0 }
    groups[key].value += val
  })
  return Object.values(groups).sort((a, b) => a.name.localeCompare(b.name))
}

// ── Mock DB Data ───────────────────────────────────────────

export function generateMockDBData(tableName) {
  const templates = {
    sales: {
      columns: ['date', 'product', 'region', 'revenue', 'units', 'cost', 'margin'],
      rows: Array.from({ length: 50 }, (_, i) => ({
        date: `2024-${String(Math.floor(i / 4) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`,
        product: ['Widget A', 'Widget B', 'Gadget X', 'Gadget Y', 'Service Pro'][i % 5],
        region: ['North', 'South', 'East', 'West', 'Central'][i % 5],
        revenue: Math.round(1000 + Math.random() * 9000),
        units: Math.round(10 + Math.random() * 90),
        cost: Math.round(300 + Math.random() * 2000),
        margin: Math.round(20 + Math.random() * 40),
      })),
    },
    customers: {
      columns: ['id', 'name', 'email', 'country', 'segment', 'ltv', 'churn_risk'],
      rows: Array.from({ length: 40 }, (_, i) => ({
        id: i + 1001,
        name: `Customer ${i + 1}`,
        email: `customer${i + 1}@example.com`,
        country: ['US', 'UK', 'DE', 'JP', 'AU'][i % 5],
        segment: ['Enterprise', 'SMB', 'Startup'][i % 3],
        ltv: Math.round(500 + Math.random() * 5000),
        churn_risk: ['Low', 'Medium', 'High'][i % 3],
      })),
    },
    events: {
      columns: ['timestamp', 'user_id', 'event', 'page', 'duration_ms', 'device'],
      rows: Array.from({ length: 60 }, (_, i) => ({
        timestamp: `2024-12-${String((i % 28) + 1).padStart(2, '0')} ${String(i % 24).padStart(2, '0')}:00:00`,
        user_id: Math.round(1000 + Math.random() * 9000),
        event: ['pageview', 'click', 'signup', 'purchase', 'logout'][i % 5],
        page: ['/home', '/pricing', '/dashboard', '/blog', '/contact'][i % 5],
        duration_ms: Math.round(100 + Math.random() * 5000),
        device: ['desktop', 'mobile', 'tablet'][i % 3],
      })),
    },
  }
  return templates[tableName] || templates.sales
}
