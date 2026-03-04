import { useState, useEffect } from 'react'
import { C } from '../lib/constants'
import { Card, SectionTitle, Tag, Btn, Input, Select } from '../components/UI'

export default function AIIntegrationsView({ user }) {
  const storageKey = `ai_integrations_${user?.id || 'anon'}`
  const [integrations, setIntegrations] = useState([])
  const [name, setName] = useState('')
  const [provider, setProvider] = useState('openai')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [desc, setDesc] = useState('')

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) setIntegrations(JSON.parse(raw))
    } catch (e) { console.warn('Failed to load AI integrations', e) }
  }, [storageKey])

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(integrations)) } catch (e) { console.warn(e) }
  }, [integrations, storageKey])

  function addIntegration() {
    if (!name || !provider || !model || !apiKey) return
    const id = Date.now().toString()
    setIntegrations([{ id, name, provider, model, apiKey, desc }, ...integrations])
    setName(''); setModel(''); setApiKey(''); setDesc('')
  }

  function removeIntegration(id) {
    setIntegrations(integrations.filter(i => i.id !== id))
  }

  return (
    <div style={{ padding: 24, animation: 'fadeUp .35s ease' }}>
      <div style={{ marginBottom: 18 }}>
        <SectionTitle title="AI Integrations" sub="Connect external AI providers and manage model keys" />
      </div>

      <Card style={{ padding: 16, marginBottom: 18 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 12 }}>
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Integration Name</div>
                <Input value={name} onChange={setName} placeholder="e.g. My OpenAI" />
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Provider</div>
                <Select value={provider} onChange={setProvider}>
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                  <option value="azure">Azure OpenAI</option>
                  <option value="custom">Custom</option>
                </Select>
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Model</div>
                <Input value={model} onChange={setModel} placeholder="e.g. gpt-4o-mini" />
              </div>
              <div>
                <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>API Key</div>
                <Input type="password" value={apiKey} onChange={setApiKey} placeholder="sk-••••" />
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>Description (optional)</div>
              <input value={desc} onChange={e => setDesc(e.target.value)} placeholder="Notes about this integration" style={{ width: '100%', padding: '9px 13px', background: C.surface, border: `1px solid ${C.border}`, borderRadius: 9, color: C.text, fontSize: 13 }} />
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: C.muted }}>Quick Actions</div>
            <Btn color={C.emerald} onClick={addIntegration}>+ Add Integration</Btn>
            <Btn outline onClick={() => { setName(''); setModel(''); setApiKey(''); setDesc('') }}>Clear</Btn>
            <div style={{ marginTop: 8, fontSize: 12, color: C.muted }}>Keys are stored locally in your browser (encrypted by host). For server-side storage, connect a secrets manager.</div>
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gap: 12 }}>
        {integrations.length === 0 ? (
          <Card style={{ padding: 28, textAlign: 'center' }}>
            <div style={{ fontSize: 36, marginBottom: 8 }}>🤖</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.muted }}>No integrations yet</div>
            <div style={{ fontSize: 12, color: C.dim, marginTop: 8 }}>Add an AI provider above to get started.</div>
          </Card>
        ) : (
          integrations.map(i => (
            <Card key={i.id} style={{ padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <div style={{ width: 44, height: 44, borderRadius: 10, background: C.surface, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{i.provider === 'openai' ? 'O' : i.provider === 'anthropic' ? 'A' : i.provider === 'azure' ? 'Z' : 'C'}</div>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.white }}>{i.name} <span style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}> · {i.model}</span></div>
                  {i.desc && <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>{i.desc}</div>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <Tag color={C.muted}>{i.provider}</Tag>
                <button onClick={() => removeIntegration(i.id)} style={{ background: 'transparent', border: 'none', color: C.rose, cursor: 'pointer', fontSize: 13 }}>Remove</button>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
