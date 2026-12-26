import { StorageTools } from './components/StorageTools'
import { useEffect, useState } from 'react'
import CreateCredentialForm from './components/CreateCredentialForm'
import SigningPanel from './components/SigningPanel'
import AssertionDisplay, { type AssertionData } from './components/AssertionDisplay'
import CredentialManager from './components/CredentialManager'
import { Select } from './components/ui/select'
import { Alert } from './components/ui/alert'

type Tab = 'create' | 'sign' | 'creds'
type Mode = 'simulated' | 'hardware'


interface TabDef {
  id: Tab
  label: string
  description: string
  /** Whether the panel's behaviour depends on the selected authenticator mode. */
  modeAware: boolean
}

const TABS: TabDef[] = [
  {
    id: 'create',
    label: 'Create credential',
    description: 'Use the sample or paste options from your RP server. Send the response back for verification.',
    modeAware: true,
  },
  {
    id: 'sign',
    label: 'Sign',
    description: 'Sign a challenge with a credential, then send the assertion to your RP server for verification.',
    modeAware: true,
  },
  {
    id: 'creds',
    label: 'Credentials',
    description: 'Manage simulated credentials and WebAuthn records saved in this browser.',
    modeAware: false,
  },
]

function ModeMenu({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) {
  return <label className="flex shrink-0 flex-col gap-1 text-sm">Authenticator mode
    <Select value={mode} onChange={event => onChange(event.target.value as Mode)} className={mode === 'simulated' ? 'text-[var(--warning)]' : 'text-[var(--success)]'}>
      <option value="simulated">Simulated · SubtleCrypto</option>
      <option value="hardware">WebAuthn · Browser</option>
    </Select>
  </label>
}

export default function App() {
  const [mode, setMode] = useState<Mode>('simulated')
  const [assertion, setAssertion] = useState<AssertionData | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeTab, setActiveTab] = useState<Tab>('create')

  const handleCredentialCreated = () => setRefreshKey(k => k + 1)
  const handleAssertionGenerated = (a: AssertionData) => setAssertion(a)

  useEffect(() => {
    const sign = () => {
      setActiveTab('sign')
      document.getElementById('tab-sign')?.focus()
    }
    window.addEventListener('studio:sign', sign)
    return () => window.removeEventListener('studio:sign', sign)
  }, [])

  const current = TABS.find(t => t.id === activeTab) ?? TABS[0]

  return (
    <main className="studio-workspace">
      <h1>Experiment with WebAuthn</h1>
      <div role="tablist" aria-label="Tools" className="studio-tabs">
        {TABS.map(tab => {
          const active = tab.id === activeTab
          return (
            <button
              key={tab.id}
              role="tab"
              id={`tab-${tab.id}`}
              aria-controls="tool-panel"
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onKeyDown={e => {
                const index = TABS.findIndex(t => t.id === tab.id)
                const next = e.key === 'ArrowRight' ? (index + 1) % TABS.length : e.key === 'ArrowLeft' ? (index + TABS.length - 1) % TABS.length : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : -1
                if (next < 0) return
                e.preventDefault()
                setActiveTab(TABS[next].id)
                const tabs = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                tabs?.[next].focus()
              }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <section role="tabpanel" id="tool-panel" aria-labelledby={`tab-${activeTab}`}>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{current.description}</p>
          {current.modeAware && <ModeMenu mode={mode} onChange={next => { setMode(next); setAssertion(null) }} />}
        </div>
        {current.modeAware && <div className="mb-5"><Alert variant={mode === 'simulated' ? 'warning' : 'info'}>{mode === 'simulated'
          ? 'For testing only. Simulated private keys are stored unencrypted in localStorage. Never use production credentials.'
          : <>Your browser selects an authenticator or passkey provider. This page never receives the private key. The RP ID must be this host or a valid parent domain, and the RP server must accept this page's origin.{window.location.hostname === '127.0.0.1' && <> For local development, <a className="underline" href={window.location.href.replace('127.0.0.1', 'localhost')}>open on localhost</a> and restore the sample to use an RP ID accepted by the browser.</>}</>}</Alert></div>}
        <section hidden={activeTab !== 'create'} aria-label="Create credential">
          <CreateCredentialForm mode={mode} onCredentialCreated={handleCredentialCreated} />
        </section>

        <section hidden={activeTab !== 'sign'} aria-label="Sign">
          <div className="flex flex-col gap-6">
            <SigningPanel mode={mode} refreshKey={refreshKey} onAssertionGenerated={handleAssertionGenerated} />
            {assertion && (
              <div className="border-t border-[var(--border)] pt-6">
                <AssertionDisplay assertion={assertion} />
              </div>
            )}
          </div>
        </section>

        <section hidden={activeTab !== 'creds'} className="flex flex-col gap-4">
          <CredentialManager refreshKey={refreshKey} onCreate={() => {
            setActiveTab('create')
            document.getElementById('tab-create')?.focus()
          }} />
          <StorageTools onChange={handleCredentialCreated} />
        </section>
      </section>
    </main>
  )
}
