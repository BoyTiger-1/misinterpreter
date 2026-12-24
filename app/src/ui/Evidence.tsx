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
  const W = innerWidth < 600 ? 330 : 520, H = 260, L = 44, R = W < 400 ? 70 : 86, T = 16, B = 40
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
        <button className="link" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
      {table ? (
        <table className="tbl"><thead><tr><th>Questions</th><th>Adaptive</th><th>Random order</th></tr></thead>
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
            <text x={x(D.maxQuestions) + 4} y={T + 10} className="axis">most we ask</text>
            <path d={path(r)} className="ln ln-base" />
            <path d={path(a)} className="ln ln-main" />
            <text x={x(a[last].k) + 8} y={y(a[last][metric] as number) + 4} className="dl dl-main">Adaptive</text>
            <text x={x(r[last].k) + 8} y={y(r[last][metric] as number) + 4} className="dl">Random</text>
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
        <figcaption><b>Found after {D.maxQuestions} questions, rule by rule</b><span>Share of the made-up students holding each rule that the engine caught. Wrongly named, across all rules: {rows.reduce((s, r) => s + r.fp, 0)}.</span></figcaption>
        <button className="link" onClick={() => setTable(!table)}>{table ? 'Show chart' : 'Show table'}</button>
      </div>
      {table ? (
        <table className="tbl"><thead><tr><th>Wrong rule</th><th>Students holding it</th><th>Found</th><th>Wrongly named</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{MIS_BY_ID[r.id].short}</td><td>{r.n}</td><td>{r.tp} ({pc(r.recall)})</td><td>{r.fp}</td></tr>)}</tbody></table>
      ) : (
        <div className="hbars">
          {rows.map((r) => (
            <div className={`hbar ${hover === r.id ? 'is-hover' : ''}`} key={r.id} onMouseEnter={() => setHover(r.id)} onMouseLeave={() => setHover(null)}>
              <span className="hbar-name">{MIS_BY_ID[r.id].short}</span>
              <span className="hbar-track"><span className="hbar-fill" style={{ width: `${r.recall * 100}%` }} /></span>
              <span className="hbar-val">{pc(r.recall)}</span>
              {hover === r.id && <span className="hbar-tip">{r.tp} of {r.n} students found, {r.fp} wrongly named</span>}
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
  const found = Math.round(a.recall * 100)
  return (
    <div className="evidence">
      <div className="ev-top">
        <div>
          <h1 className="h1 huge">It finds about two in three.</h1>
          <p className="lead">We tested it on {D.n} made-up students whose wrong rules we chose. After {D.maxQuestions} questions it found {found}% of them. It has not been tried with a real class.</p>
        </div>
        <figure className="hundred" aria-label={`${found} of 100 wrong rules found`}><div aria-hidden="true">{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < found ? 'on' : ''} />)}</div><figcaption>Of every 100 wrong rules held, {found} found and {100 - found} missed</figcaption></figure>
      </div>
      <ul className="facts">
        <li><b>{pc(a.precision)}</b><span>of the rules it named were really held, in this simulation</span></li>
        <li><b>{pc(r.recall)}</b><span>found when the same questions came in random order, against {pc(a.recall)}</span></li>
        <li><b>{D.cleanStudentFalseAlarms}</b><span>false alarms for a made-up student who gets everything right</span></li>
        <li><b>{ITEMS.length} of {ITEMS.length}</b><span>built-in questions where our Python prints the same as CPython</span></li>
      </ul>
      <LiveSim />
      <div className="charts">
        <LineChart title="Wrong rules found" metric="recall" note="Share of all rules held that the engine was at least 50% sure of" />
        <LineChart title="Whole student exactly right" metric="exact" note="Every rule found and nothing extra, including “none”" />
      </div>
      <PerBelief />
      <section className="method">
        <h2 className="h2">How we tested, and what it means</h2>
        <ol>
          <li><b>The students are harder than the engine expects.</b> They use each wrong rule only {pc(D.simApply)} of the time (the engine assumes 85%), slip on {pc(D.simSlip)} of answers (it assumes 10%), and one in ten holds three rules, which it cannot represent.</li>
          <li><b>Our Python is checked against the real one.</b> The tests run every built-in question through CPython and require the same output.</li>
          <li><b>Every rule can be seen.</b> Each of the 20 changes the output of at least two questions.</li>
          <li><b>Same students, two orders.</b> “Adaptive” asks the question expected to tell it most. “Random order” uses the same bank.</li>
        </ol>
        <p><b>What this does not show:</b> that real students behave like made-up ones. The next step is a real classroom, comparing the engine’s answer with what students say when they explain their thinking. Until then, treat a stack as a good lead and check it.</p>
        <p className="fine">The weakest rules in the chart are those only a few questions can show. Run it again with <code>npm run eval</code>.</p>
      </section>
    </div>
  )
}
