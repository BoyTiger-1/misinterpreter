import { useState } from 'react'
import evalData from '../data/eval.json'
import { ITEMS } from '../engine/items'
import { MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { LiveSim } from './LiveSim'

type Pt = { k: number; exact: number; precision: number; recall: number; f1: number; possiblePrecision: number; possibleRecall: number }
const D = evalData as unknown as {
  n: number; maxQuestions: number; simApply: number; simSlip: number; threshold: number; items: number; machines: number
  adaptive: Pt[]; random: Pt[]; perMisconception: Record<MisId, { tp: number; fp: number; fn: number }>; cleanStudentFalseAlarms: number
}
const pc = (x: number) => `${Math.round(x * 100)}%`

function LineChart({ title, metric, note }: { title: string; metric: keyof Pt; note: string }) {
  const [hover, setHover] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  const W = 520, H = 260, L = 44, R = 86, T = 16, B = 40
  const ks = D.adaptive.map((p) => p.k)
  const x = (k: number) => L + ((k - 1) / (ks.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - v) * (H - T - B)
  const path = (s: Pt[]) => s.map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(p[metric] as number).toFixed(1)}`).join(' ')
  const a = D.adaptive, r = D.random
  const last = a.length - 1
  const at = D.maxQuestions - 1
  return (
    <figure className="chart">
      <div className="chart-head">
        <figcaption><b>{title}</b><span>{note}</span></figcaption>
        <button className="link" onClick={() => setTable(!table)}>{table ? 'chart' : 'table'}</button>
      </div>
      {table ? (
        <table className="dtable"><thead><tr><th>Questions</th><th>Adaptive</th><th>Random order</th></tr></thead>
          <tbody>{a.map((p, i) => <tr key={p.k}><td>{p.k}</td><td>{pc(p[metric] as number)}</td><td>{pc(r[i][metric] as number)}</td></tr>)}</tbody></table>
      ) : (
        <div className="chart-wrap">
          <svg viewBox={`0 0 ${W} ${H}`} onMouseLeave={() => setHover(null)}
            onMouseMove={(e) => {
              const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
              const px = ((e.clientX - rect.left) / rect.width) * W
              const k = Math.round(((px - L) / (W - L - R)) * (ks.length - 1)) + 1
              setHover(Math.max(1, Math.min(ks.length, k)))
            }} role="img" aria-label={title}>
            {[0, 0.25, 0.5, 0.75, 1].map((v) => (
              <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="grid" /><text x={L - 8} y={y(v) + 4} className="axis" textAnchor="end">{pc(v)}</text></g>
            ))}
            {[1, 5, 10, 15, 20].map((k) => <text key={k} x={x(k)} y={H - B + 18} className="axis" textAnchor="middle">{k}</text>)}
            <text x={(L + W - R) / 2} y={H - 6} className="axis" textAnchor="middle">questions answered</text>
            <line x1={x(D.maxQuestions)} x2={x(D.maxQuestions)} y1={T} y2={H - B} className="marker" />
            <text x={x(D.maxQuestions) + 4} y={T + 10} className="axis">app's cap</text>
            <path d={path(r)} className="ln ln-base" />
            <path d={path(a)} className="ln ln-main" />
            <text x={x(a[last].k) + 8} y={y(a[last][metric] as number) + 4} className="dl dl-main">Adaptive</text>
            <text x={x(r[last].k) + 8} y={y(r[last][metric] as number) + 4} className="dl">Random order</text>
            <circle cx={x(a[at].k)} cy={y(a[at][metric] as number)} r={4} className="pt-main" />
            {hover && (
              <g>
                <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cross" />
                <circle cx={x(hover)} cy={y(a[hover - 1][metric] as number)} r={4} className="pt-main" />
                <circle cx={x(hover)} cy={y(r[hover - 1][metric] as number)} r={4} className="pt-base" />
              </g>
            )}
          </svg>
          {hover && (
            <div className="tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
              <div className="tip-k">after {hover} question{hover > 1 ? 's' : ''}</div>
              <div><span className="sw sw-main" />Adaptive <b>{pc(a[hover - 1][metric] as number)}</b></div>
              <div><span className="sw sw-base" />Random order <b>{pc(r[hover - 1][metric] as number)}</b></div>
            </div>
          )}
        </div>
      )}
    </figure>
  )
}

function PerBelief() {
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<MisId | null>(null)
  const rows = (Object.entries(D.perMisconception) as [MisId, { tp: number; fp: number; fn: number }][])
    .map(([id, s]) => ({ id, ...s, recall: s.tp / Math.max(1, s.tp + s.fn), n: s.tp + s.fn }))
    .sort((a, b) => b.recall - a.recall)
  return (
    <figure className="chart">
      <div className="chart-head">
        <figcaption><b>Recovered after {D.maxQuestions} questions, belief by belief</b><span>Share of simulated students holding the belief whom the engine flagged. False flags across all beliefs: {rows.reduce((s, r) => s + r.fp, 0)}.</span></figcaption>
        <button className="link" onClick={() => setTable(!table)}>{table ? 'chart' : 'table'}</button>
      </div>
      {table ? (
        <table className="dtable"><thead><tr><th>Belief</th><th>Students holding it</th><th>Flagged</th><th>False flags</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{MIS_BY_ID[r.id].short}</td><td>{r.n}</td><td>{r.tp} ({pc(r.recall)})</td><td>{r.fp}</td></tr>)}</tbody></table>
      ) : (
        <div className="hbars">
          {rows.map((r) => (
            <div className={`hbar ${hover === r.id ? 'is-hover' : ''}`} key={r.id} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}>
              <span className="hbar-name">{MIS_BY_ID[r.id].short}</span>
              <span className="hbar-track"><span className="hbar-fill" style={{ width: `${r.recall * 100}%` }} /></span>
              <span className="hbar-val">{pc(r.recall)}</span>
              {hover === r.id && <span className="hbar-tip">{r.tp} of {r.n} students flagged · {r.fp} false flags</span>}
            </div>
          ))}
        </div>
      )}
    </figure>
  )
}

export function Evidence() {
  const a = D.adaptive[D.maxQuestions - 1]
  const r = D.random[D.maxQuestions - 1]
  return (
    <div className="evidence">
      <h1 className="display">Does it find the right belief?</h1>
      <p className="lede">
        We can't give the app to a class before the deadline, so we tested it on {D.n} simulated students whose beliefs we chose.
        The simulator is deliberately harsher than the model the engine assumes: students apply each belief only {pc(D.simApply)} of
        the time (the engine assumes 85%), slip on {pc(D.simSlip)} of answers (engine assumes 10%), and one student in ten holds
        three beliefs, which the engine can't even represent (it considers at most two).
      </p>
      <LiveSim />
      <div className="tiles">
        <div className="stat"><span className="stat-n">{ITEMS.length}<small>/{ITEMS.length}</small></span><span className="stat-k">questions where our interpreter matches CPython 3.9 exactly</span></div>
        <div className="stat"><span className="stat-n">{pc(a.precision)}</span><span className="stat-k">of flagged beliefs were really held (precision after {D.maxQuestions} questions, simulated students)</span></div>
        <div className="stat"><span className="stat-n">{pc(a.recall)}</span><span className="stat-k">of held beliefs were found, vs {pc(r.recall)} asking the same number in random order (simulated students)</span></div>
        <div className="stat"><span className="stat-n">{D.cleanStudentFalseAlarms}</span><span className="stat-k">false alarms for a simulated student who answers everything right</span></div>
      </div>
      <div className="charts">
        <LineChart title="Beliefs recovered" metric="recall" note="Share of all held beliefs flagged at ≥50% probability." />
        <LineChart title="Whole diagnosis exactly right" metric="exact" note="Flagged set equals the true set, including 'none'." />
      </div>
      <PerBelief />
      <section className="method">
        <h2 className="display-2">How the numbers are made</h2>
        <ol>
          <li><b>Correctness of the real machine.</b> The test suite runs every bank question through CPython and through our interpreter with no beliefs switched on, and requires identical output.</li>
          <li><b>Every belief is detectable.</b> A second test requires each of the 20 beliefs to change the output of at least two questions.</li>
          <li><b>Simulated students.</b> Each draws 0 to 3 beliefs, then answers questions by running the program on a machine where each belief fires with probability {D.simApply}, with random slips (a digit off, a dropped line).</li>
          <li><b>Two policies.</b> Adaptive picks the question with the highest expected information gain over the 211 hypotheses; the baseline asks the same bank in random order. Same students, same seed.</li>
        </ol>
        <p>
          The weakest beliefs in the chart are the ones the bank can only catch on a couple of questions, or that hide behind another
          belief (a student who thinks "return prints" also changes the output of questions meant for scope). The auditor tab is how we
          found those gaps; adding questions that isolate them is the cheapest way to raise the numbers.
          Reproduce with <code>npm run eval</code>.
        </p>
      </section>
    </div>
  )
}
