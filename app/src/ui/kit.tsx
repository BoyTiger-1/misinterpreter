// Shared pieces of the desk: the slip of student work, icons, and small helpers used on every page.
import { useMemo, type ReactNode } from 'react'
import { analyse, type Analysed, type Slip } from '../desk/pile'
import { handOf } from '../desk/hands'
import { getData, poolOf, setData, type ClassRoom } from '../store'
import type { DeskClass } from '../desk/pile'
import { Code } from './Code'

export const lower = (s: string) => (/^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s)
export const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`
export const day = (t: number) => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
export const pct = (p: number) => (p < 0.005 ? '<1%' : p > 0.995 ? '>99%' : `${Math.round(p * 100)}%`)
export const isSample = (c: { name: string }) => c.name.startsWith('Sample:')
export const cleanName = (c: { name: string }) => c.name.replace(/^Sample:\s*/, '')

// Analysing a class takes a moment, so keep the result until its students or questions change.
const cache = new WeakMap<object, { bank: unknown; custom: unknown; rows: Analysed[] }>()
export function rowsOf(c: ClassRoom): Analysed[] {
  const hit = cache.get(c.students)
  if (hit && hit.bank === c.bankIds && hit.custom === c.custom) return hit.rows
  const rows = analyse(c)
  cache.set(c.students, { bank: c.bankIds, custom: c.custom, rows })
  return rows
}
export function useRows(c: ClassRoom | undefined): Analysed[] {
  return useMemo(() => (c ? rowsOf(c) : []), [c])
}
export function patchClass(id: string, p: Partial<DeskClass>) {
  setData((d) => ({ ...d, classes: d.classes.map((c) => (c.id === id ? { ...c, ...p } : c)) }))
}
export const classById = (id: string) => getData().classes.find((c) => c.id === id) as DeskClass | undefined
export { poolOf }

export function Hand({ name, children, className = '' }: { name: string; children: ReactNode; className?: string }) {
  return <span className={`${handOf(name).css} ${className}`}>{children}</span>
}

// One answer, marked: the student's writing in blue, the red pen in red.
export function SlipCard({ slip, href, showName = true, you }: { slip: Slip; href?: string; showName?: boolean; you?: boolean }) {
  const { turn } = slip
  return (
    <article className="slip">
      {showName && <p className="slip-name">{href ? <a href={href}><Hand name={slip.name}>{slip.name}</Hand></a> : <Hand name={slip.name}>{slip.name}</Hand>}</p>}
      <p className="slip-q">{turn.item.title}</p>
      <Code code={turn.item.code} compact />
      <div className="slip-a">
        <div><span className="k">{you ? 'You wrote' : 'Wrote'}</span><pre className={`${handOf(slip.name).css} wrote ${turn.correct ? '' : 'ringed'}`}>{turn.answer}</pre></div>
        {turn.correct ? <span className="tick" role="img" aria-label="Right">✓</span> : <div><span className="k">Python prints</span><pre className="redpen">{turn.pythonOut}</pre></div>}
      </div>
    </article>
  )
}

// A pile of paper with one sheet for each thing counted.
export function Pile({ n, big }: { n: number; big?: boolean }) {
  const k = Math.min(60, n)
  return <span className={`pile3 ${big ? 'big' : ''}`} style={{ '--h': `${66 + k * (big ? 2.8 : 5)}px` } as React.CSSProperties} role="img" aria-label={`A pile of ${n}`}><span>{Array.from({ length: k }, (_, i) => <i key={i} style={{ transform: `translateZ(${i * (big ? 3.2 : 6)}px) rotate(${((i * 37) % 9) - 4}deg)` }} />)}</span></span>
}

const P: Record<string, ReactNode> = {
  menu: <path d="M3 6h18M3 12h18M3 18h18" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  print: <><path d="M7 9V3h10v6M7 18H4V9h16v9h-3" /><path d="M7 14h10v7H7z" /></>,
  link: <><path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1" /><path d="M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1" /></>,
  cal: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 2v5M16 2v5" /></>,
  next: <path d="M4 12h15M13 5l7 7-7 7" />,
  prev: <path d="M20 12H5M11 5l-7 7 7 7" />,
  down: <path d="M12 3v13M6 11l6 6 6-6M4 21h16" />,
  check: <path d="M4 13l5 5L20 6" />,
}
export function Icon({ n }: { n: keyof typeof P | string }) {
  return <svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>
}

export function Blank({ title, children }: { title: string; children: ReactNode }) {
  return <section className="blank"><div className="blank-sheets" aria-hidden="true"><i /><i /><i /></div><div><h1 className="h1">{title}</h1>{children}</div></section>
}
