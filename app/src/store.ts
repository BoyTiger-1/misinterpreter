// Local persistence (localStorage) and the share/result codes.
// There is no server: a class travels to students as a link, and results
// travel back to the teacher as a code or a small file.

import { useSyncExternalStore } from 'react'
import { ITEMS, type Item } from './engine/items'
import type { Answer } from './engine/session'

export interface StudentResult { id: string; name: string; submittedAt: number; answers: Answer[]; via: 'device' | 'code' | 'file' }
export interface ClassRoom {
  id: string
  name: string
  createdAt: number
  bankIds: string[] // bank questions in the pool
  custom: Item[] // teacher-written questions in the pool
  maxQuestions: number
  students: StudentResult[]
  followOf?: string // id of the first-round class this follow-up checks
}
export interface SavedSession {
  id: string
  name: string
  startedAt: number
  finishedAt: number
  classId?: string
  className?: string
  bankIds: string[]
  custom: Item[]
  answers: Answer[]
}
export interface Data { v: 1; classes: ClassRoom[]; questions: Item[]; sessions: SavedSession[]; onboarded: boolean }

const KEY = 'misinterpreter.v1'
const EMPTY: Data = { v: 1, classes: [], questions: [], sessions: [], onboarded: false }

let cache: Data = load()
const listeners = new Set<() => void>()

function load(): Data {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const d = JSON.parse(raw)
    return { ...EMPTY, ...d }
  } catch {
    return EMPTY
  }
}
export function getData(): Data { return cache }
export function setData(fn: (d: Data) => Data) {
  cache = fn(cache)
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* storage full or blocked: keep in memory */ }
  listeners.forEach((l) => l())
}
export function useData(): Data {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => cache)
}
export function replaceAll(d: Data) { setData(() => ({ ...EMPTY, ...d, v: 1 })) }

export const uid = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function poolOf(c: { bankIds: string[]; custom: Item[] }): Item[] {
  const ids = new Set(c.bankIds)
  return [...ITEMS.filter((i) => ids.has(i.id)), ...c.custom]
}

// ---------- codes ----------
function b64url(bytes: Uint8Array): string {
  let s = ''
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}
export async function encode(obj: unknown): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(obj))
  return b64url(await pipe(json, new CompressionStream('deflate-raw')))
}
export async function decode<T>(code: string): Promise<T> {
  const bytes = await pipe(unb64url(code.trim()), new DecompressionStream('deflate-raw'))
  return JSON.parse(new TextDecoder().decode(bytes)) as T
}

export interface JoinPayload { v: 1; c: string; n: string; b: string[]; q: Item[]; m: number }
export interface ResultPayload { v: 1; kind: 'misinterpreter-result'; c: string; cn: string; s: string; n: string; a: [string, string, number][]; f: number }

export function joinPayload(c: ClassRoom): JoinPayload {
  // store bank ids compactly; "*" means the whole bank
  const all = c.bankIds.length === ITEMS.length
  return { v: 1, c: c.id, n: c.name, b: all ? ['*'] : c.bankIds, q: c.custom, m: c.maxQuestions }
}
export function bankIdsOf(p: JoinPayload): string[] {
  return p.b[0] === '*' ? ITEMS.map((i) => i.id) : p.b
}
export function resultPayload(s: SavedSession): ResultPayload {
  return { v: 1, kind: 'misinterpreter-result', c: s.classId ?? '', cn: s.className ?? '', s: s.id, n: s.name, a: s.answers.map((a) => [a.itemId, a.answer, a.at]), f: s.finishedAt }
}
export function resultToStudent(r: ResultPayload, via: StudentResult['via']): StudentResult {
  return { id: r.s, name: r.n, submittedAt: r.f, answers: r.a.map(([itemId, answer, at]) => ({ itemId, answer, at })), via }
}

// Merge results into a class; returns how many were new / updated / for another class.
export function addResults(classId: string, results: ResultPayload[], via: StudentResult['via']) {
  let added = 0, updated = 0, wrongClass = 0
  setData((d) => ({
    ...d,
    classes: d.classes.map((c) => {
      if (c.id !== classId) return c
      const students = [...c.students]
      for (const r of results) {
        if (r.c !== classId) { wrongClass++; continue }
        const st = resultToStudent(r, via)
        const i = students.findIndex((x) => x.id === st.id)
        if (i >= 0) { students[i] = st; updated++ } else { students.push(st); added++ }
      }
      return { ...c, students }
    }),
  }))
  return { added, updated, wrongClass }
}

export function download(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
