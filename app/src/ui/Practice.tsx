import { useCallback, useMemo, useState } from 'react'
import { Runner } from './Runner'
import { Report } from './Report'
import { ITEMS } from '../engine/items'
import { replayAnswers, summarize, type SessionState } from '../engine/session'
import { MAX_QUESTIONS } from '../engine/diagnose'
import { MIS_BY_ID } from '../engine/misconceptions'
import { download, encode, poolOf, resultPayload, setData, uid, useData, type SavedSession } from '../store'
import { Blank, cleanName, day, Hand, Icon, plural } from './kit'
import { go, type ReplayTarget } from '../App'

export function saveSession(s: SessionState, extra: Partial<SavedSession> & { bankIds: string[] }): SavedSession {
  const saved: SavedSession = {
    id: uid('s'), name: '', startedAt: s.answers[0]?.at ?? Date.now(), finishedAt: Date.now(), custom: [], answers: s.answers, ...extra,
  }
  setData((d) => ({ ...d, sessions: [saved, ...d.sessions] }))
  return saved
}

export function Practice() {
  const onDone = useCallback((s: SessionState) => { go(`/me/${saveSession(s, { name: 'Practice', bankIds: ITEMS.map((i) => i.id) }).id}`) }, [])
  return <Runner pool={ITEMS} maxQ={MAX_QUESTIONS} onDone={onDone} engineDefault={false} />
}

export function MySessions() {
  const data = useData()
  if (!data.sessions.length) return <Blank title="No past work here yet."><p className="lead">When you finish a set of questions on this device, it is kept here so you can look back.</p><a className="btn main" href="#/practice">Practise now</a></Blank>
  return (
    <div>
      <div className="page-top"><h1 className="h1">Past work</h1><p className="lead">Kept only in this browser.</p></div>
      <ul className="past">{data.sessions.map((s) => <Past key={s.id} s={s} />)}</ul>
      <a className="btn main" href="#/practice">Practise again</a>
    </div>
  )
}
function Past({ s }: { s: SavedSession }) {
  const sum = useMemo(() => summarize(replayAnswers(poolOf(s), s.answers)), [s])
  return <li><a className="sheet" href={`#/me/${s.id}`}><b><Hand name={s.name || 'Practice'}>{s.name || 'Practice'}</Hand></b><span>{s.className ? cleanName({ name: s.className }) : 'On your own'}, {day(s.finishedAt)}</span><span>{sum.correct} of {sum.total} right. {sum.likely.length ? sum.likely.map((id) => MIS_BY_ID[id].short).join(', ') : 'No wrong rule stands out.'}</span></a></li>
}

export function SessionPage({ id, openReplay }: { id: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const s = data.sessions.find((x) => x.id === id)
  const state = useMemo(() => (s ? replayAnswers(poolOf(s), s.answers) : null), [s])
  if (!s || !state) return <Blank title="That work isn’t on this device."><p className="lead">It may have been deleted.</p><a className="btn main" href="#/me">Past work</a></Blank>
  const remove = () => {
    if (!confirm('Delete this work from this device?')) return
    setData((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== id) })); go('/me')
  }
  return (
    <>
      {s.classId && <SendResults s={s} />}
      <Report state={state} who={s.classId ? s.name : undefined} meta={`${s.className ? cleanName({ name: s.className }) : 'Practice'}, ${day(s.finishedAt)}, ${plural(state.turns.length, 'question')}`} openReplay={openReplay}
        actions={<>{!s.classId && <a className="btn main" href="#/practice">Practise again</a>}<button className="btn quiet" onClick={remove}>Delete</button></>} />
    </>
  )
}

function SendResults({ s }: { s: SavedSession }) {
  const data = useData()
  const local = data.classes.find((c) => c.id === s.classId)
  const already = local?.students.some((x) => x.id === s.id)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  async function copy() {
    const c = await encode(resultPayload(s)); setCode(c)
    try { await navigator.clipboard.writeText(c); setMsg('Copied. Paste it where your teacher collects work.') } catch { setMsg('Select the code below and copy it.') }
  }
  const file = () => download(`${(s.name || 'student').replace(/\W+/g, '-')}-${(s.className ?? 'class').replace(/\W+/g, '-')}.misinterpreter.json`, JSON.stringify(resultPayload(s)))
  const addHere = () => setData((d) => ({ ...d, classes: d.classes.map((c) => (c.id === s.classId ? { ...c, students: [...c.students.filter((x) => x.id !== s.id), { id: s.id, name: s.name, submittedAt: s.finishedAt, answers: s.answers, via: 'device' }] } : c)) }))
  return (
    <section className="send no-print">
      <div><h2 className="h2">One more step: hand it in</h2><p>Your teacher can’t see this device. Send your code or file the way you hand in other work.</p></div>
      <div className="row"><button className="btn main" onClick={copy}>Copy my code</button><button className="btn" onClick={file}><Icon n="down" />Save as a file</button>{local && (already ? <span className="ok">Added to the class on this device.</span> : <button className="btn" onClick={addHere}>Add to the class here</button>)}</div>
      {msg && <p className="ok" role="status">{msg}</p>}
      {code && <textarea className="codebox" readOnly rows={3} value={code} onFocus={(e) => e.currentTarget.select()} aria-label="Your code" />}
    </section>
  )
}
