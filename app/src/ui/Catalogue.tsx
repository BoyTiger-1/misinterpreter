import { CONCEPTS, MISCONCEPTIONS } from '../engine/misconceptions'
import { ITEMS } from '../engine/items'
import { detectingItems } from '../engine/practice'
import { SplitStatic } from './Machines'
import type { ReplayTarget } from '../App'

export function Catalogue({ openReplay }: { openReplay: (t: ReplayTarget) => void }) {
  return (
    <div className="catalogue">
      <div className="cat-head">
        <h1 className="display">Twenty wrong rules, each one runnable.</h1>
        <p className="lede">
          Every belief below is a switch inside our Python interpreter. Turn one on and the interpreter makes exactly that mistake,
          everywhere it applies. Each comes from a published study of novice programmers (source under each). With every switch off,
          the interpreter matches CPython on all {ITEMS.length} bank questions; the test suite checks this on every run.
        </p>
        <nav className="cat-nav" aria-label="Concept areas">{CONCEPTS.map((c) => <a key={c} href={`#/beliefs`} onClick={(e) => { e.preventDefault(); document.getElementById('c-' + c.replace(/\W+/g, '-'))?.scrollIntoView({ behavior: 'smooth' }) }}>{c}</a>)}</nav>
      </div>
      {CONCEPTS.map((c) => (
        <section key={c} className="cat-section" id={'c-' + c.replace(/\W+/g, '-')}>
          <h2 className="cat-concept">{c}</h2>
          {MISCONCEPTIONS.filter((m) => m.concept === c).map((m) => {
            const ex = detectingItems(m.id)[0]
            return (
              <article key={m.id} className="cat-row">
                <div className="cat-text">
                  <h3>{m.short}</h3>
                  <p><span className="bp-k head">Wrong rule</span>{m.belief}</p>
                  <p><span className="bp-k py">Real rule</span>{m.truth}</p>
                  <p className="src">{m.source}</p>
                  <p className="cat-links">
                    <a href={`#/fix/${m.id}`}>Work on it</a>
                    <a href={`#/handout/${m.id}`}>Reteach handout</a>
                    <button className="link" onClick={() => openReplay({ code: ex.code, machine: [m.id], title: ex.title })}>Step through “{ex.title}”</button>
                  </p>
                </div>
                <SplitStatic code={ex.code} mind={[m.id]} rightLabel="With this rule" size="sm" />
              </article>
            )
          })}
        </section>
      ))}
    </div>
  )
}
