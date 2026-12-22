import { useRef, useState } from 'react'
import { download, getData, replaceAll, useData, type Data } from '../store'

export function DataPage() {
  const data = useData()
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const size = new Blob([JSON.stringify(data)]).size
  const results = data.classes.reduce((s, c) => s + c.students.length, 0)

  async function restore(f: File | undefined) {
    if (!f) return
    try {
      const d = JSON.parse(await f.text()) as Data
      if (d.v !== 1 || !Array.isArray(d.classes)) throw new Error()
      if (!confirm('Replace everything on this device with the backup?')) return
      replaceAll(d)
      setMsg(`Restored ${d.classes.length} classes, ${d.questions.length} questions and ${d.sessions.length} sessions.`)
    } catch {
      setMsg("That file isn't a Misinterpreter backup.")
    }
    if (file.current) file.current.value = ''
  }

  return (
    <div className="datapage">
      <p className="eyebrow">Your data</p>
      <h1 className="display">Everything lives in this browser.</h1>
      <p className="lede">
        Misinterpreter has no server and no accounts. Classes, results, your questions and saved sessions are kept in this browser's
        local storage. Clearing your browser data deletes them, so download a backup now and then, and use it to move to another computer.
      </p>
      <div className="tiles">
        <div className="stat"><span className="stat-n">{data.classes.length}</span><span className="stat-k">classes</span></div>
        <div className="stat"><span className="stat-n">{results}</span><span className="stat-k">student results</span></div>
        <div className="stat"><span className="stat-n">{data.questions.length}</span><span className="stat-k">questions you wrote</span></div>
        <div className="stat"><span className="stat-n">{(size / 1024).toFixed(1)}<small> KB</small></span><span className="stat-k">used, of roughly 5 MB available</span></div>
      </div>
      <div className="qactions">
        <button className="btn btn-ink" onClick={() => download(`misinterpreter-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getData(), null, 1))}>Download a backup</button>
        <label className="btn btn-ghost file-btn">Restore from a backup<input ref={file} type="file" accept=".json,application/json" onChange={(e) => restore(e.target.files?.[0])} /></label>
        <button className="btn btn-ghost danger right" onClick={() => { if (confirm('Delete all classes, results, questions and sessions from this browser?')) { replaceAll({ v: 1, classes: [], questions: [], sessions: [], onboarded: false }); setMsg('Everything was deleted.') } }}>Delete everything</button>
      </div>
      {msg && <p className="toast" role="status">{msg}</p>}
      <h2 className="section-title mt2">Privacy</h2>
      <p className="lede">
        A student's answers leave their browser only when they copy their result code or download their result file and hand it to
        you. The code holds their name, the question ids and what they typed. Nothing else is collected, and the app makes no network
        requests after it loads.
      </p>
    </div>
  )
}
