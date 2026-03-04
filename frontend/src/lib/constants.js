// ── Design Tokens ─────────────────────────────────────────
export const C = {
  bg: '#050710', surface: '#080c18', card: '#0c1220', raised: '#101828',
  border: '#161f35', accent: '#6366f1', accentGlow: '#6366f140',
  cyan: '#22d3ee', emerald: '#10b981', violet: '#a78bfa',
  amber: '#f59e0b', rose: '#f43f5e', sky: '#38bdf8',
  text: '#e2e8f0', muted: '#3d5169', dim: '#1e2d42', white: '#f8fafc',
  CHART: ['#6366f1', '#22d3ee', '#10b981', '#f59e0b', '#f43f5e', '#a78bfa', '#38bdf8', '#fb923c'],
}

// ── Roles ─────────────────────────────────────────────────
export const ROLES = {
  admin:    { label: 'Admin',         color: C.accent,  agents: ['dashboard', 'connect', 'analyze', 'clean', 'visualize', 'reports', 'settings', 'ai'] },
  analyst:  { label: 'Data Analyst',  color: C.cyan,    agents: ['dashboard', 'analyze', 'clean', 'visualize', 'reports'] },
  engineer: { label: 'Data Engineer', color: C.emerald, agents: ['dashboard', 'connect', 'analyze', 'clean', 'ai'] },
  viewer:   { label: 'Viewer',        color: C.muted,   agents: ['dashboard', 'reports'] },
}

// ── Agents (Nav items) ────────────────────────────────────
export const AGENTS = [
  { id: 'dashboard',  label: 'Dashboard',    icon: '◈', color: C.accent  },
  { id: 'connect',    label: 'Data Sources', icon: '▣', color: C.emerald },
  { id: 'analyze',    label: 'Analyze',      icon: '◎', color: C.cyan    },
  { id: 'clean',      label: 'Clean',        icon: '✦', color: C.rose    },
  { id: 'visualize',  label: 'Visualize',    icon: '◆', color: C.violet  },
  { id: 'ai',         label: 'AI Integrations', icon: '⚡', color: C.violet },
  { id: 'reports',    label: 'Reports',      icon: '◉', color: C.amber   },
  { id: 'settings',   label: 'Settings',     icon: '⚙', color: C.muted   },
]

// ── Demo accounts (shown on login screen) ─────────────────
export const DEMOS = [
  { l: 'Admin',    e: 'admin@datamind.io',    p: 'admin123' },
  { l: 'Analyst',  e: 'analyst@datamind.io',  p: 'ana123'   },
  { l: 'Engineer', e: 'engineer@datamind.io', p: 'eng123'   },
]

// ── Seed users (used when Supabase is not configured) ─────
export const SEED_USERS = [
  { id: '1', name: 'Alex Morgan',   email: 'admin@datamind.io',    password: 'admin123', role: 'admin',    avatar: 'AM' },
  { id: '2', name: 'Priya Nair',    email: 'analyst@datamind.io',  password: 'ana123',   role: 'analyst',  avatar: 'PN' },
  { id: '3', name: 'David Okafor',  email: 'engineer@datamind.io', password: 'eng123',   role: 'engineer', avatar: 'DO' },
]

// ── Global CSS ────────────────────────────────────────────
export const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@300;400;500;600;700;800;900&family=Geist+Mono:wght@300;400;500;600&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html{font-size:14px}
body{font-family:'Geist',system-ui,sans-serif;-webkit-font-smoothing:antialiased;background:${C.bg};color:${C.text};letter-spacing:-0.01em}
input,textarea,select,button,pre,code{font-family:inherit;outline:none;letter-spacing:-0.01em}
input:focus,textarea:focus,select:focus{border-color:${C.accent}88!important;box-shadow:0 0 0 3px ${C.accent}18!important}
select option{background:#0c1220}
::-webkit-scrollbar{width:3px;height:3px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:${C.border};border-radius:99px}
.serif{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-0.03em}
.serif-i{font-family:'Instrument Serif',Georgia,serif;font-weight:400;letter-spacing:-0.02em;font-style:italic}
.mono{font-family:'Geist Mono','Fira Code',monospace;letter-spacing:-0.02em}
@keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0}to{opacity:1}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes glow{0%,100%{box-shadow:0 0 10px ${C.accent}44}50%{box-shadow:0 0 24px ${C.accent}88}}
.anim-up{animation:fadeUp .35s ease both}
.anim-in{animation:fadeIn .25s ease both}
.pulse{animation:pulse 2s ease infinite}
.spin{animation:spin .75s linear infinite}
.glow-anim{animation:glow 3s ease infinite}
button:active{transform:scale(.97)}
`
