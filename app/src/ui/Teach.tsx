import { useCallback, useMemo, useRef, useState } from 'react'
import { ITEMS } from '../engine/items'
import { MISCONCEPTIONS, MIS_BY_ID, type MisId } from '../engine/misconceptions'
import { exampleFor, replayAnswers, summarize, type SessionState, type Summary } from '../engine/session'
import { addResults, decode, download, encode, getData, joinPayload, poolOf, setData, uid, useData, type ClassRoom, type ResultPayload, type StudentResult } from '../store'
import { makeSampleClass, makeSampleFollowUp, FIX_P } from './sampleClass'
import { ConceptMap } from './ConceptMap'
import { Report } from './Report'
import { Runner } from './Runner'
import { Heatmap } from './Heatmap'
import { go, type ReplayTarget } from '../App'
import { compareRounds, followUpBankIds } from '../engine/practice'


// ---------------- class list + create ----------------
export function Classes() {
  const data = useData()
  const [name, setName] = useState('')
  const [maxQ, setMaxQ] = useState(12)
  const [mine, setMine] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  function create(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    const c: ClassRoom = { id: uid('c'), name: name.trim(), createdAt: Date.now(), bankIds: ITEMS.map((i) => i.id), custom: data.questions.filter((q) => mine.includes(q.id)), maxQuestions: maxQ, students: [] }
    setData((d) => ({ ...d, classes: [c, ...d.classes] }))
    go(`/class/${c.id}`)
  }
  function sample() {
    setBusy(true)
    setTimeout(() => {
      const c = makeSampleClass()
      setData((d) => ({ ...d, classes: [c, ...d.classes] }))
      go(`/class/${c.id}`)
    }, 30)
  }

  return (
    <div>
      <p className="eyebrow">For teachers</p>
      <h1 className="display">Your classes</h1>
      <p className="lede">
        Make a class, send students the join link, and collect their results. Each student gets an adaptive set of tracing questions;
        you get a map of which wrong rules your class is running, student by student.
      </p>
      <div className="teach-grid">
        <form className="panel" onSubmit={create}>
          <h2 className="panel-title">New class</h2>
          <label className="answer-label" htmlFor="cname">Class name</label>
          <input id="cname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Period 2, AP CSP" maxLength={80} />
          <label className="answer-label" htmlFor="cmax">Questions per student (at most)</label>
          <select id="cmax" className="input" value={maxQ} onChange={(e) => setMaxQ(Number(e.target.value))}>
            {[8, 10, 12, 15].map((n) => <option key={n} value={n}>{n} questions, about {Math.round(n * 0.8)} minutes</option>)}
          </select>
          <fieldset className="fs">
            <legend className="answer-label">Question pool</legend>
            <label className="check"><input type="checkbox" checked disabled /> All {ITEMS.length} built-in questions</label>
            {data.questions.map((q) => (
              <label key={q.id} className="check"><input type="checkbox" checked={mine.includes(q.id)} onChange={(e) => setMine(e.target.checked ? [...mine, q.id] : mine.filter((x) => x !== q.id))} /> {q.title} <span className="fine">(yours)</span></label>
            ))}
            {!data.questions.length && <p className="fine">Questions you write in the <a href="#/studio">question studio</a> can be added here.</p>}
          </fieldset>
          <button className="btn btn-ink" disabled={!name.trim()}>Create class</button>
        </form>
        <div>
          {data.classes.length === 0 ? (
            <div className="panel panel-quiet">
              <h2 className="panel-title">No classes yet</h2>
              <p>Create one on the left, or open a sample class of 24 simulated students to see what the dashboard looks like with data in it.</p>
              <button className="btn btn-head" onClick={sample} disabled={busy}>{busy ? 'Simulating 24 students…' : 'Open a sample class'}</button>
            </div>
          ) : (
            <>
              <div className="cards">
                {data.classes.map((c) => (
                  <a key={c.id} className="card" href={`#/class/${c.id}`}>
                    <span className="card-k">Created {new Date(c.createdAt).toLocaleDateString()}</span>
                    <span className="card-title">{c.name}</span>
                    <span className="card-body">{c.students.length} student{c.students.length === 1 ? '' : 's'} · {poolOf(c).length} questions in pool · up to {c.maxQuestions} each</span>
                  </a>
                ))}
              </div>
              <button className="btn btn-ghost mt" onClick={sample} disabled={busy}>{busy ? 'Simulating 24 students…' : 'Add a sample class'}</button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------------- dashboard ----------------
export interface Analysed { st: StudentResult; state: SessionState; sum: Summary }
export function useAnalysis(c: ClassRoom | undefined): Analysed[] {
  return useMemo(() => {
    if (!c) return []
    const pool = poolOf(c)
    return c.students.map((st) => {
      const state = replayAnswers(pool, st.answers)
      return { st, state, sum: summarize(state) }
    })
  }, [c])
}

export function ClassDashboard({ classId, openReplay }: { classId: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const rows = useAnalysis(c)
  const [msg, setMsg] = useState('')
  const [paste, setPaste] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const prevalence = useMemo(() => {
    const m = Object.fromEntries(MISCONCEPTIONS.map((x) => [x.id, 0])) as Record<MisId, number>
    rows.forEach((r) => r.sum.likely.forEach((id) => (m[id] += 1)))
    return m
  }, [rows])
  const share = useMemo(() => Object.fromEntries(Object.entries(prevalence).map(([k, v]) => [k, rows.length ? v / rows.length : 0])) as Record<MisId, number>, [prevalence, rows])
  const ranked = MISCONCEPTIONS.filter((m) => prevalence[m.id] > 0).sort((a, b) => prevalence[b.id] - prevalence[a.id])
  const parent = c?.followOf ? data.classes.find((x) => x.id === c.followOf) : undefined
  const followIds = useMemo(() => (c ? followUpBankIds(ranked.map((m) => m.id), ITEMS.filter((i) => c.bankIds.includes(i.id))) : []), [c, ranked.map((m) => m.id).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  function makeFollowUp() {
    if (!c) return
    const f: ClassRoom = { id: uid('c'), name: `${c.name} · follow-up`, createdAt: Date.now(), bankIds: followIds, custom: [], maxQuestions: Math.min(8, followIds.length), students: [], followOf: c.id }
    setData((d) => ({ ...d, classes: [f, ...d.classes] }))
    go(`/class/${f.id}`)
  }

  const copyLink = useCallback(async () => {
    if (!c) return
    const code = await encode(joinPayload(c))
    const url = `${location.origin}${location.pathname}#/join/${code}`
    try { await navigator.clipboard.writeText(url); setMsg('Join link copied. Paste it into your LMS, email or slides.') } catch { prompt('Copy this join link:', url) }
  }, [c])

  if (!c) return <div className="empty"><h1 className="display">Class not found.</h1><p className="lede">It may have been deleted, or it was made on a different device.</p><a className="btn btn-ink" href="#/teach">Your classes</a></div>

  async function importCodes() {
    const codes = paste.split(/\s+/).map((s) => s.trim()).filter(Boolean)
    const ok: ResultPayload[] = []
    let bad = 0
    for (const code of codes) {
      try { const r = await decode<ResultPayload>(code); if (r.kind === 'misinterpreter-result') ok.push(r); else bad++ } catch { bad++ }
    }
    report(addResults(classId, ok, 'code'), bad)
    setPaste('')
  }
  async function importFiles(files: FileList | null) {
    if (!files) return
    const ok: ResultPayload[] = []
    let bad = 0
    for (const f of Array.from(files)) {
      try { const r = JSON.parse(await f.text()); if (r.kind === 'misinterpreter-result') ok.push(r); else bad++ } catch { bad++ }
    }
    report(addResults(classId, ok, 'file'), bad)
    if (fileRef.current) fileRef.current.value = ''
  }
  function report(r: { added: number; updated: number; wrongClass: number }, bad: number) {
    const parts = [`${r.added} new result${r.added === 1 ? '' : 's'} added`]
    if (r.updated) parts.push(`${r.updated} updated`)
    if (r.wrongClass) parts.push(`${r.wrongClass} belong to a different class and were skipped`)
    if (bad) parts.push(`${bad} couldn't be read`)
    setMsg(parts.join(', ') + '.')
  }
  function exportCsv() {
    const head = ['name', 'submitted', 'questions', 'matched_python', 'likely_beliefs', ...MISCONCEPTIONS.map((m) => m.short)]
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
    const lines = rows.map((r) => [esc(r.st.name), new Date(r.st.submittedAt).toISOString(), r.sum.total, r.sum.correct, esc(r.sum.likely.map((id) => MIS_BY_ID[id].short).join('; ')), ...MISCONCEPTIONS.map((m) => r.sum.marginals[m.id].toFixed(3))].join(','))
    download(`${c!.name.replace(/\W+/g, '-')}-misconceptions.csv`, [head.map(esc).join(','), ...lines].join('\n'), 'text/csv')
  }
  function removeClass() {
    if (!confirm(`Delete "${c!.name}" and all ${c!.students.length} results from this device?`)) return
    setData((d) => ({ ...d, classes: d.classes.filter((x) => x.id !== classId) }))
    go('/teach')
  }
  function removeStudent(id: string) {
    if (!confirm('Remove this student\'s result?')) return
    setData((d) => ({ ...d, classes: d.classes.map((x) => x.id === classId ? { ...x, students: x.students.filter((s) => s.id !== id) } : x) }))
  }
  function togglePool(qid: string, on: boolean) {
    const q = getData().questions.find((x) => x.id === qid)
    if (!q) return
    setData((d) => ({ ...d, classes: d.classes.map((x) => x.id === classId ? { ...x, custom: on ? [...x.custom.filter((y) => y.id !== qid), q] : x.custom.filter((y) => y.id !== qid) } : x) }))
    setMsg('Question pool changed. Copy the join link again so new students get the updated pool.')
  }

  return (
    <div className="dash">
      <p className="eyebrow no-print"><a href="#/teach">Classes</a> / {c.name}</p>
      <div className="dash-head">
        <div>
          <h1 className="display">{c.name}</h1>
          {parent && <p className="fine">Follow-up check for <a href={`#/class/${parent.id}`}>{parent.name}</a>: questions chosen to show the rules found there.</p>}
          <p className="lede">{c.students.length} result{c.students.length === 1 ? '' : 's'} · {poolOf(c).length} questions in the pool · up to {c.maxQuestions} per student</p>
        </div>
        {rows.length > 0 && (
          <figure className="class-field">
            <div className="cf-dots" role="img" aria-label={`${rows.filter((r) => r.sum.likely.length > 0).length} of ${rows.length} students hold at least one wrong rule`}>
              {rows.map((r) => <a key={r.st.id} href={`#/class/${c.id}/s/${r.st.id}`} className={r.sum.likely.length ? 'on' : ''} title={`${r.st.name}: ${r.sum.likely.map((id) => MIS_BY_ID[id].short).join(', ') || 'matches Python'}`}>{r.sum.likely.length > 1 ? r.sum.likely.length : ''}</a>)}
            </div>
            <figcaption><b>{rows.filter((r) => r.sum.likely.length > 0).length} of {rows.length}</b> students are running at least one wrong rule. Each square is a student; click one for their report.</figcaption>
          </figure>
        )}
        <div className="dash-actions no-print">
          <button className="btn btn-ink" onClick={copyLink}>Copy join link</button>
          <a className="btn btn-ghost" href={`#/class/${c.id}/run`}>Run a student on this device</a>
          <button className="btn btn-ghost" onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
          <button className="btn btn-ghost" onClick={() => window.print()} disabled={!rows.length}>Print / PDF</button>
        </div>
      </div>
      {msg && <p className="toast" role="status">{msg} <button className="link" onClick={() => setMsg('')}>dismiss</button></p>}

      {rows.length === 0 ? (
        <div className="panel panel-quiet">
          <h2 className="panel-title">No results yet</h2>
          <ol className="steps">
            <li><b>Copy the join link</b> and send it to students (LMS, email, a QR code on the board).</li>
            <li>Each student enters their name and answers up to {c.maxQuestions} questions, about {Math.round(c.maxQuestions * 0.8)} minutes.</li>
            <li>At the end they copy a <b>result code</b> or download a <b>result file</b> and hand it in. Paste or upload them below.</li>
          </ol>
          <p className="fine">No accounts and no server: results live in this browser. Use <a href="#/data">Your data</a> to back them up or move them to another computer.</p>
        </div>
      ) : (
        <>
          {parent && <SinceLastTime parent={parent} rows={rows} />}
          <section className="dash-section">
            <div className="rt-headline">
              <h2 className="section-title">What to reteach{ranked.length ? `: start with ${ranked[0].short.charAt(0).toLowerCase() + ranked[0].short.slice(1)}` : ''}</h2>
              <p className="rt-legend no-print"><i className="sq" /> one student <i className="sq on" /> holds this rule (engine at least 50% sure)</p>
            </div>
            <div className="reteach">
              {ranked.slice(0, 6).map((m) => {
                const who = rows.filter((r) => r.sum.likely.includes(m.id))
                const ex = exampleFor(m.id, poolOf(c))
                return (
                  <article key={m.id} className="rt">
                    <div className="rt-n"><span className="rt-big">{who.length}</span><span className="rt-of">of {rows.length}</span></div>
                    <div className="rt-body">
                      <h3>{m.short}</h3>
                      <div className="rt-squares" role="img" aria-label={`${who.length} of ${rows.length} students`}>
                        {rows.map((r) => <i key={r.st.id} className={r.sum.likely.includes(m.id) ? 'on' : ''} title={r.st.name} />)}
                      </div>
                      <p className="rt-belief">{m.belief}</p>
                      <p className="rt-names">{who.map((r) => r.st.name).join(', ')}</p>
                      <p className="rt-links no-print">
                        <a href={`#/handout/${m.id}/${c.id}`}>Reteach handout</a>
                        {ex && <button className="link" onClick={() => openReplay({ code: ex.code, machine: [m.id], title: ex.title })}>Replay on "{ex.title}"</button>}
                      </p>
                    </div>
                  </article>
                )
              })}
              {ranked.length === 0 && <p className="lede">No belief is held by any student with at least 50% confidence.</p>}
            </div>
            {ranked.length > 0 && !c.followOf && (
              <div className="followup no-print">
                <div>
                  <h3>After you reteach, check again.</h3>
                  <p>Makes a short follow-up class that only asks questions able to show the {ranked.length} rule{ranked.length === 1 ? '' : 's'} found here ({followIds.length} questions, up to 8 each). Send its link to the same students; this page will then show, by name, which rules are gone.</p>
                </div>
                <div className="followup-actions">
                  <button className="btn btn-ink" onClick={makeFollowUp}>Make a follow-up check</button>
                  {c.name.startsWith('Sample:') && <button className="btn" onClick={() => { const f = makeSampleFollowUp(c, followIds); setData((d) => ({ ...d, classes: [f, ...d.classes] })); go(`/class/${f.id}`) }}>Simulate a follow-up</button>}
                  {c.name.startsWith('Sample:') && <span className="fine">Simulated: each sample student loses each rule with a {Math.round(FIX_P * 100)}% chance. Not a measured effect.</span>}
                </div>
              </div>
            )}
          </section>

          <section className="dash-section heat-split">
            <div>
              <h2 className="section-title">Every student, every belief</h2>
              <Heatmap rows={rows} classId={c.id} />
            </div>
            <aside>
              <h2 className="section-title">Across the course</h2>
              <ConceptMap marg={share} hi={0.15} lo={0.05} caption="Filled boxes: a belief in that area is held by at least 15% of the class. Tinted: at least 5%." />
              <div className="class-stats">
                <div className="stat"><span className="stat-n">{rows.filter((r) => r.sum.likely.length > 0).length}<small>/{rows.length}</small></span><span className="stat-k">students with at least one wrong rule found</span></div>
                <div className="stat"><span className="stat-n">{rows.length ? Math.round((rows.reduce((s, r) => s + r.sum.correct, 0) / Math.max(1, rows.reduce((s, r) => s + r.sum.total, 0))) * 100) : 0}%</span><span className="stat-k">of all answers matched Python</span></div>
              </div>
            </aside>
          </section>

          <section className="dash-section">
            <div>
              <h2 className="section-title">Roster</h2>
              <table className="dtable roster">
                <thead><tr><th>Student</th><th>Matched Python</th><th>Likely beliefs</th><th className="no-print" /></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.st.id}>
                      <td><a href={`#/class/${c.id}/s/${r.st.id}`}>{r.st.name}</a><div className="fine">{new Date(r.st.submittedAt).toLocaleDateString()}</div></td>
                      <td>{r.sum.correct}/{r.sum.total}</td>
                      <td>{r.sum.likely.map((id) => MIS_BY_ID[id].short).join(', ') || <span className="fine">none</span>}</td>
                      <td className="no-print"><button className="link" onClick={() => removeStudent(r.st.id)} aria-label={`Remove ${r.st.name}`}>remove</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <section className="dash-section split no-print">
        <div className="panel">
          <h2 className="panel-title">Add results</h2>
          <label className="answer-label" htmlFor="codes">Paste result codes (one or many)</label>
          <textarea id="codes" className="answer" rows={3} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Students' result codes, separated by spaces or new lines" />
          <div className="qactions">
            <button className="btn btn-ink" onClick={importCodes} disabled={!paste.trim()}>Add codes</button>
            <label className="btn btn-ghost file-btn">Upload result files<input ref={fileRef} type="file" accept=".json,application/json" multiple onChange={(e) => importFiles(e.target.files)} /></label>
          </div>
        </div>
        <div className="panel">
          <h2 className="panel-title">Question pool</h2>
          <p>{c.bankIds.length === ITEMS.length ? `All ${ITEMS.length}` : c.bankIds.length} built-in questions{c.custom.length ? `, plus ${c.custom.length} of yours` : ''}. The engine picks each student's next question from this pool.</p>
          {getData().questions.map((q) => (
            <label key={q.id} className="check"><input type="checkbox" checked={c.custom.some((x) => x.id === q.id)} onChange={(e) => togglePool(q.id, e.target.checked)} /> {q.title}</label>
          ))}
          {!getData().questions.length && <p className="fine">Write your own in the <a href="#/studio">question studio</a>; it checks which beliefs each question can catch before you save it.</p>}
          <button className="btn btn-ghost mt danger" onClick={removeClass}>Delete this class</button>
        </div>
      </section>
    </div>
  )
}

export function StudentPage({ classId, studentId, openReplay }: { classId: string; studentId: string; openReplay: (t: ReplayTarget) => void }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const st = c?.students.find((s) => s.id === studentId)
  const state = useMemo(() => (c && st ? replayAnswers(poolOf(c), st.answers) : null), [c, st])
  if (!c || !st || !state) return <div className="empty"><h1 className="display">Student not found.</h1><a className="btn btn-ink" href={`#/class/${classId}`}>Back to the class</a></div>
  const i = c.students.findIndex((s) => s.id === studentId)
  const prev = c.students[i - 1], next = c.students[i + 1]
  return (
    <div>
      <p className="eyebrow no-print"><a href="#/teach">Classes</a> / <a href={`#/class/${c.id}`}>{c.name}</a> / {st.name}</p>
      <h1 className="display print-only">{st.name}</h1>
      <Report state={state} who={st.name} meta={`${c.name} · ${new Date(st.submittedAt).toLocaleString()} · ${state.turns.length} questions`} openReplay={openReplay}
        actions={<>
          {prev && <a className="btn btn-ghost" href={`#/class/${c.id}/s/${prev.id}`}>← {prev.name}</a>}
          {next && <a className="btn btn-ghost" href={`#/class/${c.id}/s/${next.id}`}>{next.name} →</a>}
        </>} />
    </div>
  )
}

export function RunOnDevice({ classId }: { classId: string }) {
  const data = useData()
  const c = data.classes.find((x) => x.id === classId)
  const [name, setName] = useState('')
  const [started, setStarted] = useState(false)
  const onDone = useCallback((s: SessionState) => {
    const st: StudentResult = { id: uid('st'), name: name.trim(), submittedAt: Date.now(), answers: s.answers, via: 'device' }
    setData((d) => ({ ...d, classes: d.classes.map((x) => x.id === classId ? { ...x, students: [...x.students, st] } : x) }))
    go(`/class/${classId}/s/${st.id}`)
  }, [name, classId])
  if (!c) return <div className="empty"><h1 className="display">Class not found.</h1><a className="btn btn-ink" href="#/teach">Your classes</a></div>
  if (!started) {
    return (
      <div className="join">
        <p className="eyebrow"><a href={`#/class/${c.id}`}>{c.name}</a> / on this device</p>
        <h1 className="display">Hand the device to a student.</h1>
        <p className="lede">Their result goes straight into the class when they finish. Good for a lab computer or a one-on-one check-in.</p>
        <form className="join-form" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setStarted(true) }}>
          <label htmlFor="sname" className="answer-label">Student's name</label>
          <input id="sname" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          <button className="btn btn-ink" disabled={!name.trim()}>Start</button>
        </form>
      </div>
    )
  }
  return (
    <div className="diag">
      <p className="eyebrow">{c.name} · {name}</p>
      <Runner pool={poolOf(c)} maxQ={c.maxQuestions} onDone={onDone} demo={false} engineDefault={false} />
    </div>
  )
}

// ---------------- follow-up comparison ----------------
function SinceLastTime({ parent, rows }: { parent: ClassRoom; rows: Analysed[] }) {
  const before = useAnalysis(parent)
  const cmp = useMemo(() => compareRounds(before.map((r) => ({ name: r.st.name, likely: r.sum.likely })), rows.map((r) => ({ name: r.st.name, likely: r.sum.likely }))), [before, rows])
  const found = cmp.matched.reduce((n, r) => n + r.before.length, 0)
  const cleared = cmp.matched.reduce((n, r) => n + r.cleared.length, 0)
  const short = (ids: MisId[]) => ids.map((id) => MIS_BY_ID[id].short).join(', ')
  return (
    <section className="dash-section since">
      <h2 className="section-title">Since last time</h2>
      <div className="since-grid">
        <div className="since-big">
          <span className="stat-n">{cleared}<small>/{found}</small></span>
          <p>rules found in round one were not found again, across {cmp.matched.length} student{cmp.matched.length === 1 ? '' : 's'} matched by name.</p>
          <p className="fine">"Not found again" means the engine is now under 50% sure, after questions chosen to show that rule. It is evidence the reteach worked, not proof: a follow-up has fewer questions, and students can guess.</p>
          {parent.name.startsWith('Sample:') && <p className="fine"><b>Simulated.</b> These students are simulated, and the follow-up assumes each one lost each rule with a {Math.round(FIX_P * 100)}% chance. The number shows how the page reads, not how well reteaching works.</p>}
          {cmp.unmatched.length > 0 && <p className="fine">No round-one result under these names: {cmp.unmatched.join(', ')}.</p>}
        </div>
        <table className="dtable">
          <thead><tr><th>Student</th><th>Gone</th><th>Still there</th><th>New</th></tr></thead>
          <tbody>
            {cmp.matched.map((r) => (
              <tr key={r.name}>
                <td>{r.name}</td>
                <td className={r.cleared.length ? 'gone' : 'nil'}>{r.cleared.length ? `✓ ${short(r.cleared)}` : '–'}</td>
                <td className={r.still.length ? 'still' : 'nil'}>{r.still.length ? `≠ ${short(r.still)}` : '–'}</td>
                <td className={r.appeared.length ? '' : 'nil'}>{r.appeared.length ? short(r.appeared) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
