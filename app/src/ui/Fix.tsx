import { useMemo, useRef, useState } from 'react'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { drillAnswer, drillCurrent, drillStart, STREAK_TO_PASS, type DrillState } from '../engine/practice'
import { Code } from './Code'
import { Split } from './Machines'
import type { ReplayTarget } from '../App'

// Work on one wrong rule: see where it splits from Python, then predict until three in a row are right.
export function Fix({ id, openReplay }: { id: string; openReplay: (t: ReplayTarget) => void }) {
  const m = MIS_BY_ID[id as MisId]
  const [s, setS] = useState<DrillState | null>(null)
  const [draft, setDraft] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const first = useMemo(() => (m ? drillStart(m.id) : null), [m])
  if (!m || !first) return <div className="blank"><div><h1 className="h1">That rule isn’t in the list.</h1><a className="btn main" href="#/beliefs">See all 20</a></div></div>

  const item = s ? drillCurrent(s) : undefined
  const last = s?.turns[s.turns.length - 1]
  const submit = () => { if (s && draft.trim()) { setS(drillAnswer(s, draft)); setDraft(''); box.current?.focus() } }

  return (
    <div className="fix">
      <div className="fix-rule">
        <h1 className="h1">{m.short}</h1>
        <dl className="rule-pair"><dt>The wrong rule</dt><dd className="think">{m.belief}</dd><dt>Python</dt><dd>{m.truth}</dd></dl>
        {s && <div className="streak"><span className="streak-marks" role="img" aria-label={`${s.streak} of ${STREAK_TO_PASS} right in a row`}>{Array.from({ length: STREAK_TO_PASS }, (_, i) => <i key={i} className={i < s.streak ? 'on' : ''}>{i < s.streak ? '✓' : ''}</i>)}</span><p>{STREAK_TO_PASS} right in a row and you’re done. Question {Math.min(s.turns.length + 1, s.queue.length)} of at most {s.queue.length}.</p></div>}
      </div>
      <div className="fix-work">
        {!s && <section className="sheet"><h2 className="h2">See where it goes wrong</h2><Split code={first.example.code} mind={[m.id]} />
          <p>Next, predict up to {first.queue.length} short {first.queue.length === 1 ? 'program' : 'programs'} where this rule gives the wrong answer.</p>
          <div className="row"><button className="btn main" onClick={() => { setS(first); setTimeout(() => box.current?.focus(), 50) }} disabled={first.queue.length === 0}>Start</button><button className="btn" onClick={() => openReplay({ code: first.example.code, machine: [m.id], title: first.example.title })}>Step through it</button></div></section>}
        <div aria-live="polite">{last && (last.correct
          ? !s?.done && <p className="toast"><span className="tick" aria-hidden="true">✓</span>Right. That is what Python prints.</p>
          : <section className="sheet"><h2 className="h3">{last.ruleMatch ? 'That’s the wrong rule at work.' : 'Not what Python prints.'}</h2><p>{last.item.title}{last.ruleMatch ? '' : `: you wrote ${last.answer.replace(/\n/g, ' / ')}`}</p><Split code={last.item.code} mind={[m.id]} wrote={last.ruleMatch ? last.answer : undefined} who={last.ruleMatch ? 'You wrote' : 'With the wrong rule'} /></section>)}</div>
        {s && item && <section className="sheet q-sheet" key={item.id}><h2 className="h2">What does this print?</h2><Code code={item.code} />
          <label className="k" htmlFor="fix-answer">Your answer, one line for each line it prints</label>
          <textarea id="fix-answer" ref={box} className="write hand-a" rows={Math.max(2, draft.split('\n').length)} value={draft} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit() }} />
          <button className="btn main" onClick={submit} disabled={!draft.trim()}>Check</button></section>}
        {s?.done && <section className="sheet fix-done"><h2 className="h1">{s.outcome === 'fixed' ? 'Three in a row. Done.' : 'That’s every question we have.'}</h2>
          <p className="lead">{s.turns.filter((t) => t.correct).length} of {s.turns.length} right{s.outcome === 'fixed' ? ', all on programs where the wrong rule gives a different answer. Old rules can creep back, so try again next week.' : '. Step through the example again, or ask your teacher to go over it.'}</p>
          <ol className="fix-hist">{s.turns.map((t, i) => <li key={i}><span className={t.correct ? 'tick' : 'cross'} aria-hidden="true">{t.correct ? '✓' : '✗'}</span>{t.item.title}<span>{t.correct ? 'right' : t.ruleMatch ? 'the wrong rule' : 'something else'}</span></li>)}</ol>
          <div className="row no-print"><a className="btn main" href="#/beliefs">Pick another rule</a><button className="btn" onClick={() => window.print()}>Print this</button></div></section>}
      </div>
    </div>
  )
}
