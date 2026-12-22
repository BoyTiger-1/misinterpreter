import { useEffect, useState } from 'react'
import { Replay } from './ui/Replay'
import { Evidence } from './ui/Evidence'
import { Catalogue } from './ui/Catalogue'
import { Home } from './ui/Home'
import { Practice, MySessions, SessionPage } from './ui/Practice'
import { Join } from './ui/Join'
import { Classes, ClassDashboard, StudentPage, RunOnDevice } from './ui/Teach'
import { Studio } from './ui/Studio'
import { DataPage } from './ui/DataPage'
import { Fix } from './ui/Fix'
import { Handout } from './ui/Handout'
import { flushSync } from 'react-dom'
import type { MisId } from './engine/misconceptions'

export interface ReplayTarget { code: string; machine: MisId[]; title?: string; answer?: string }

const NAV: { path: string; label: string; hint: string; match: string[] }[] = [
  { path: '/practice', label: 'Practice', hint: 'students', match: ['practice', 'me', 'join'] },
  { path: '/teach', label: 'Classes', hint: 'teachers', match: ['teach', 'class'] },
  { path: '/studio', label: 'Question studio', hint: 'write & audit', match: ['studio', 'audit'] },
  { path: '/replay', label: 'Replay', hint: 'two machines', match: ['replay'] },
  { path: '/method', label: 'Does it work?', hint: 'evaluation', match: ['method'] },
  { path: '/beliefs', label: 'The 20 beliefs', hint: 'catalogue', match: ['beliefs', 'fix', 'handout'] },
]

function parse(): string[] {
  return window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
}
export function go(path: string) { window.location.hash = path }

export default function App() {
  const [seg, setSeg] = useState<string[]>(parse)
  const [target, setTarget] = useState<ReplayTarget | null>(null)
  useEffect(() => {
    const on = () => {
      const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      if (doc.startViewTransition && !reduce) doc.startViewTransition(() => flushSync(() => setSeg(parse())))
      else setSeg(parse())
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const key = seg.join('/')
  useEffect(() => { window.scrollTo(0, 0) }, [key])

  const openReplay = (t: ReplayTarget) => { setTarget(t); go('/replay') }
  const [a, b, c, d] = seg
  let page
  switch (a) {
    case undefined: page = <Home />; break
    case 'practice': page = <Practice />; break
    case 'me': page = b ? <SessionPage id={b} openReplay={openReplay} /> : <MySessions />; break
    case 'join': page = <Join code={b ?? ''} openReplay={openReplay} />; break
    case 'teach': page = <Classes />; break
    case 'class':
      page = c === 's' && d ? <StudentPage classId={b} studentId={d} openReplay={openReplay} />
        : c === 'run' ? <RunOnDevice classId={b} />
        : <ClassDashboard classId={b} openReplay={openReplay} />
      break
    case 'studio': page = <Studio editId={b} openReplay={openReplay} />; break
    case 'audit': page = <Studio openReplay={openReplay} />; break
    case 'replay': page = <Replay target={target} setTarget={setTarget} />; break
    case 'method': page = <Evidence />; break
    case 'beliefs': page = <Catalogue openReplay={openReplay} />; break
    case 'data': page = <DataPage />; break
    case 'fix': page = <Fix id={b ?? ''} openReplay={openReplay} />; break
    case 'handout': page = <Handout id={b ?? ''} classId={c} openReplay={openReplay} />; break
    default: page = <NotFound />
  }

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <header className="masthead no-print">
        <a className="wordmark" href="#/" aria-label="Misinterpreter, home"><span className="wm-mark" aria-hidden="true"><i /><i /></span>Misinterpreter</a>
        <p className="masthead-sub">Finds the Python a student is running in their head.</p>
        <nav className="tabs" aria-label="Sections">
          {NAV.map((t) => {
            const on = t.match.includes(a ?? '')
            return (
              <a key={t.path} href={`#${t.path}`} className={`tab ${on ? 'is-on' : ''}`} aria-current={on ? 'page' : undefined}>
                <span className="tab-label">{t.label}</span>
                <span className="tab-hint">{t.hint}</span>
              </a>
            )
          })}
        </nav>
      </header>
      <main id="main" tabIndex={-1} className="page" key={key}>{page}</main>
      <footer className="colophon no-print">
        <span>Runs entirely in your browser. Classes, questions and results are stored on this device; nothing is sent to a server.</span>
        <span><a href="#/me">My sessions</a> · <a href="#/data">Your data</a> · <a href="#/method">Method</a></span>
      </footer>
    </div>
  )
}

function NotFound() {
  return (
    <div className="empty">
      <h1 className="display">Nothing here.</h1>
      <p className="lede">That link doesn't match a page. If a teacher sent it, ask them to copy the join link again.</p>
      <a className="btn btn-ink" href="#/">Go to the start</a>
    </div>
  )
}
