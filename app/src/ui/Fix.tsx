import { useMemo, useRef, useState } from 'react'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { drillAnswer, drillCurrent, drillStart, STREAK_TO_PASS, type DrillState } from '../engine/practice'
import { Code } from './Code'
import { SplitStatic } from './Machines'
import type { ReplayTarget } from '../App'

// Work on one wrong rule: see where it splits from Python, then predict until three in a row are right.
export function Fix({ id, openReplay }: { id: string; openReplay: (t: ReplayTarget) => void }) {
  const m = MIS_BY_ID[id as MisId]
  const [s, setS] = useState<DrillState | null>(null)
  const [draft, setDraft] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const first = useMemo(() => (m ? drillStart(m.id) : null), [m])
  if (!m || !first) return <div className="empty"><h1 className="display">That rule isn't in the catalogue.</h1><a className="btn btn-ink" href="#/beliefs">See all 20</a></div>

  const item = s ? drillCurrent(s) : undefined
  const last = s?.turns[s.turns.length - 1]
  const submit = () => { if (s && draft.trim()) { setS(drillAnswer(s, draft)); setDraft(''); box.current?.focus() } }

  return (
    <div className="fix">
      <div className="fix-head">
        <h1 className="display">Work on one rule: {m.short.charAt(0).toLowerCase() + m.short.slice(1)}.</h1>
        <div className="belief-pair fix-pair">
          <p><span className="bp-k head">The wrong rule</span>{m.belief}</p>
          <p><span className="bp-k py">What Python does</span>{m.truth}</p>
        </div>
      </div>

      {!s && (
        <section className="fix-stage">
          <SplitStatic code={first.example.code} mind={[m.id]} rightLabel="Python with this rule" />
          <div className="fix-side">
            <p className="fix-big">They agree until the marked line. From there, the rule changes what gets printed.</p>
            <p>Next you'll predict {first.queue.length} short program{first.queue.length === 1 ? '' : 's'} where this rule would print something different from Python. Get {STREAK_TO_PASS} right in a row and you're done.</p>
            <div className="qactions">
              <button className="btn btn-ink lg" onClick={() => { setS(first); setTimeout(() => box.current?.focus(), 50) }} disabled={first.queue.length === 0}>Start predicting</button>
              <button className="btn" onClick={() => openReplay({ code: first.example.code, machine: [m.id], title: first.example.title })}>Step through it line by line</button>
            </div>
          </div>
        </section>
      )}

      {s && (
        <div className="streak" aria-label={`${s.streak} of ${STREAK_TO_PASS} right in a row`}>
          {Array.from({ length: STREAK_TO_PASS }, (_, i) => <i key={i} className={i < s.streak ? 'on' : ''} />)}
          <span>{s.streak} of {STREAK_TO_PASS} in a row · question {Math.min(s.turns.length + 1, s.queue.length)} of up to {s.queue.length}</span>
        </div>
      )}

      {last && !last.correct && (
        <section className="fix-miss" aria-live="polite">
          <p className="fix-big">{last.ruleMatch ? `≠ That's exactly what the rule prints on "${last.item.title}".` : `≠ Not what Python prints on "${last.item.title}".`}</p>
          {!last.ruleMatch && <p>You wrote <code>{last.answer}</code>. Here is what Python and the rule each print:</p>}
          <SplitStatic code={last.item.code} mind={[m.id]} wrote={last.ruleMatch ? last.answer : undefined} rightLabel={last.ruleMatch ? 'Your Python' : 'Python with this rule'} size="sm" />
        </section>
      )}
      {last && last.correct && !s?.done && <p className="fix-ok" aria-live="polite">✓ Right: Python prints {last.python.includes('\n') ? 'that' : <code>{last.python}</code>}.</p>}

      {s && item && (
        <section className="fix-q">
          <h2 className="qtitle">{item.title}</h2>
          <Code code={item.code} />
          <label className="answer-label" htmlFor="fix-answer">What does it print? One line per line of output.</label>
          <textarea id="fix-answer" ref={box} className="answer dashed" rows={Math.max(2, draft.split('\n').length + 1)} value={draft} spellCheck={false} autoCapitalize="off" autoCorrect="off"
            onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit() }} />
          <div className="qactions"><button className="btn btn-ink" onClick={submit} disabled={!draft.trim()}>Check</button><span className="kbd-hint">or ⌘/Ctrl + Enter</span></div>
        </section>
      )}

      {s?.done && (
        <section className="fix-done printable">
          <h2 className="display-2">{s.outcome === 'fixed' ? `${STREAK_TO_PASS} in a row. Python wins this one.` : 'Out of questions for this rule.'}</h2>
          <p className="lede">
            {s.outcome === 'fixed'
              ? `You predicted Python correctly on ${s.turns.filter((t) => t.correct).length} of ${s.turns.length} programs where this rule would have printed something else. Rules like this can come back under pressure, so a check next week is worth it.`
              : `You got ${s.turns.filter((t) => t.correct).length} of ${s.turns.length} right. The bank has no more questions for this rule; step through the replay once more, or ask your teacher to go over it.`}
          </p>
          <ol className="history">
            {s.turns.map((t, i) => (
              <li key={i} className={t.correct ? 'ok' : 'miss'}><span className="h-title">{t.item.title}</span><span className="h-verdict">{t.correct ? 'matches Python' : t.ruleMatch ? 'the rule' : 'something else'}</span></li>
            ))}
          </ol>
          <div className="qactions no-print">
            <button className="btn" onClick={() => window.print()}>Print this page</button>
            <a className="btn" href="#/beliefs">Pick another rule</a>
            <a className="btn btn-ink" href="#/practice">Take a full diagnosis</a>
          </div>
        </section>
      )}
    </div>
  )
}
