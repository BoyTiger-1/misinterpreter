import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Replay } from './ui/Replay'
import { Evidence } from './ui/Evidence'
import { Library } from './ui/Library'
import { Home } from './ui/Home'
import { Practice, MySessions, SessionPage } from './ui/Practice'
import { Join } from './ui/Join'
import { Classes, RunOnDevice, StudentPage } from './ui/Classes'
import { StacksPage } from './ui/Stacks'
import { Collect } from './ui/Collect'
import { MarkBook } from './ui/MarkBook'
import { Tomorrow } from './ui/Tomorrow'
import { Check } from './ui/Check'
import { Studio } from './ui/Studio'
import { DataPage } from './ui/DataPage'
import { Fix } from './ui/Fix'
import { Handout } from './ui/Handout'
import { Help } from './ui/Help'
import { Icon, cleanName } from './ui/kit'
import { useData } from './store'
import type { MisId } from './engine/misconceptions'

export interface ReplayTarget { code: string; machine: MisId[]; title?: string; answer?: string }
export const REPO = 'https://github.com/BoyTiger-1/misinterpreter'

function parse(): string[] {
  return window.location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map((s) => { try { return decodeURIComponent(s) } catch { return s } })
}
export function go(path: string) { window.location.hash = path }

type Tab = { key: string; label: string; path: string; tone: string }
const REF: Tab[] = [
  { key: 'studio', label: 'Questions', path: '/studio', tone: 'lilac' },
  { key: 'beliefs', label: '20 wrong rules', path: '/beliefs', tone: 'pink' },
  { key: 'replay', label: 'Side by side', path: '/replay', tone: 'sky' },
  { key: 'method', label: 'Does it work?', path: '/method', tone: 'lime' },
  { key: 'data', label: 'Your data', path: '/data', tone: 'yellow' },
  { key: 'help', label: 'Help', path: '/help', tone: 'white' },
]
const classTabs = (id: string): Tab[] => [
  { key: 'collect', label: 'Collect', path: `/class/${id}/collect`, tone: 'sky' },
  { key: 'stacks', label: 'Stacks', path: `/class/${id}`, tone: 'white' },
  { key: 'marks', label: 'Mark book', path: `/class/${id}/marks`, tone: 'lime' },
  { key: 'tomorrow', label: 'Tomorrow', path: `/class/${id}/tomorrow`, tone: 'yellow' },
  { key: 'check', label: 'Check again', path: `/class/${id}/check`, tone: 'pink' },
]

export default function App() {
  const [seg, setSeg] = useState<string[]>(parse)
  const [target, setTarget] = useState<ReplayTarget | null>(null)
  const [menu, setMenu] = useState(false)
  const data = useData()
  useEffect(() => {
    const on = () => {
      setMenu(false)
      const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<unknown>; ready: Promise<unknown> } }
      const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const swap = () => { flushSync(() => setSeg(parse())); window.scrollTo(0, 0) }
      if (doc.startViewTransition && !reduce && document.visibilityState === 'visible') { const t = doc.startViewTransition(swap); t.ready.catch(() => undefined); t.finished.catch(() => undefined) } else swap()
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const openReplay = (t: ReplayTarget) => { setTarget(t); go('/replay') }
  const [a, b, c, d] = seg
  let page, tone = 'white', tabs: Tab[] | null = null, active = ''
  const inClass = (key: string, t: string) => { tabs = classTabs(b); active = key; tone = t }
  const ref = (key: string) => { tabs = REF; active = key; tone = REF.find((x) => x.key === key)!.tone }
  switch (a) {
    case undefined: page = <Home />; tone = 'desk'; break
    case 'practice': page = <Practice />; tone = 'sky'; break
    case 'me': page = b ? <SessionPage id={b} openReplay={openReplay} /> : <MySessions />; tone = 'sky'; break
    case 'join': page = <Join code={b ?? ''} openReplay={openReplay} />; tone = 'sky'; break
    case 'teach': page = <Classes />; tone = 'desk'; break
    case 'class':
      if (c === 's' && d) { page = <StudentPage classId={b} studentId={d} openReplay={openReplay} />; inClass('marks', 'lime') }
      else if (c === 'run') { page = <RunOnDevice classId={b} />; inClass('collect', 'sky') }
      else if (c === 'collect') { page = <Collect classId={b} />; inClass('collect', 'sky') }
      else if (c === 'marks') { page = <MarkBook classId={b} />; inClass('marks', 'lime') }
      else if (c === 'tomorrow') { page = <Tomorrow classId={b} openReplay={openReplay} />; inClass('tomorrow', 'yellow') }
      else if (c === 'check') { page = <Check classId={b} />; inClass('check', 'pink') }
      else { page = <StacksPage classId={b} openReplay={openReplay} />; inClass('stacks', 'desk') }
      break
    case 'studio': case 'audit': page = <Studio editId={a === 'studio' ? b : undefined} openReplay={openReplay} />; ref('studio'); break
    case 'replay': page = <Replay target={target} setTarget={setTarget} />; ref('replay'); break
    case 'method': page = <Evidence />; ref('method'); break
    case 'beliefs': page = <Library id={b} openReplay={openReplay} />; ref('beliefs'); break
    case 'fix': page = <Fix id={b ?? ''} openReplay={openReplay} />; ref('beliefs'); break
    case 'handout': page = <Handout id={b ?? ''} classId={c} openReplay={openReplay} />; if (c && data.classes.some((x) => x.id === c)) { tabs = classTabs(c); active = 'tomorrow'; tone = 'yellow' } else ref('beliefs'); break
    case 'data': page = <DataPage />; ref('data'); break
    case 'help': page = <Help />; ref('help'); break
    default: page = <NotFound />
  }
  const cls = a === 'class' ? data.classes.find((x) => x.id === b) : undefined
  if (a === 'class' && !cls) { tabs = null; page = <ClassMissing />; tone = 'white' }
  const student = a === 'join' || a === 'practice' || a === 'me' || (a === 'class' && c === 'run')
  useEffect(() => {
    const label = tabs?.find((t) => t.key === active)?.label
    document.title = [cls && cleanName(cls), label].filter(Boolean).join(' · ') + (cls || label ? ' · ' : '') + 'Misinterpreter'
  })

  return (
    <div className={`shell tone-${tone} ${a === undefined ? 'is-home' : ''}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus() }}>Skip to content</a>
      <header className="top no-print">
        <a className="plate" href="#/" aria-label="Misinterpreter, back to the desk">Misinterpreter</a>
        {tabs && (
          <nav className={`tabs n${(tabs as Tab[]).length}`} aria-label={cls ? cleanName(cls) : 'Reference'}>
            {(tabs as Tab[]).map((t) => <a key={t.key} href={`#${t.path}`} className={`tab t-${t.tone}`} aria-current={t.key === active ? 'page' : undefined}>{t.label}</a>)}
          </nav>
        )}
        <button className="menu-btn" onClick={() => setMenu(true)} aria-haspopup="dialog"><Icon n="menu" />Menu</button>
      </header>
      <main id="main" tabIndex={-1} className={tone === 'desk' ? 'desk-main' : 'folder'} key={seg.join('/')}>{page}</main>
      {a !== undefined && (
        <footer className="foot no-print">
          <span>{student ? 'Your answers stay on this device until you choose to send them.' : 'Student work stays in this browser. There is no account and no server.'}</span>
          <span><a href="#/help">Help</a><a href="#/method">How we know</a><a href="#/data">Privacy and backup</a><a href={REPO}>Source code</a></span>
        </footer>
      )}
      {menu && <Drawer close={() => setMenu(false)} />}
    </div>
  )
}

function Drawer({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const data = useData()
  useEffect(() => { const el = ref.current!; if (!el.open) el.showModal() }, [])
  const L = ({ to, children, note }: { to: string; children: string; note: string }) => <li><a href={`#${to}`} onClick={() => { if (window.location.hash === `#${to}`) close() }}><b>{children}</b><span>{note}</span></a></li>
  return (
    <dialog className="drawer" ref={ref} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) close() }} aria-label="Menu">
      <div className="drawer-in">
        <button className="btn drawer-close" onClick={close}><Icon n="close" />Close</button>
        <section><h2>Your classes</h2><ul>
          {data.classes.slice(0, 5).map((c) => <L key={c.id} to={`/class/${c.id}`} note={`${c.students.length} handed in`}>{cleanName(c)}</L>)}
          <L to="/teach" note="Start one, or see them all">All classes</L>
        </ul></section>
        <section><h2>Teacher’s shelf</h2><ul>
          <L to="/studio" note="Write one and see what it can catch">Questions</L>
          <L to="/beliefs" note="Each with a lesson sheet to print">20 wrong rules</L>
          <L to="/replay" note="Step through a program both ways">Side by side</L>
        </ul></section>
        <section><h2>For students</h2><ul>
          <L to="/practice" note="No class needed">Practise alone</L>
          <L to="/me" note="Saved on this device">Past work</L>
        </ul></section>
        <section><h2>About</h2><ul>
          <L to="/method" note="How it was tested, and its limits">Does it work?</L>
          <L to="/data" note="Where work is kept, backup, delete">Your data</L>
          <L to="/help" note="How to use it, printing, contact">Help</L>
        </ul></section>
      </div>
    </dialog>
  )
}

function NotFound() {
  return <div className="blank"><div><h1 className="h1">There’s no page here.</h1><p className="lead">If a teacher sent you this link, ask them to copy it again. Long links can get cut off.</p><a className="btn main" href="#/">Back to the desk</a></div></div>
}
function ClassMissing() {
  return <div className="blank"><div><h1 className="h1">That class isn’t on this device.</h1><p className="lead">Classes are kept in the browser they were made in. If you made it on another computer, move it across with a backup file.</p><div className="row"><a className="btn main" href="#/teach">Your classes</a><a className="btn" href="#/data">Restore a backup</a></div></div></div>
}
