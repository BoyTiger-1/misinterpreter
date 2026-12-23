import { useEffect, useRef, useState } from 'react'
import { MIS_IDS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { answer, printed, start, summarize, type SessionState } from '../engine/session'
import { MAX_QUESTIONS } from '../engine/diagnose'
import { SuspectField } from './Machines'

// One simulated student, answered live through the real engine, using the evaluation's harsh settings:
// each held belief is applied 75% of the time and 12% of answers get a slip.
const APPLY = 0.75, SLIP = 0.12

function pickMind(): MisId[] {
  const r = Math.random()
  const n = r < 0.2 ? 0 : r < 0.7 ? 1 : 2
  const out: MisId[] = []
  while (out.length < n) { const id = MIS_IDS[Math.floor(Math.random() * MIS_IDS.length)]; if (!out.includes(id)) out.push(id) }
  return out
}

export function LiveSim() {
  const [mind, setMind] = useState<MisId[]>(() => pickMind())
  const [s, setS] = useState<SessionState>(() => start())
  const [running, setRunning] = useState(false)
  const t = useRef<number | null>(null)

  useEffect(() => {
    if (!running || s.finished || !s.current) { if (s.finished) setRunning(false); return }
    t.current = window.setTimeout(() => {
      const applied = mind.filter(() => Math.random() < APPLY)
      let a = printed(s.current!.item.code, applied)
      if (Math.random() < SLIP) a = a.replace(/\d/, (d) => String((Number(d) + 1) % 10))
      setS(answer(s, a, MAX_QUESTIONS))
    }, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : 420)
    return () => { if (t.current) window.clearTimeout(t.current) }
  }, [running, s, mind])

  const go = () => { const m = pickMind(); setMind(m); setS(start()); setRunning(true) }
  const sum = s.finished ? summarize(s) : null
  const names = (ids: MisId[]) => ids.length ? ids.map((id) => MIS_BY_ID[id].short).join(' + ') : 'no wrong rule'
  const hit = sum ? sum.likely.filter((id) => mind.includes(id)).length : 0

  return (
    <section className="live" aria-label="One simulated student, live">
      <div className="live-text">
        <p className="live-k">One simulated student, answered live</p>
        <p className="live-big">{sum ? (sum.likely.length === mind.length && hit === mind.length ? '✓ Exactly right.' : hit > 0 ? 'Partly right.' : mind.length === 0 && sum.likely.length === 0 ? '✓ Exactly right.' : 'Missed this time.') : running ? `Question ${s.turns.length + 1}…` : 'Press run to watch the suspects narrow.'}</p>
        <dl className="live-dl">
          <dt>Secretly holds</dt><dd className="head">{running || sum ? names(mind) : 'hidden until it runs'}</dd>
          <dt>Engine flagged</dt><dd>{sum ? names(sum.likely) : '…'}</dd>
          <dt>Questions</dt><dd>{s.turns.length} of at most {MAX_QUESTIONS}</dd>
        </dl>
        <button className="btn btn-ink" onClick={go} disabled={running}>{sum ? 'Run another student' : running ? 'Running…' : 'Run a simulated student'}</button>
        <p className="fine">Same simulator as the numbers below: beliefs applied {Math.round(APPLY * 100)}% of the time, {Math.round(SLIP * 100)}% slips. One run is luck; the charts below average 400.</p>
      </div>
      <SuspectField probs={s.belief.probs()} answered={s.turns.length} />
    </section>
  )
}
