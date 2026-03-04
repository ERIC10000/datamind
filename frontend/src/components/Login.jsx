import { useState } from 'react'
import { C, CSS, ROLES, DEMOS } from '../lib/constants'
import { Spinner, Btn, Input, Select, Label } from './UI'

export default function Login({ auth }) {
  const { login, register, error, clearErr } = auth
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [name, setName] = useState('')
  const [role, setRole] = useState('analyst')
  const [loading, setLoading] = useState(false)

  const sw = m => { setMode(m); clearErr() }

  const sub = async () => {
    if (!email || !pass) return
    setLoading(true)
    await new Promise(r => setTimeout(r, 400))
    mode === 'login' ? login(email, pass) : register(name, email, pass, role)
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', background: C.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
      <style>{CSS}</style>
      <div style={{ position: 'absolute', top: '15%', left: '25%', width: 500, height: 500, borderRadius: '50%', background: C.accent + '07', filter: 'blur(100px)', pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', bottom: '10%', right: '20%', width: 400, height: 400, borderRadius: '50%', background: C.violet + '07', filter: 'blur(100px)', pointerEvents: 'none' }} />

      <div className="anim-up" style={{ width: '100%', maxWidth: 960, display: 'grid', gridTemplateColumns: '1fr 1fr', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 20, overflow: 'hidden', boxShadow: '0 40px 120px rgba(0,0,0,.6)', margin: '0 16px' }}>

        {/* ── Left Panel ─────────────────────────────── */}
        <div style={{ padding: '52px 48px', background: `linear-gradient(135deg,${C.bg},${C.surface})`, borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 32 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="glow-anim" style={{ width: 42, height: 42, borderRadius: 13, background: `linear-gradient(135deg,${C.accent},${C.violet})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>⬡</div>
            <div className="serif-i" style={{ fontSize: 22, color: C.white }}>DataMind</div>
          </div>
          <div>
            <div className="serif" style={{ fontSize: 32, color: C.white, lineHeight: 1.15, marginBottom: 12 }}>
              Your data, fully<br />
              <span style={{ background: `linear-gradient(135deg,${C.accent},${C.violet})`, WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>understood.</span>
            </div>
            <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.8 }}>
              Connect CSV, Excel, PostgreSQL, MySQL, SQLite, MSSQL & more. Visualize and analyze everything — instantly.
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[
              { icon: '▣', label: 'Upload CSV & Excel', desc: 'Drag-drop files, auto-parse & profile', c: C.emerald },
              { icon: '◎', label: 'Connect any database', desc: 'PostgreSQL, MySQL, SQLite, MSSQL, Oracle', c: C.cyan },
              { icon: '◆', label: 'Interactive charts', desc: 'Bar, line, pie, scatter, area, radar', c: C.violet },
              { icon: '◉', label: 'Export reports', desc: 'CSV, JSON, shareable dashboards', c: C.amber },
            ].map(f => (
              <div key={f.label} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '12px 14px', background: C.card, borderRadius: 12, border: `1px solid ${f.c}1a` }}>
                <span style={{ color: f.c, fontSize: 16, marginTop: 1 }}>{f.icon}</span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.white, marginBottom: 2 }}>{f.label}</div>
                  <div style={{ fontSize: 11, color: C.muted }}>{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Right Panel / Form ────────────────────── */}
        <div style={{ padding: '52px 48px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div style={{ display: 'flex', background: C.card, borderRadius: 11, border: `1px solid ${C.border}`, padding: 4, marginBottom: 28 }}>
            {['login', 'register'].map(m => (
              <button key={m} onClick={() => sw(m)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, border: 'none', cursor: 'pointer', background: mode === m ? C.raised : 'transparent', color: mode === m ? C.white : C.muted, fontWeight: mode === m ? 600 : 400, fontSize: 13, transition: 'all .2s' }}>
                {m === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          <div className="serif" style={{ fontSize: 24, color: C.white, marginBottom: 4 }}>{mode === 'login' ? 'Welcome back' : 'Get started'}</div>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 24 }}>{mode === 'login' ? 'Sign in to your workspace' : 'Create your free account'}</div>

          {error && (
            <div style={{ background: C.rose + '14', border: `1px solid ${C.rose}28`, borderRadius: 9, padding: '10px 13px', marginBottom: 14, fontSize: 12, color: C.rose }}>
              ⚠ {error}
            </div>
          )}

          {mode === 'register' && (
            <>
              <div style={{ marginBottom: 12 }}><Label>Full Name</Label><Input value={name} onChange={setName} placeholder="Your name" /></div>
              <div style={{ marginBottom: 12 }}>
                <Label>Role</Label>
                <Select value={role} onChange={setRole}>
                  {Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </Select>
              </div>
            </>
          )}

          <div style={{ marginBottom: 12 }}><Label>Email</Label><Input type="email" value={email} onChange={setEmail} placeholder="you@company.com" /></div>
          <div style={{ marginBottom: 24 }}><Label>Password</Label><Input type="password" value={pass} onChange={setPass} placeholder="••••••••" /></div>

          <Btn full color={C.accent} disabled={!email || !pass || loading} onClick={sub} style={{ padding: '12px', fontSize: 14, fontWeight: 700 }}>
            {loading ? <><Spinner color={C.white} /> Authenticating…</> : mode === 'login' ? 'Sign In →' : 'Create Account →'}
          </Btn>

          {mode === 'login' && (
            <div style={{ marginTop: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ flex: 1, height: 1, background: C.border }} />
                <span style={{ fontSize: 10, color: C.dim, letterSpacing: 1, textTransform: 'uppercase' }}>Demo</span>
                <div style={{ flex: 1, height: 1, background: C.border }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {DEMOS.map(d => (
                  <button key={d.l} onClick={() => { setEmail(d.e); setPass(d.p); clearErr() }}
                    style={{ padding: '8px 0', borderRadius: 8, background: C.surface, border: `1px solid ${C.border}`, color: C.muted, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all .15s' }}
                    onMouseEnter={e => { e.target.style.borderColor = C.accent + '50'; e.target.style.color = C.accent }}
                    onMouseLeave={e => { e.target.style.borderColor = C.border; e.target.style.color = C.muted }}>
                    {d.l}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
