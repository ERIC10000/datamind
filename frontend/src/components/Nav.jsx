import { C, ROLES, AGENTS } from '../lib/constants'
import { Tag } from './UI'

export function Sidebar({ user, active, setActive, logout, sourceCount }) {
  const role = ROLES[user.role]
  const allowed = role?.agents || []
  const visible = AGENTS.filter(a => allowed.includes(a.id))
  const locked = AGENTS.filter(a => !allowed.includes(a.id))

  return (
    <div style={{ width: 220, flexShrink: 0, background: C.surface, borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', height: '100vh', position: 'sticky', top: 0, overflow: 'hidden' }}>

      {/* Logo */}
      <div style={{ padding: '18px 16px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div className="glow-anim" style={{ width: 32, height: 32, borderRadius: 9, background: `linear-gradient(135deg,${C.accent},${C.violet})`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15 }}>⬡</div>
        <div>
          <div className="serif-i" style={{ fontSize: 17, color: C.white }}>DataMind</div>
          <div style={{ fontSize: 8, color: C.muted, letterSpacing: 2.5, textTransform: 'uppercase' }}>AI Platform</div>
        </div>
      </div>

      {/* User */}
      <div style={{ padding: '11px 14px', borderBottom: `1px solid ${C.border}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: role?.color + '18', border: `1px solid ${role?.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, color: role?.color, flexShrink: 0 }}>
            {user.avatar}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.white, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</div>
            <div style={{ fontSize: 9, color: role?.color, fontWeight: 600 }}>{role?.label}</div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '10px 8px', overflowY: 'auto' }}>
        <div style={{ fontSize: 9, color: C.dim, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', padding: '6px 8px', marginBottom: 4 }}>
          Navigation
        </div>
        {visible.map(a => {
          const isActive = active === a.id
          const badge = a.id === 'connect' && sourceCount > 0 ? sourceCount : null
          return (
            <button key={a.id} onClick={() => setActive(a.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '9px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', background: isActive ? a.color + '18' : 'transparent', color: isActive ? a.color : '#4b6278', fontSize: 13, fontWeight: isActive ? 700 : 500, transition: 'all .15s', marginBottom: 2, textAlign: 'left' }}
              onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = C.raised; e.currentTarget.style.color = C.text } }}
              onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#4b6278' } }}
            >
              <span style={{ fontSize: 14, color: isActive ? a.color : '#3d5169', width: 20, textAlign: 'center' }}>{a.icon}</span>
              <span style={{ flex: 1 }}>{a.label}</span>
              {badge && <span style={{ fontSize: 9, background: a.color + '22', color: a.color, borderRadius: 99, padding: '1px 6px', fontWeight: 700 }}>{badge}</span>}
              {isActive && <span style={{ width: 5, height: 5, borderRadius: '50%', background: a.color, boxShadow: `0 0 8px ${a.color}` }} />}
            </button>
          )
        })}
        {locked.length > 0 && (
          <>
            <div style={{ fontSize: 9, color: C.dim, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', padding: '10px 8px 4px', marginTop: 8 }}>Locked</div>
            {locked.map(a => (
              <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', opacity: 0.3, cursor: 'not-allowed' }}>
                <span style={{ fontSize: 14, width: 20, textAlign: 'center', color: C.muted }}>{a.icon}</span>
                <span style={{ fontSize: 13, color: C.muted }}>{a.label}</span>
                <span style={{ marginLeft: 'auto', fontSize: 10 }}>🔒</span>
              </div>
            ))}
          </>
        )}
      </nav>

      {/* Sign out */}
      <div style={{ padding: '12px 8px', borderTop: `1px solid ${C.border}` }}>
        <button onClick={logout}
          style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '9px 10px', borderRadius: 10, border: 'none', cursor: 'pointer', background: 'transparent', color: C.muted, fontSize: 12, transition: 'all .15s' }}
          onMouseEnter={e => { e.currentTarget.style.background = C.rose + '10'; e.currentTarget.style.color = C.rose }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = C.muted }}
        >
          <span style={{ fontSize: 13 }}>→</span> Sign Out
        </button>
      </div>
    </div>
  )
}

export function Topbar({ user, active }) {
  const agent = AGENTS.find(a => a.id === active) || AGENTS[0]
  const role = ROLES[user.role]
  return (
    <div style={{ height: 54, borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', background: C.surface, flexShrink: 0, position: 'sticky', top: 0, zIndex: 50 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 26, height: 26, borderRadius: 8, background: agent.color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: agent.color }}>
          {agent.icon}
        </div>
        <div className="serif" style={{ fontSize: 15, color: C.white }}>{agent.label}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ fontSize: 11, color: C.muted, padding: '4px 10px', background: C.card, borderRadius: 8, border: `1px solid ${C.border}` }}>⬡ DataMind</div>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: role?.color + '18', border: `1px solid ${role?.color}28`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, color: role?.color }}>
          {user.avatar}
        </div>
      </div>
    </div>
  )
}
