import { useCallback, useMemo, useState } from 'react'
import { Runner } from './Runner'
import { Report } from './Report'
import { ITEMS } from '../engine/items'
import { replayAnswers, summarize, type SessionState } from '../engine/session'
import { MAX_QUESTIONS } from '../engine/diagnose'
import { MIS_BY_ID } from '../engine/misconceptions'
import { download, encode, poolOf, resultPayload, setData, uid, useData, type SavedSession } from '../store'
import { go, type ReplayTarget } from '../App'

export function saveSession(s: SessionState, extra: Partial<SavedSession> & { bankIds: string[] }): SavedSession {
  const saved: SavedSession = {
    id: uid('s'), name: '', startedAt: s.answers[0]?.at ?? Date.now(), finishedAt: Date.now(), custom: [], answers: s.answers, ...extra,
  }
  setData((d) => ({ ...d, sessions: [saved, ...d.sessions] }))
  return saved
}

export function Practice() {
  const onDone = useCallback((s: SessionState) => {
    const saved = saveSession(s, { name: 'Practice', bankIds: ITEMS.map((i) => i.id) })
    go(`/me/${saved.id}`)
  }, [])
  return (
    <div className="diag">
      <section className="diag-intro">
        <p className="eyebrow">Practice on your own</p>
        <h1 className="display">What will this print?</h1>
        <p className="lede">
          Type what you think each program prints. Every answer is checked against Python and against 211 deliberately broken versions
          of Python, each built from a misconception researchers have seen in real students. The broken version that prints exactly
          what you wrote is our best guess at the Python running in your head. Your session is saved on this device.
        </p>
      </section>
      <Runner pool={ITEMS} maxQ={MAX_QUESTIONS} onDone={onDone} />
    </div>
  )
}

export function MySessions() {
  const data = useData()
  if (!data.sessions.length) {
    return (
      <div className="empty">
        <p className="eyebrow">My sessions</p>
        <h1 className="display">No sessions on this device yet.</h1>
        <p className="lede">Finished practice sessions and class sessions you take here are saved in this browser so you can look back at them.</p>
        <a className="btn btn-ink" href="#/practice">Start a practice session</a>
      </div>
    )
  }
  return (
    <div>
      <p className="eyebrow">My sessions</p>
      <h1 className="display">Your past sessions</h1>
      <p className="lede">Stored only in this browser. Open one to see the report again or send it to a teacher.</p>
      <div className="cards">
        {data.sessions.map((s) => <SessionCard key={s.id} s={s} />)}
      </div>
    </div>
  )
}

function SessionCard({ s }: { s: SavedSession }) {
  const sum = useMemo(() => summarize(replayAnswers(poolOf(s), s.answers)), [s])
  return (
    <a className="card" href={`#/me/${s.id}`}>
      <span className="card-k">{s.className ? `Class: ${s.className}` : 'Practice'} · {new Date(s.finishedAt).toLocaleDateString()}</span>
      <span className="card-title">{s.name || 'Practice'}</span>
      <span className="card-body">{sum.correct}/{sum.total} matched Python. {sum.likely.length ? `Found: ${sum.likely.map((id) => MIS_BY_ID[id].short).join(', ')}.` : 'No wrong rule stood out.'}</span>
    </a>
  )
}

export function SessionPage({ id, openReplay }: { id: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const s = data.sessions.find((x) => x.id === id)
  const state = useMemo(() => (s ? replayAnswers(poolOf(s), s.answers) : null), [s])
  if (!s || !state) return <div className="empty"><h1 className="display">Session not found.</h1><p className="lede">It may have been deleted from this device.</p><a className="btn btn-ink" href="#/me">My sessions</a></div>
  const remove = () => {
    if (!confirm('Delete this session from this device?')) return
    setData((d) => ({ ...d, sessions: d.sessions.filter((x) => x.id !== id) }))
    go('/me')
  }
  return (
    <div>
      <p className="eyebrow no-print"><a href="#/me">My sessions</a> / {s.className ? s.className : 'Practice'}</p>
      {s.classId && <SendResults s={s} />}
      <Report state={state} meta={`${s.className ? s.className + ' · ' : ''}${new Date(s.finishedAt).toLocaleString()} · ${state.turns.length} questions`}
        openReplay={openReplay}
        actions={<>
          {!s.classId && <a className="btn btn-ink" href="#/practice">Practice again</a>}
          <button className="btn btn-ghost" onClick={remove}>Delete</button>
        </>} />
    </div>
  )
}

export function SendResults({ s }: { s: SavedSession }) {
  const data = useData()
  const local = data.classes.find((c) => c.id === s.classId)
  const already = local?.students.some((x) => x.id === s.id)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  async function copy() {
    const c = await encode(resultPayload(s))
    setCode(c)
    try { await navigator.clipboard.writeText(c); setMsg('Copied. Paste it wherever your teacher collects work: an email, a form, your LMS.') } catch { setMsg('Select the code below and copy it.') }
  }
  function file() {
    download(`${(s.name || 'student').replace(/\W+/g, '-')}-${(s.className ?? 'class').replace(/\W+/g, '-')}.misinterpreter.json`, JSON.stringify(resultPayload(s)))
  }
  function addHere() {
    setData((d) => ({ ...d, classes: d.classes.map((c) => c.id === s.classId ? { ...c, students: [...c.students.filter((x) => x.id !== s.id), { id: s.id, name: s.name, submittedAt: s.finishedAt, answers: s.answers, via: 'device' }] } : c) }))
  }
  return (
    <section className="send no-print">
      <h2 className="send-title">Send your results to {s.className}</h2>
      <p>Your teacher's page can't see this device, so send them your result one of these ways.</p>
      <div className="send-actions">
        <button className="btn btn-ink" onClick={copy}>Copy result code</button>
        <button className="btn btn-ghost" onClick={file}>Download result file</button>
        {local && (already ? <span className="ok-note">Added to the class on this device.</span> : <button className="btn btn-ghost" onClick={addHere}>Add to the class on this device</button>)}
      </div>
      {msg && <p className="ok-note" role="status">{msg}</p>}
      {code && <textarea className="answer code-out" readOnly rows={3} value={code} onFocus={(e) => e.currentTarget.select()} aria-label="Your result code" />}
    </section>
  )
}
