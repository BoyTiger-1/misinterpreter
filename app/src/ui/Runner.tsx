import { useEffect, useMemo, useRef, useState } from 'react'
import { Code } from './Code'
import { MISCONCEPTIONS, MIS_BY_ID } from '../engine/misconceptions'
import { answer, finish, printed, start, type SessionState, type Turn } from '../engine/session'
import type { Item } from '../engine/items'
import { handOf } from '../desk/hands'
import { PERSONAS } from './personas'
import { SuspectField } from './Machines'
import { pct } from './kit'

// A student's side: one question at a time on one sheet of paper.
export function Runner({ pool, maxQ, onDone, demo = true, engineDefault = true, who = 'You' }: {
  pool: Item[]; maxQ: number; onDone: (s: SessionState) => void; demo?: boolean; engineDefault?: boolean; who?: string
}) {
  const [s, setS] = useState<SessionState>(() => start(pool))
  const [draft, setDraft] = useState('')
  const [last, setLast] = useState<Turn | null>(null)
  const [personaId, setPersonaId] = useState('maya')
  const [showEngine, setShowEngine] = useState(engineDefault)
  const persona = PERSONAS.find((p) => p.id === personaId)!
  const marg = useMemo(() => s.belief.marginals(), [s.belief])
  const probs = useMemo(() => s.belief.probs(), [s.belief])
  const box = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)
  useEffect(() => { if (s.finished && !done.current) { done.current = true; onDone(s) } }, [s, onDone])
  function submit() {
    if (!draft.trim()) return
    const n = answer(s, draft, maxQ)
    setLast(n.turns[n.turns.length - 1]); setS(n); setDraft(''); box.current?.focus()
  }
  function autoRun() {
    let x = start(pool)
    while (!x.finished && x.current) x = answer(x, printed(x.current.item.code, persona.mind), maxQ)
    setS(x)
  }
  const item = s.current?.item
  const n = s.turns.length
  if (!item) return <p className="lead">Marking your answers…</p>
  const hand = handOf(who).css
  return (
    <div className={`exam ${showEngine ? 'with-engine' : ''}`}>
      <section className="sheet q-sheet" key={item.id}>
        <div className="q-top"><span>Question {n + 1}</span><span>at most {maxQ}</span></div>
        <div className="q-bar" role="progressbar" aria-valuemin={0} aria-valuemax={maxQ} aria-valuenow={n} aria-label="Questions answered">{Array.from({ length: maxQ }, (_, i) => <i key={i} className={i < n ? 'on' : i === n ? 'now' : ''} />)}</div>
        <h1 className="h2">What does this print?</h1>
        <Code code={item.code} />
        <label className="k" htmlFor="answer">Your answer, one line for each line it prints. If it crashes, write “error”.</label>
        <textarea id="answer" ref={box} className={`write ${hand}`} rows={Math.max(2, draft.split('\n').length)} value={draft} spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit() }} />
        <div className="row"><button className="btn main" onClick={submit} disabled={!draft.trim()}>Check my answer</button>{n >= 3 && <button className="btn" onClick={() => setS(finish(s))}>Stop and see my results</button>}</div>
      </section>
      <div className="q-side">
        <div aria-live="polite">{last && (
          <div className={`sheet last ${last.correct ? 'ok' : ''}`} key={n}>
            <p className="k">Last one: {last.item.title}</p>
            {last.correct ? <p className="last-ok"><span className="tick" aria-hidden="true">✓</span>Right. That is exactly what Python prints.</p> : (
              <><div className="two-outs"><div><span className="k">You wrote</span><pre className={`wrote ringed ${hand}`}>{last.answer}</pre></div><div><span className="k">Python prints</span><pre className="redpen">{last.pythonOut}</pre></div></div>
                <p>{last.exactMachines.length ? <>A known wrong rule gives your exact answer: <b>{last.exactMachines.slice(0, 2).map((m) => m.map((id) => MIS_BY_ID[id].short).join(' + ')).join(', or ')}</b>.</> : 'No known wrong rule gives that answer. Maybe a slip.'}</p></>)}
          </div>)}</div>
        {demo && <div className="demo sheet">
          <p>Just looking? Answer as a made-up student.</p>
          <label className="field" htmlFor="persona"><span className="sr-only">Made-up student</span><select id="persona" value={personaId} onChange={(e) => setPersonaId(e.target.value)}>{PERSONAS.map((p) => <option key={p.id} value={p.id}>{p.name}: {p.blurb}</option>)}</select></label>
          <div className="row"><button className="btn" onClick={() => setDraft(printed(item.code, persona.mind))}>Fill in this one</button><button className="btn" onClick={autoRun}>Finish as {persona.name}</button></div>
          <label className="tickbox"><input type="checkbox" checked={showEngine} onChange={(e) => setShowEngine(e.target.checked)} />Show the working</label>
        </div>}
        {showEngine && <aside className="sheet engine"><h2 className="h3">What still fits</h2>
          <SuspectField probs={probs} answered={n} />
          <ul className="top-rules">{[...MISCONCEPTIONS].sort((a, b) => marg[b.id] - marg[a.id]).slice(0, 4).map((m) => <li key={m.id}><span>{m.short}</span><b>{pct(marg[m.id])}</b></li>)}</ul></aside>}
      </div>
    </div>
  )
}
