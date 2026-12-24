import { CONCEPT_EDGES, MISCONCEPTIONS, type Concept, type MisId } from '../engine/misconceptions'

const POS: Record<Concept, [number, number]> = {
  'Values & operators': [90, 34],
  'Control flow': [262, 34],
  'Variables & assignment': [90, 122],
  'References & mutation': [80, 210],
  'Loops & ranges': [262, 210],
  'Functions & scope': [80, 296],
}
const W = 120, H = 40

// Prerequisite map of the six concept areas, shaded by the strongest belief found in each.
export function ConceptMap({ marg, hi = 0.5, lo = 0.25, caption }: { marg: Record<MisId, number>; hi?: number; lo?: number; caption?: string }) {
  const sev = (c: Concept) => Math.max(...MISCONCEPTIONS.filter((m) => m.concept === c).map((m) => marg[m.id]))
  const flagged = (c: Concept) => sev(c) >= hi
  // root cause: a flagged concept whose prerequisite is also flagged
  const roots = (Object.keys(POS) as Concept[]).filter((c) => flagged(c) && !CONCEPT_EDGES.some(([a, b]) => b === c && flagged(a)) && CONCEPT_EDGES.some(([a, b]) => a === c && flagged(b)))
  return (
    <figure className="cmap">
      <svg viewBox="0 0 340 330" role="img" aria-label="Concept prerequisite map shaded by the wrong rules found">
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#8a7fa3" />
          </marker>
        </defs>
        {CONCEPT_EDGES.map(([a, b]) => {
          const [x1, y1] = POS[a], [x2, y2] = POS[b]
          return <line key={a + b} x1={x1} y1={y1 + H / 2} x2={x2} y2={y2 - H / 2 - 3} stroke="#8a7fa3" strokeWidth={1} markerEnd="url(#arr)" />
        })}
        {(Object.keys(POS) as Concept[]).map((c) => {
          const [x, y] = POS[c]
          const s = sev(c)
          const on = s >= hi
          return (
            <g key={c} transform={`translate(${x - W / 2},${y - H / 2})`}>
              <rect width={W} height={H} rx={6} fill={on ? 'var(--red)' : s >= lo ? '#ffd9e2' : '#fff'} stroke={on ? 'var(--red)' : s >= lo ? 'var(--red)' : '#b9b0cc'} strokeDasharray={!on && s >= lo ? '3 2' : undefined} strokeWidth={1} />
              {c.includes(' & ') ? (
                <>
                  <text x={W / 2} y={17} textAnchor="middle" className={`cm-label ${on ? 'on' : ''}`}>{c.split(' & ')[0]} &amp;</text>
                  <text x={W / 2} y={31} textAnchor="middle" className={`cm-label ${on ? 'on' : ''}`}>{c.split(' & ')[1]}</text>
                </>
              ) : <text x={W / 2} y={24} textAnchor="middle" className={`cm-label ${on ? 'on' : ''}`}>{c}</text>}
              {roots.includes(c) && <text x={W + 4} y={-4} className="cm-root">start here</text>}
            </g>
          )
        })}
      </svg>
      <figcaption>{caption ?? 'Arrows point from a concept to the ones built on it. Filled boxes hold a wrong rule the engine is at least 50% sure of.'}</figcaption>
    </figure>
  )
}
