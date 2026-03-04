import { C } from '../lib/constants'
import { Card, SectionTitle, Tag, Btn } from '../components/UI'

export default function DashboardView({ sources, setActive }) {
  const totalRows = sources.reduce((a, s) => a + (s.rows?.length || 0), 0)
  const totalCols = sources.reduce((a, s) => a + (s.columns?.length || 0), 0)

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <div style={{ marginBottom: 24 }}>
        <div className="serif" style={{ fontSize: 28, color: C.white, lineHeight: 1.2, marginBottom: 6 }}>
          Data Intelligence<br />
          <span style={{ background: `linear-gradient(135deg,${C.accent},${C.violet})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            Command Center
          </span>
        </div>
        <div style={{ fontSize: 13, color: C.muted }}>Connect, analyze, and visualize your data in one place.</div>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 12, marginBottom: 24 }}>
        {[
          { l: 'Data Sources', v: sources.length, c: C.emerald, i: '▣', sub: 'connected' },
          { l: 'Total Rows', v: totalRows.toLocaleString(), c: C.cyan, i: '◎', sub: 'loaded' },
          { l: 'Columns', v: totalCols, c: C.violet, i: '◆', sub: 'across all sources' },
          { l: 'Ready to Analyze', v: sources.filter(s => s.status === 'Connected').length, c: C.amber, i: '◈', sub: 'active' },
        ].map((s, i) => (
          <Card key={i} style={{ padding: '16px 18px', position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(circle at top right,${s.c}0a,transparent 65%)` }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 10, color: C.muted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5 }}>{s.l}</span>
              <span style={{ fontSize: 15, color: s.c }}>{s.i}</span>
            </div>
            <div className="serif" style={{ fontSize: 26, color: C.white, marginBottom: 2 }}>{s.v}</div>
            <div style={{ fontSize: 11, color: s.c }}>{s.sub}</div>
          </Card>
        ))}
      </div>

      {sources.length === 0 ? (
        <Card style={{ padding: 48, textAlign: 'center' }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>⬡</div>
          <div className="serif" style={{ fontSize: 22, color: C.white, marginBottom: 8 }}>Welcome to DataMind</div>
          <div style={{ fontSize: 13, color: C.muted, marginBottom: 24, maxWidth: 400, margin: '0 auto 24px' }}>
            Connect your first data source to start exploring. Supports CSV, Excel, PostgreSQL, MySQL, SQLite, MSSQL, and more.
          </div>
          <Btn color={C.emerald} onClick={() => setActive('connect')}>▣ Connect Data Source</Btn>
        </Card>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Card style={{ padding: 20 }}>
            <SectionTitle title="Connected Sources" sub="Click Analyze to explore a dataset" />
            {sources.map(s => (
              <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '11px 12px', background: C.surface, borderRadius: 10, border: `1px solid ${C.border}`, marginBottom: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 20 }}>{s.icon}</span>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: C.white, marginBottom: 2 }}>{s.name}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Tag color={C.muted} sm>{s.type}</Tag>
                      <Tag color={C.cyan} sm>{s.rows?.length?.toLocaleString()} rows</Tag>
                      <Tag color={C.violet} sm>{s.columns?.length} cols</Tag>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <Btn sm color={C.cyan} onClick={() => setActive('analyze')}>Analyze</Btn>
                  <Btn sm color={C.violet} onClick={() => setActive('visualize')}>Visualize</Btn>
                </div>
              </div>
            ))}
          </Card>
        </div>
      )}
    </div>
  )
}
