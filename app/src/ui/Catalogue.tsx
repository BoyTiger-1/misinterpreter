import { CONCEPTS, MISCONCEPTIONS } from '../engine/misconceptions'
import { ITEMS } from '../engine/items'
import { machineOutput } from '../engine/diagnose'
import type { ReplayTarget } from '../App'

export function Catalogue({ openReplay }: { openReplay: (t: ReplayTarget) => void }) {
  const example = (id: (typeof MISCONCEPTIONS)[number]['id']) => ITEMS.find((i) => machineOutput(i.code, [id]).join('\n') !== machineOutput(i.code, []).join('\n'))!
  return (
    <div className="catalogue">
      <p className="eyebrow">The catalogue</p>
      <h1 className="display">Twenty wrong rules, each one runnable.</h1>
      <p className="lede">
        Every belief below is a switch inside our Python interpreter. Turn one on and the interpreter makes exactly that mistake,
        everywhere it applies. The list comes from published studies of novice programmers; the source is under each one.
        With every switch off, the interpreter's output matches CPython on all {ITEMS.length} questions in the bank (checked in the test suite).
      </p>
      {CONCEPTS.map((c) => (
        <section key={c} className="cat-section">
          <h2 className="cat-concept">{c}</h2>
          <div className="cat-grid">
            {MISCONCEPTIONS.filter((m) => m.concept === c).map((m) => {
              const ex = example(m.id)
              return (
                <article key={m.id} className="cat-card">
                  <h3>{m.short}</h3>
                  <p><span className="bp-k head">Wrong rule</span>{m.belief}</p>
                  <p><span className="bp-k py">Real rule</span>{m.truth}</p>
                  <p className="src">{m.source}</p>
                  <button className="link" onClick={() => openReplay({ code: ex.code, machine: [m.id], title: ex.title })}>See it run on “{ex.title}” →</button>
                </article>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
