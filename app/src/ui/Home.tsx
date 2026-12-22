import { Code } from './Code'
import { useData } from '../store'
import evalData from '../data/eval.json'

const EX = `a = [1, 2]
b = a
b.append(3)
print(a)`

export function Home() {
  const data = useData()
  const e = (evalData as { adaptive: { recall: number; precision: number }[]; random: { recall: number }[]; maxQuestions: number })
  const at = e.adaptive[e.maxQuestions - 1], rnd = e.random[e.maxQuestions - 1]
  return (
    <div className="home">
      <section className="hero">
        <div>
          <p className="eyebrow">A misconception diagnoser for intro programming</p>
          <h1 className="display hero-title">A wrong answer is a <em>working model</em> of how the student thinks Python runs.</h1>
          <p className="lede">
            Misinterpreter takes a student's predictions of what short programs print and finds the rule they're using that's wrong. It
            does this by running each program on 211 deliberately broken Pythons, each built from a misconception documented in
            computing-education research, and checking which one prints exactly what the student wrote.
          </p>
          <div className="hero-actions">
            <a className="btn btn-ink lg" href="#/practice">I'm a student: start practising</a>
            <a className="btn btn-ghost lg" href="#/teach">I teach: set up a class</a>
          </div>
          {(data.sessions.length > 0 || data.classes.length > 0) && (
            <p className="fine">Welcome back. {data.classes.length > 0 && <a href="#/teach">{data.classes.length} class{data.classes.length > 1 ? 'es' : ''}</a>}{data.classes.length > 0 && data.sessions.length > 0 && ' · '}{data.sessions.length > 0 && <a href="#/me">{data.sessions.length} saved session{data.sessions.length > 1 ? 's' : ''}</a>}</p>
          )}
        </div>
        <figure className="hero-fig">
          <Code code={EX} />
          <div className="hero-answers">
            <div><span className="fb-k">Python prints</span><pre className="out out-py">[1, 2, 3]</pre></div>
            <div><span className="fb-k">Student wrote</span><pre className="out out-head">[1, 2]</pre></div>
          </div>
          <figcaption>
            Only one of the 211 machines prints <code>[1, 2]</code>: the one where <b>assigning a list makes a copy</b>. That's not a
            careless slip. It's a rule, and it will break this student's code again next week.
          </figcaption>
        </figure>
      </section>

      <section className="how">
        <h2 className="section-title">How a class uses it</h2>
        <ol className="how-steps">
          <li><span className="how-n">1</span><b>Make a class</b> and copy its join link. No accounts. Add your own questions if you like; the studio checks what each one can catch.</li>
          <li><span className="how-n">2</span><b>Students answer</b> up to 15 tracing questions, picked one at a time to tell the remaining suspects apart. About ten minutes.</li>
          <li><span className="how-n">3</span><b>Results come back</b> as a short code or a file. Paste them in and get a heat map of the class, a reteach list, and a printable report per student.</li>
          <li><span className="how-n">4</span><b>Reteach with a replay.</b> Real Python and the student's version step through the same program side by side and stop where they disagree.</li>
        </ol>
      </section>

      <section className="home-proof">
        <div className="stat"><span className="stat-n">20</span><span className="stat-k">misconceptions, each one a runnable interpreter, each from a published study</span></div>
        <div className="stat"><span className="stat-n">{Math.round(at.precision * 100)}%</span><span className="stat-k">of beliefs it flags were really held, on 400 simulated students</span></div>
        <div className="stat"><span className="stat-n">{Math.round(at.recall * 100)}%<small> vs {Math.round(rnd.recall * 100)}%</small></span><span className="stat-k">of held beliefs found in {e.maxQuestions} questions: adaptive vs random order</span></div>
        <div className="stat"><span className="stat-n">0</span><span className="stat-k">bytes sent to a server. Everything runs and is stored in the browser.</span></div>
      </section>
      <p className="home-more"><a href="#/method">How we tested it →</a> · <a href="#/beliefs">The 20 beliefs →</a> · <a href="#/teach">Open a sample class →</a></p>
    </div>
  )
}
