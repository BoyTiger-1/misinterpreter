import { useEffect, useState } from 'react'
import { Diagnose, type Session, newSession } from './ui/Diagnose'
import { Replay } from './ui/Replay'
import { Audit } from './ui/Audit'
import { Evidence } from './ui/Evidence'
import { Catalogue } from './ui/Catalogue'
import type { MisId } from './engine/misconceptions'

export type Route = 'diagnose' | 'replay' | 'audit' | 'evidence' | 'catalogue'
export interface ReplayTarget { code: string; machine: MisId[]; title?: string; answer?: string }

const TABS: { id: Route; label: string; hint: string }[] = [
  { id: 'diagnose', label: 'Diagnose', hint: 'for students' },
  { id: 'replay', label: 'Replay', hint: 'two machines' },
  { id: 'audit', label: 'Question auditor', hint: 'for teachers' },
  { id: 'evidence', label: 'Does it work?', hint: 'evaluation' },
  { id: 'catalogue', label: 'The 20 beliefs', hint: 'catalogue' },
]

function readRoute(): Route {
  const h = window.location.hash.replace(/^#\/?/, '') as Route
  return TABS.some((t) => t.id === h) ? h : 'diagnose'
}

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [session, setSession] = useState<Session>(newSession)
  const [target, setTarget] = useState<ReplayTarget | null>(null)

  useEffect(() => {
    const on = () => setRoute(readRoute())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [route])

  const openReplay = (t: ReplayTarget) => { setTarget(t); window.location.hash = '/replay' }

  return (
    <div className="shell">
      <header className="masthead">
        <a className="wordmark" href="#/diagnose">
          <span className="wm-mis">Mis</span><span className="wm-int">interpreter</span>
        </a>
        <p className="masthead-sub">Finds the Python a student is running in their head.</p>
        <nav className="tabs" aria-label="Sections">
          {TABS.map((t) => (
            <a key={t.id} href={`#/${t.id}`} className={`tab ${route === t.id ? 'is-on' : ''}`} aria-current={route === t.id ? 'page' : undefined}>
              <span className="tab-label">{t.label}</span>
              <span className="tab-hint">{t.hint}</span>
            </a>
          ))}
        </nav>
      </header>
      <main className="page" key={route}>
        {route === 'diagnose' && <Diagnose session={session} setSession={setSession} openReplay={openReplay} />}
        {route === 'replay' && <Replay target={target} setTarget={setTarget} />}
        {route === 'audit' && <Audit openReplay={openReplay} />}
        {route === 'evidence' && <Evidence />}
        {route === 'catalogue' && <Catalogue openReplay={openReplay} />}
      </main>
      <footer className="colophon">
        <span>Runs entirely in your browser. No accounts, no servers, nothing a student types leaves the page.</span>
        <span>Built for ConstructEd 2026</span>
      </footer>
    </div>
  )
}
