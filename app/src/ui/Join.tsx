import { useCallback, useEffect, useState } from 'react'
import { Runner } from './Runner'
import { bankIdsOf, decode, poolOf, type JoinPayload } from '../store'
import { saveSession } from './Practice'
import type { SessionState } from '../engine/session'
import { Blank, cleanName } from './kit'
import { go, type ReplayTarget } from '../App'

export function Join({ code }: { code: string; openReplay: (t: ReplayTarget) => void }) {
  const [p, setP] = useState<JoinPayload | null>(null)
  const [err, setErr] = useState('')
  const [name, setName] = useState('')
  const [started, setStarted] = useState(false)

  useEffect(() => {
    if (!code) { setErr('The link is missing its class code. Ask your teacher to copy it again.'); return }
    decode<JoinPayload>(code).then((x) => { if (x?.v !== 1 || !x.c) throw new Error('bad'); setP(x) }).catch(() => setErr("Part of the link is missing. Ask your teacher to copy it again; long links can get cut off when pasted."))
  }, [code])

  const onDone = useCallback((s: SessionState) => {
    if (!p) return
    const saved = saveSession(s, { name: name.trim(), classId: p.c, className: p.n, bankIds: bankIdsOf(p), custom: p.q })
    go(`/me/${saved.id}`)
  }, [p, name])

  if (err) return <Blank title="That link didn’t work."><p className="lead">{err}</p><a className="btn" href="#/practice">Practise on your own instead</a></Blank>
  if (!p) return <p className="lead">Opening the class…</p>
  const pool = poolOf({ bankIds: bankIdsOf(p), custom: p.q })
  if (!started) return (
    <form className="cover sheet" onSubmit={(e) => { e.preventDefault(); if (name.trim()) setStarted(true) }}>
      <p className="cover-class">{cleanName({ name: p.n })}</p>
      <h1 className="h1">What does Python print?</h1>
      <p className="lead">You’ll read up to {p.m} short programs and write what each one prints. It takes about {Math.round(p.m * 0.8)} minutes. There’s no grade.</p>
      <label className="field" htmlFor="sname">Your name, as your teacher knows you<input id="sname" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={60} /></label>
      <button className="btn main" disabled={!name.trim()}>Start</button>
      <p className="fine">Your answers stay on this device until you send them to your teacher at the end.</p>
    </form>
  )
  return <Runner pool={pool} maxQ={p.m} onDone={onDone} demo={false} engineDefault={false} who={name.trim()} />
}
