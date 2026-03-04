import { useState } from 'react'
import { C } from '../lib/constants'

export function Tag({ color = C.accent, children, sm }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 4,
      padding: sm ? '2px 7px' : '3px 10px',
      borderRadius: 99, background: color + '18',
      border: `1px solid ${color}30`,
      fontSize: sm ? 9 : 10, fontWeight: 700, color,
      letterSpacing: 0.6, textTransform: 'uppercase',
    }}>
      {children}
    </span>
  )
}

export function Spinner({ color = C.accent }) {
  return (
    <div className="spin" style={{
      width: 16, height: 16,
      border: `2px solid ${color}33`,
      borderTopColor: color,
      borderRadius: '50%', flexShrink: 0,
    }} />
  )
}

export function StatusDot({ status }) {
  const map = {
    Running: C.emerald, Connected: C.emerald, Active: C.emerald, Success: C.emerald,
    Warning: C.amber, Pending: C.amber,
    Error: C.rose, Failed: C.rose,
    Disconnected: C.muted, Draft: C.muted,
  }
  const c = map[status] || C.muted
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span
        className={['Running', 'Connected', 'Active'].includes(status) ? 'pulse' : ''}
        style={{ width: 6, height: 6, borderRadius: '50%', background: c, boxShadow: `0 0 5px ${c}` }}
      />
      <span style={{ fontSize: 11, color: c, fontWeight: 600 }}>{status}</span>
    </span>
  )
}

export function Card({ children, style = {}, onClick }) {
  return (
    <div onClick={onClick} style={{
      background: C.card, border: `1px solid ${C.border}`,
      borderRadius: 14, ...style,
    }}>
      {children}
    </div>
  )
}

export function Btn({ children, color = C.accent, onClick, sm, outline, full, disabled, style = {} }) {
  const [h, sH] = useState(false)
  return (
    <button
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => sH(true)}
      onMouseLeave={() => sH(false)}
      disabled={disabled}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: sm ? '6px 13px' : '9px 18px',
        background: disabled ? C.dim : outline ? 'transparent' : h ? color + 'ee' : color + '22',
        border: `1px solid ${disabled ? C.dim : color + ((outline || h) ? '99' : '44')}`,
        borderRadius: 9, cursor: disabled ? 'not-allowed' : 'pointer',
        color: disabled ? C.muted : h && !outline ? C.white : color,
        fontSize: sm ? 11 : 12, fontWeight: 600, letterSpacing: 0.2,
        transition: 'all .15s', width: full ? '100%' : 'auto', ...style,
      }}
    >
      {children}
    </button>
  )
}

export function Input({ value, onChange, placeholder, type = 'text', style = {} }) {
  return (
    <input
      type={type} value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      style={{
        width: '100%', padding: '9px 13px',
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 9, color: C.text, fontSize: 13,
        transition: 'all .2s', ...style,
      }}
    />
  )
}

export function Select({ value, onChange, children, style = {} }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      style={{
        width: '100%', padding: '9px 13px',
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 9, color: C.text, fontSize: 13,
        cursor: 'pointer', ...style,
      }}
    >
      {children}
    </select>
  )
}

export function Label({ children }) {
  return (
    <div style={{
      fontSize: 10, color: C.muted,
      textTransform: 'uppercase', letterSpacing: 0.8,
      fontWeight: 700, marginBottom: 5,
    }}>
      {children}
    </div>
  )
}

export function SectionTitle({ title, sub, action }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
      <div>
        <div className="serif" style={{ fontSize: 17, color: C.white }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{sub}</div>}
      </div>
      {action}
    </div>
  )
}

export function EmptyState({ icon, title, sub }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', gap: 12 }}>
      <div style={{ fontSize: 36, opacity: 0.3 }}>{icon}</div>
      <div style={{ fontSize: 14, fontWeight: 600, color: C.muted }}>{title}</div>
      {sub && <div style={{ fontSize: 12, color: C.dim, textAlign: 'center', maxWidth: 280 }}>{sub}</div>}
    </div>
  )
}

export const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: C.raised, border: `1px solid ${C.border}`,
      borderRadius: 10, padding: '10px 14px', fontSize: 12,
      boxShadow: '0 8px 32px rgba(0,0,0,.5)',
    }}>
      <div style={{ color: C.muted, marginBottom: 4, fontSize: 11 }}>{label}</div>
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || C.accent, fontWeight: 600 }}>
          {p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
        </div>
      ))}
    </div>
  )
}
