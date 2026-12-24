import { useEffect, useMemo, useState } from 'react'
import { nextJob, nextSchoolDay, sortPile, type DeskClass } from '../desk/pile'
import { useData } from '../store'
import { Desk, type StackKey } from './Desk'
import { StackPanel } from './StackPanel'
import { cleanName, Icon, isSample, plural, rowsOf } from './kit'
import { keepSample, sampleClass } from './sample'
import { go } from '../App'
import type { Analysed } from '../desk/pile'

// First visit: a sample pile to sort. After that: the last class you worked on, and its next job.
export function Home() {
  const data = useData()
  const mine = data.classes as DeskClass[]
  const c = useMemo(() => mine.find((x) => x.students.length > 0) ?? null, [mine])
  const sample = useMemo(() => (c ? null : sampleClass()), [c])
  const shown = (c ?? sample)!
  const [rows, setRows] = useState<Analysed[] | null>(null)
  useEffect(() => { const t = setTimeout(() => setRows(rowsOf(shown)), 30); return () => clearTimeout(t) }, [shown])
  const pile = useMemo(() => (rows ? sortPile(rows) : null), [rows])
  const [sorted, setSorted] = useState(!!c)
  const [sel, setSel] = useState<StackKey | null>(null)
  const [zoom, setZoom] = useState(false)
  const selected = sel ?? pile?.stacks[0]?.id ?? 'right'
  const pick = (k: StackKey) => { setSel(k); setZoom(true) }
  const next = c && pile ? nextJob(c, mine, pile.stacks) : null
  const waiting = mine.filter((x) => !x.students.length)

  return (
    <Desk pile={pile} students={shown.students.length} words={['Don’t mark the pile.']} sorted={sorted && !!pile} onSorted={() => setSorted(true)}
      selected={selected} onSelect={pick} zoom={zoom}
      panel={sorted && pile ? <>
        {c && next && (
          <section className="next">
            <h2>{cleanName(c)}{isSample(c) && ' (sample)'}</h2>
            <p>{next.detail}</p>
            <a className="btn main" href={`#${next.path}`}>{next.label}<Icon n="next" /></a>
            <p className="fine"><a href={`#/class/${c.id}`}>Go through the stacks</a><a href="#/teach">{mine.length > 1 ? `All ${mine.length} classes` : 'Start another class'}</a>{waiting.length > 0 && <a href={`#/class/${waiting[0].id}/collect`}>{cleanName(waiting[0])} is waiting for work</a>}</p>
          </section>
        )}
        {!c && <StackPanel pile={pile} selected={selected} onSelect={pick} students={shown.students.length}
          primary={(rule) => <button className="btn main" onClick={() => go(`/class/${keepSample({ rule, minutes: 15, date: nextSchoolDay(), time: '09:00', notes: '' })}/tomorrow`)}>Teach this tomorrow</button>}
          note={<><a className="btn" href="#/teach">Use my own class</a><p className="fine">These 24 students are made up. Their answers come from a simulator, and the sorting is done by the real engine. {zoom && <button className="link" onClick={() => setZoom(false)}>See the whole desk</button>}</p></>} />}
      </> : undefined}>
      <p className="home-say">{pile ? `${pile.total} answers from ${shown.students.length} made-up students.` : 'One class’s answers.'} Misinterpreter reads what they think Python prints and finds the wrong rule behind it.</p>
      <p className="home-own"><a className="btn" href="#/teach">Use my own class</a><span>{plural(20, 'known wrong rule')}. No account. Nothing leaves this browser.</span></p>
    </Desk>
  )
}
