import { useEffect, useMemo, useRef, useState } from 'react'
import { Code } from './Code'
import { MISCONCEPTIONS, MIS_BY_ID } from '../engine/misconceptions'
import { answer, finish, printed, start, type SessionState, type Turn } from '../engine/session'
import type { Item } from '../engine/items'
import { PERSONAS } from './personas'
import { SuspectField } from './Machines'

const pct = (p: number) => (p < 0.005 ? '<1%' : `${Math.round(p * 100)}%`)

// One diagnostic session: question card + (optionally) the engine's live beliefs.
export function Runner({ pool, maxQ, onDone, demo = true, engineDefault = true }: {
  pool: Item[]; maxQ: number; onDone: (s: SessionState) => void; demo?: boolean; engineDefault?: boolean
}) {
  const [s, setS] = useState<SessionState>(() => start(pool))
  const [draft, setDraft] = useState('')
  const [feedback, setFeedback] = useState<Turn | null>(null)
  const [personaId, setPersonaId] = useState('maya')
  const [showEngine, setShowEngine] = useState(engineDefault)
  const persona = PERSONAS.find((p) => p.id === personaId)!
  const marg = useMemo(() => s.belief.marginals(), [s.belief])
  const pNone = useMemo(() => s.belief.pNone(), [s.belief])
  const probs = useMemo(() => s.belief.probs(), [s.belief])
  const box = useRef<HTMLTextAreaElement>(null)
  const done = useRef(false)

  useEffect(() => {
    if (s.finished && !done.current) { done.current = true; onDone(s) }
  }, [s, onDone])

  function submit() {
    if (!draft.trim()) return
    const n = answer(s, draft, maxQ)
    setFeedback(n.turns[n.turns.length - 1])
    setS(n)
    setDraft('')
    box.current?.focus()
  }
  function autoRun() {
    let x = start(pool)
    while (!x.finished && x.current) x = answer(x, printed(x.current.item.code, persona.mind), maxQ)
    setS(x)
  }

  const item = s.current?.item
  const ranked = [...MISCONCEPTIONS].sort((a, b) => marg[b.id] - marg[a.id])
  const n = s.turns.length
  if (!item) return <p className="lede">Working out your report…</p>

  return (
    <>
      {demo && (
        <div className="demo-bar">
          <span className="demo-label">Try it as a sample student:</span>
          <select value={personaId} onChange={(e) => setPersonaId(e.target.value)} aria-label="Sample student">
            {PERSONAS.map((p) => <option key={p.id} value={p.id}>{p.name}, who {p.blurb}</option>)}
          </select>
          <button className="btn btn-ghost" onClick={() => setDraft(printed(item.code, persona.mind))}>Answer this one as {persona.name}</button>
          <button className="btn btn-ghost" onClick={autoRun}>Run {persona.name}'s whole session</button>
          <label className="toggle"><input type="checkbox" checked={showEngine} onChange={(e) => setShowEngine(e.target.checked)} /> show the engine</label>
        </div>
      )}
      <div className={`diag-grid ${showEngine ? '' : 'solo'}`}>
        <section className="qcard" aria-live="polite">
          {feedback && <Feedback turn={feedback} />}
          <div className="qhead">
            <span className="qnum">Question {n + 1}</span>
            <span className="qtitle">{item.title}</span>
            <span className="qmeta">at most {maxQ}</span>
          </div>
          <div className="progress" aria-hidden><span style={{ width: `${(n / maxQ) * 100}%` }} /></div>
          <Code code={item.code} />
          <label className="answer-label" htmlFor="answer">What does it print? One line per line of output. If it crashes, write "error".</label>
          <textarea id="answer" ref={box} className="answer" rows={Math.max(3, draft.split('\n').length + 1)} value={draft} spellCheck={false} autoCapitalize="off" autoCorrect="off"
            placeholder="e.g.  [1, 2, 3]" onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit() }} />
          <div className="qactions">
            <button className="btn btn-ink" onClick={submit} disabled={!draft.trim()}>Check my answer</button>
            <span className="kbd-hint">or ⌘/Ctrl + Enter</span>
            {n >= 3 && <button className="btn btn-ghost right" onClick={() => setS(finish(s))}>Stop and see my report</button>}
          </div>
        </section>
        {showEngine && (
          <aside className="engine">
            <h2 className="engine-title">211 suspects</h2>
            <p className="engine-note">
              Every square is one version of Python: the real one, each wrong rule, and each pair. After {n} answer{n === 1 ? '' : 's'}, the dark ones still fit.
              This question was picked because they disagree about what it prints; it should tell us <b>{(s.current?.eig ?? 0).toFixed(2)} bits</b>.
            </p>
            <SuspectField probs={probs} answered={n} />
            <div className="bar-row none">
              <span className="bar-name">No misconception at all</span>
              <span className="bar-track"><span className="bar-fill fill-py" style={{ width: `${pNone * 100}%` }} /></span>
              <span className="bar-val">{pct(pNone)}</span>
            </div>
            {ranked.slice(0, 6).map((m) => (
              <div className="bar-row" key={m.id}>
                <span className="bar-name" title={m.belief}>{m.short}</span>
                <span className="bar-track"><span className={`bar-fill ${marg[m.id] >= 0.5 ? 'fill-head' : 'fill-muted'}`} style={{ width: `${marg[m.id] * 100}%` }} /></span>
                <span className="bar-val">{pct(marg[m.id])}</span>
              </div>
            ))}
            <p className="engine-foot">{MISCONCEPTIONS.length - 6} more beliefs not shown.</p>
          </aside>
        )}
      </div>
    </>
  )
}

function Feedback({ turn }: { turn: Turn }) {
  return (
    <div className={`feedback ${turn.correct ? 'ok' : 'miss'}`}>
      <div className="fb-head">
        <b>Last question, "{turn.item.title}":</b>{' '}
        {turn.correct ? 'you matched Python exactly.' : turn.exactMachines.length ? 'not what Python prints, but exactly what a specific wrong rule prints.' : 'not what Python prints, and no single wrong rule explains it (maybe a slip).'}
      </div>
      {!turn.correct && (
        <div className="fb-cols">
          <div><span className="fb-k">You wrote</span><pre className="out out-head">{turn.answer}</pre></div>
          <div><span className="fb-k">Python prints</span><pre className="out out-py">{turn.pythonOut}</pre></div>
          {turn.exactMachines.length > 0 && (
            <div className="fb-why"><span className="fb-k">Printed exactly by</span>
              <ul>{turn.exactMachines.slice(0, 3).map((m) => <li key={m.join()}>{m.map((id) => MIS_BY_ID[id].short).join(' + ')}</li>)}</ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
