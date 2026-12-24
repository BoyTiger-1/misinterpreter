// The desk itself: every handed-in answer is one sheet of paper. Loaded only when the desk is on screen.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { handOf } from './hands'

export interface SheetData { name: string; title: string; code: string; answer: string }
export interface DeskData {
  right: SheetData[]
  columns: { key: string; sheets: SheetData[] }[] // rule stacks, then the loose ones last
  words: string[] // painted on the desk
  sortedWords: string[]
}
export interface DeskHandle {
  setProgress(p: number): void
  play(to: 0 | 1, done?: () => void): void
  select(key: string | null): void
  setInset(right: number, top: number, bottom: number): void
  resize(): void
  dispose(): void
  progress(): number
}
export type Place = (labels: { key: string; x: number; y: number; w: number }[], pile: { x: number; y: number; w: number; h: number }) => void

const W = 1, H = 1.32, T = 0.013
const INK = '#1d1233', BLUE = '#2443c4'

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

function drawSheet(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, s: SheetData) {
  g.save()
  g.translate(x, y)
  g.beginPath(); g.rect(0, 0, w, h); g.clip()
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h)
  const u = w / 100
  g.strokeStyle = '#c3d8f4'; g.lineWidth = 0.55 * u
  for (let ly = 26; ly < 132; ly += 8.5) { g.beginPath(); g.moveTo(0, ly * u); g.lineTo(w, ly * u); g.stroke() }
  g.strokeStyle = '#f49ab0'; g.beginPath(); g.moveTo(11 * u, 0); g.lineTo(11 * u, h); g.stroke()
  const hand = handOf(s.name)
  g.fillStyle = BLUE; g.textBaseline = 'alphabetic'
  g.font = `700 ${17 * u * hand.size}px "${hand.font}"`
  g.fillText(s.name, 15 * u, 19 * u, 80 * u)
  g.fillStyle = INK
  const lines = s.code.split('\n')
  const fs = Math.min(8, 58 / 1.36 / lines.length, 82 / 0.6 / Math.max(...lines.map((l) => l.length)))
  g.letterSpacing = '0.01px'; g.font = `600 ${fs * u}px "JetBrains Mono", monospace`
  lines.forEach((l, i) => g.fillText(l, 15 * u, (36 + i * fs * 1.36) * u))
  const top = Math.min(98, 36 + lines.length * fs * 1.36 + 9)
  g.fillStyle = BLUE
  const al = s.answer.split('\n')
  const as = Math.min(20, 32 / Math.min(5, al.length))
  g.font = `700 ${as * hand.size * u}px "${hand.font}"`
  al.slice(0, 5).forEach((l, i) => g.fillText(l, 16 * u, (top + as * 0.6 + i * as) * u, 78 * u))
  g.restore()
}

function paintWords(cv: HTMLCanvasElement, words: string[]) {
  const g = cv.getContext('2d')!
  const font = (s: number) => { g.font = `800 ${s}px "Bricolage Grotesque", sans-serif`; (g as unknown as { letterSpacing: string }).letterSpacing = `${-0.045 * s}px` }
  font(100)
  const size = Math.min(340, (cv.width * 0.97 * 100) / Math.max(...words.map((w) => g.measureText(w).width)))
  const h = Math.ceil(size * (0.92 * words.length + 0.16))
  if (cv.height !== h) cv.height = h
  else g.clearRect(0, 0, cv.width, h)
  g.fillStyle = '#12061f'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  font(size)
  words.forEach((w, i) => g.fillText(w, cv.width / 2, size * (0.8 + 0.92 * i)))
}

interface Pose { x: number; y: number; z: number; r: number; tx: number; tz: number }

export async function createDesk(canvas: HTMLCanvasElement, data: DeskData, place: Place, reduce: boolean, plateOn: boolean): Promise<DeskHandle> {
  await Promise.all([
    document.fonts.load('800 80px "Bricolage Grotesque"'), document.fonts.load('600 20px "JetBrains Mono"'),
    ...['Kalam', 'Caveat', 'Gaegu'].map((f) => document.fonts.load(`700 30px "${f}"`)), document.fonts.load('400 30px "Patrick Hand"'), document.fonts.load('400 30px "Reenie Beanie"'),
  ]).catch(() => undefined)

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.NoToneMapping
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#2b1540')
  const cam = new THREE.PerspectiveCamera(26, 1, 1, 80)
  const trash: { dispose(): void }[] = []
  const keep = <X extends { dispose(): void }>(x: X): X => { trash.push(x); return x }

  // light: a low window on the left, with its bars falling across the desk
  scene.add(new THREE.HemisphereLight('#fff4e8', '#ff9a4d', 1.55))
  const sun = new THREE.DirectionalLight('#fff3dd', 2.35)
  sun.position.set(-7.5, 15, -4.5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.radius = 5
  sun.shadow.intensity = 0.72
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.012
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 10, bottom: -10, near: 1, far: 36 })
  scene.add(sun, sun.target)

  const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o }))
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = scene) => {
    keep(geo); const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = me.receiveShadow = true; parent.add(me); return me
  }

  // laminate top with a pale ply edge
  add(new RoundedBoxGeometry(34, 0.16, 15.4, 4, 0.07), mat('#ff7a1c', { roughness: 0.48 }), 0, -0.08, -3.95)
  const ply = mat('#f3cfa0'), ply2 = mat('#c98f57')
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(33.9, 0.085, 15.3), i % 2 ? ply2 : ply, 0, -0.2 - i * 0.085, -3.97)

  const front = scene.children.filter((o) => o instanceof THREE.Mesh)
  // words painted on the desk
  const wc = document.createElement('canvas'); wc.width = 2048; wc.height = 512
  const wt = keep(new THREE.CanvasTexture(wc)); wt.colorSpace = THREE.SRGBColorSpace; wt.anisotropy = 8
  const wm = keep(new THREE.MeshStandardMaterial({ map: wt, transparent: true, roughness: 1, color: '#c9b9dd' }))
  const wordPlane = add(new THREE.PlaneGeometry(1, 1), wm, 0, 0.004, -3); wordPlane.rotation.x = -Math.PI / 2; wordPlane.castShadow = false

  // ---------- the sheets ----------
  type Sheet = { d: SheetData; col: number; idx: number; n: number; cell: number }
  const sheets: Sheet[] = []
  data.right.forEach((d, i) => sheets.push({ d, col: -1, idx: i, n: data.right.length, cell: -1 }))
  data.columns.forEach((c, ci) => c.sheets.forEach((d, i) => sheets.push({ d, col: ci, idx: i, n: c.sheets.length, cell: -1 })))
  const N = sheets.length
  const wrong = sheets.filter((s) => s.col >= 0)
  const max = renderer.capabilities.maxTextureSize
  const cw = 288, ch = 380
  const across = Math.floor(Math.min(4096, max) / cw), down = Math.floor(Math.min(4096, max) / ch)
  const cap = across * down
  const fill = Math.min(14, data.right.length)
  wrong.slice(0, cap - fill).forEach((s, i) => (s.cell = i))
  const first = Math.min(wrong.length, cap - fill)
  const cells = Math.max(1, first + fill)
  const usedRows = Math.ceil(cells / across), usedCols = Math.min(across, cells)
  const ac = document.createElement('canvas'); ac.width = usedCols * cw; ac.height = usedRows * ch
  const ag = ac.getContext('2d')!
  const cellAt = (i: number): [number, number] => [(i % across) * cw, Math.floor(i / across) * ch]
  wrong.slice(0, first).forEach((s, i) => drawSheet(ag, ...cellAt(i), cw, ch, s.d))
  for (let i = 0; i < fill; i++) drawSheet(ag, ...cellAt(first + i), cw, ch, data.right[Math.floor((i * data.right.length) / fill)])
  sheets.forEach((s, i) => { if (s.cell < 0) s.cell = first + (fill ? i % fill : 0) })
  const atlas = keep(new THREE.CanvasTexture(ac)); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = 8

  const geo = keep(new THREE.BoxGeometry(W, T, H))
  const uvOff = new Float32Array(N * 2)
  sheets.forEach((s, i) => { const [x, y] = cellAt(s.cell); uvOff[i * 2] = x / ac.width; uvOff[i * 2 + 1] = 1 - (y + ch) / ac.height })
  geo.setAttribute('cell', new THREE.InstancedBufferAttribute(uvOff, 2))
  // sides and underside sample a blank white corner of the sheet
  const uv = geo.attributes.uv as THREE.BufferAttribute, nor = geo.attributes.normal as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) if (nor.getY(i) < 0.5) uv.setXY(i, 0.985, 0.985)
  const paper = keep(new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.9 }))
  paper.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = cell + vMapUv * vec2(${(cw / ac.width).toFixed(6)}, ${(ch / ac.height).toFixed(6)});`)
  }
  const inst = new THREE.InstancedMesh(geo, paper, Math.max(1, N))
  inst.count = N
  inst.castShadow = inst.receiveShadow = true
  inst.frustumCulled = false
  scene.add(inst)
  const tint = new THREE.Color()
  const r = rng(5)
  for (let i = 0; i < N; i++) { const v = 0.93 + r() * 0.07; inst.setColorAt(i, tint.setRGB(v, v, v)) }

  // ---------- props ----------
  const props = new THREE.Group(); scene.add(props)
  const redPen = new THREE.Group(); props.add(redPen)
  const red = mat('#d3123f', { roughness: 0.3 })
  const lie = (m: THREE.Mesh) => { m.rotation.z = Math.PI / 2; return m }
  lie(add(new THREE.CylinderGeometry(0.075, 0.075, 1.5, 20), mat('#ffffff', { roughness: 0.3 }), 0, 0, 0, redPen))
  lie(add(new THREE.CylinderGeometry(0.088, 0.088, 0.62, 20), red, 0.62, 0, 0, redPen))
  lie(add(new THREE.CylinderGeometry(0.07, 0.02, 0.26, 20), red, -0.88, 0, 0, redPen))
  add(new RoundedBoxGeometry(0.55, 0.03, 0.05, 2, 0.012), red, 0.6, 0.11, 0, redPen)
  const notes = new THREE.Group(); props.add(notes)
  const yel = mat('#ffe04d')
  for (let i = 0; i < 9; i++) { const n = add(new THREE.BoxGeometry(0.82, 0.03, 0.82), yel, 0, 0.015 + i * 0.03, 0, notes); n.rotation.y = (i % 3) * 0.02 }
  const apple = new THREE.Group(); props.add(apple)
  const prof: THREE.Vector2[] = []
  for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + (i / 26) * Math.PI; const rr = 0.44 * Math.cos(a) * (1 + 0.16 * Math.sin(a)); prof.push(new THREE.Vector2(Math.max(0.0001, rr), 0.4 + 0.38 * Math.sin(a) - 0.17 * Math.exp(-((rr / 0.15) ** 2)) * Math.sign(a))) }
  add(new THREE.LatheGeometry(prof, 40), mat('#8fcf2f', { roughness: 0.22 }), 0, 0, 0, apple)
  const stem = add(new THREE.CylinderGeometry(0.018, 0.026, 0.3, 8), mat('#5b3214'), 0.03, 0.78, 0, apple); stem.rotation.z = -0.25
  const clipMat = mat('#2443c4', { roughness: 0.25, metalness: 0.4 })
  const clipPts = [[0.1, 0.32], [0.1, -0.22], [0, -0.33], [-0.1, -0.22], [-0.1, 0.3], [-0.02, 0.38], [0.055, 0.3], [0.055, -0.16], [0, -0.22], [-0.05, -0.16], [-0.05, 0.2]].map(([x, z]) => new THREE.Vector3(x, 0.02, z))
  const clipGeo = keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(clipPts, false, 'catmullrom', 0.35), 90, 0.014, 8))
  const clips = [0, 1, 2].map((i) => { const m = new THREE.Mesh(clipGeo, clipMat); m.castShadow = true; m.rotation.y = 0.5 + i * 1.3; props.add(m); return m })

  // the nameplate on the front edge
  const plate = new THREE.Group(); scene.add(plate)
  const tri = new THREE.Shape(); tri.moveTo(-0.3, 0); tri.lineTo(0.3, 0); tri.lineTo(0.05, 0.5); tri.lineTo(-0.05, 0.5); tri.closePath()
  const prism = add(new THREE.ExtrudeGeometry(tri, { depth: 3.1, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), mat('#2b1540', { roughness: 0.35 }), 0, 0, 0, plate)
  prism.rotation.y = -Math.PI / 2; prism.position.set(1.55, 0.015, 0)
  const pc = document.createElement('canvas'); pc.width = 1240; pc.height = 200
  const pg = pc.getContext('2d')!; pg.fillStyle = '#fff'; pg.font = '800 158px "Bricolage Grotesque"'; pg.textAlign = 'center'; (pg as unknown as { letterSpacing: string }).letterSpacing = '-4px'; pg.fillText('Misinterpreter', 620, 146, 1200)
  const pt = keep(new THREE.CanvasTexture(pc)); pt.colorSpace = THREE.SRGBColorSpace; pt.anisotropy = 8
  const face = add(new THREE.PlaneGeometry(2.85, 0.46), keep(new THREE.MeshBasicMaterial({ map: pt, transparent: true })), 0, 0.265, 0.2, plate)
  face.rotation.x = -Math.atan2(0.25, 0.5); face.castShadow = false

  // ---------- layout ----------
  let p = 0
  let vw = 1, vh = 1, insetR = 0, insetT = 0, insetB = 0, tall = false
  let from: Pose[] = [], to: Pose[] = [], heads: { key: string; x: number; z: number; len: number; y: number }[] = []
  const lookPile = { x: 0, z: 0, w: 1, h: 1 }, lookSorted = { x: 0, z: 0, w: 1, h: 1 }

  function layout() {
    tall = vw - insetR < vh * 0.92
    const q = rng(9)
    // the pile: rest each sheet on whatever is already under it
    const cell = 0.24, map = new Map<string, number>()
    const spreadX = (tall ? 1.05 : 2.3) * Math.min(1.1, 0.55 + N / 640), spreadZ = (tall ? 1.05 : 0.85) * Math.min(1.1, 0.55 + N / 640)
    const order = sheets.map((_, i) => i).sort((a, b) => Math.sin(a * 127.1 + 3) - Math.sin(b * 127.1 + 3))
    from = new Array(N)
    for (const i of order) {
      const g1 = (q() + q()) - 1, g2 = (q() + q()) - 1
      const x = g1 * spreadX, z = g2 * spreadZ, rot = (q() - 0.5) * 1.5
      const keys: string[] = []
      for (let a = -0.4; a <= 0.41; a += 0.2) for (let b = -0.52; b <= 0.53; b += 0.26) keys.push(`${Math.round((x + a * Math.cos(rot) + b * Math.sin(rot)) / cell)},${Math.round((z - a * Math.sin(rot) + b * Math.cos(rot)) / cell)}`)
      const hs = keys.map((k) => map.get(k) ?? 0).sort((a, b) => b - a)
      const y = (hs[0] * 2 + hs[Math.floor(hs.length / 3)]) / 3 + T
      keys.forEach((k) => map.set(k, y))
      from[i] = { x, y, z: z + (tall ? 0.35 : 0.8), r: rot, tx: (q() - 0.5) * 0.07, tz: (q() - 0.5) * 0.07 }
    }
    const C = data.columns.length
    const gap = 1.36
    heads = []
    to = new Array(N)
    const maxLen = tall ? 0.95 : 1.75
    const cols = tall ? 3 : C + 1
    const slot = (k: number) => { const row = tall ? Math.floor(k / 3) : 0; const inRow = tall ? Math.min(3, C + 1 - row * 3) : cols; return { x: ((k % cols) - (inRow - 1) / 2) * gap, z: row * 4.1 - (tall ? 1.7 : 0) } }
    // rules first, loose next, and the "right" block at the far left (wide) or last (tall)
    const colSlot = (ci: number) => slot(tall ? ci : ci + 1)
    data.columns.forEach((c, ci) => {
      const s = colSlot(ci); const n = c.sheets.length
      heads.push({ key: c.key, x: s.x, z: s.z - H / 2, y: n * T, len: n > 1 ? Math.min(maxLen, (n - 1) * 0.3) : 0 })
    })
    const rs = slot(tall ? C : 0)
    const blocks = Math.max(1, Math.min(3, Math.ceil(data.right.length / 80)))
    heads.push({ key: 'right', x: rs.x, z: rs.z - H / 2, y: Math.ceil(data.right.length / blocks) * T, len: (blocks - 1) * 0.5 })
    sheets.forEach((s, i) => {
      const j = () => (q() - 0.5) * 0.035
      if (s.col < 0) {
        const b = s.idx % blocks, lvl = Math.floor(s.idx / blocks)
        to[i] = { x: rs.x + j(), y: (lvl + 1) * T + b * 0.004, z: rs.z + b * 0.5 + j(), r: j() * 1.2, tx: 0, tz: 0 }
        if (b > 0) to[i].y += 0
      } else {
        const h = heads[s.col]; const st = s.n > 1 ? h.len / (s.n - 1) : 0
        to[i] = { x: h.x + j(), y: (s.idx + 1) * (T + 0.002), z: h.z + H / 2 + s.idx * st, r: j(), tx: s.n > 1 ? 0.012 : 0, tz: 0 }
      }
    })
    // stand the "right" blocks clear of each other
    if (blocks > 1) sheets.forEach((s, i) => { if (s.col < 0) { const b = s.idx % blocks; to[i].x = rs.x + (b - (blocks - 1) / 2) * 0.1; to[i].z = rs.z + b * 0.42; to[i].y = Math.floor(s.idx / blocks) * T + T + b * Math.ceil(data.right.length / blocks) * T * 0.0 + b * 0.05 } })
    const total = cols * gap
    if (tall) {
      const rows = Math.ceil((C + 1) / 3)
      Object.assign(lookPile, { x: 0, z: -1.0, w: 4.3, h: 7.1 })
      Object.assign(lookSorted, { x: 0, z: (rows - 1) * 2.05 - 2.05, w: total + 0.2, h: rows * 3.8 + 0.7 })
    } else {
      Object.assign(lookPile, { x: 0, z: -0.12, w: 10.2, h: 7.8 })
      Object.assign(lookSorted, { x: 0, z: -0.5, w: total + 0.5, h: 7.7 })
    }
    redPen.position.set(tall ? -1.6 : 3.7, 0.09, tall ? 2.0 : 1.6); redPen.rotation.y = tall ? 0.5 : 0.7
    notes.position.set(tall ? 1.7 : -4.25, 0, tall ? 1.75 : 1.05); notes.rotation.y = 0.24
    apple.position.set(tall ? 9 : 4.3, 0, tall ? 0 : -0.15)
    clips.forEach((c, i) => c.position.set((tall ? 9 : -4.35) + i * 0.34, 0, -0.55 + (i % 2) * 0.28))
    front.forEach((o, i) => (o.position.z = (i ? -3.97 : -3.95) + (tall ? 5 : 0)))
    plate.position.set(0, 0, 3.3); plate.visible = !tall && plateOn
    // once sorted, the words sit just behind the tallest label
    wordsZ = -2.15
    if (!tall) {
      const keepP = p, keepF = focus; p = 1; focus = 0; aim()
      const top = Math.min(...heads.map((h) => toScreen(h.x, h.y, h.z).y)) - 102
      while (wordsZ > -4 && toScreen(0, 0, wordsZ).y > top) wordsZ -= 0.05
      p = keepP; focus = keepF; aim()
    }
    paint()
  }
  let wordsZ = -2.15
  // The painted words lie on the desk, stretched away from the viewer so they read as normal type.
  let wordsShown: string[] = []
  function paint() {
    const done = p > 0.55
    let want = done ? data.sortedWords : data.words
    if (tall) want = done ? [] : want.flatMap((w) => { const a = w.split(' '); const k = Math.ceil(a.length / 2); return a.length > 2 ? [a.slice(0, k).join(' '), a.slice(k).join(' ')] : [w] })
    if (want.join() !== wordsShown.join()) {
      wordsShown = want
      if (want.length) { paintWords(wc, want); wt.dispose(); wt.needsUpdate = true }
    }
    wordPlane.visible = want.length > 0
    const ww = tall ? 3.9 : done ? 8.6 : 9.6, deep = ww * (wc.height / wc.width) * 1.16
    wordPlane.scale.set(ww, deep, 1)
    wordPlane.position.z = (tall ? -2.55 : done ? wordsZ : -2.12) - deep / 2
  }

  // ---------- drawing ----------
  let sel: string | null = null, focus = 0, focusAt = { x: 0, z: 0 }
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), V = new THREE.Vector3()
  function poseAll() {
    const spin = rng(77)
    for (let i = 0; i < N; i++) {
      const a = from[i], b = to[i], s = sheets[i]
      const wait = s.col < 0 ? 0.42 * (s.idx / Math.max(1, s.n)) : 0.2 + 0.38 * (s.idx / Math.max(1, s.n)) + 0.02 * s.col
      const t = ease(clamp((p - wait) / 0.4)); const k = spin()
      const lift = Math.sin(Math.PI * t) * (0.9 + k * 1.1)
      P.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + lift, a.z + (b.z - a.z) * t)
      E.set(a.tx + (b.tx - a.tx) * t + lift * (k - 0.5) * 0.5, a.r + (b.r - a.r) * t + Math.sin(Math.PI * t) * (k - 0.5) * 2, a.tz + (b.tz - a.tz) * t + lift * (0.5 - k) * 0.4)
      M.compose(P, Q.setFromEuler(E), S)
      inst.setMatrixAt(i, M)
    }
    inst.instanceMatrix.needsUpdate = true
    paint()
    wm.opacity = p > 0 && p < 1 ? clamp(Math.abs(p - 0.55) * 7) : 1
    const out = ease(clamp(p * 2.2))
    props.position.set(0, 0, 0)
    if (!tall) { apple.position.x = 4.3 + out * 3; redPen.position.x = 3.7 + out * 3; notes.position.x = -4.25 - out * 3.4; clips.forEach((c, i) => (c.position.x = -4.35 + i * 0.34 - out * 3.4)) } else { redPen.position.x = -1.6 - out * 3; notes.position.x = 1.7 + out * 3 }
  }
  function aim() {
    const t = ease(clamp(p * 1.25 - 0.1)), f = ease(focus)
    const mix = (a: number, b: number, c: number) => (a + (b - a) * t) * (1 - f) + c * f
    const w = mix(lookPile.w, lookSorted.w, tall ? 2.6 : 5.2), h = mix(lookPile.h, lookSorted.h, tall ? 3.4 : 4.6)
    const cx = mix(lookPile.x, lookSorted.x, focusAt.x * (tall ? 1 : 0.72)), cz = mix(lookPile.z, lookSorted.z, focusAt.z - 0.1)
    const ib = insetB * (1 - t), aw = Math.max(200, vw - insetR), ah = Math.max(200, vh - ib - insetT)
    const pitch = THREE.MathUtils.degToRad(tall ? 68 : 57 + 3 * t)
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (ah / vh)
    const th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * (aw / vh)
    const d = Math.max(w / 2 / th + (h / 2) * Math.cos(pitch) * 0.55, ((h / 2) * Math.sin(pitch)) / tv + (h / 2) * Math.cos(pitch) * 0.4)
    cam.position.set(cx + mouse.x * 0.35, d * Math.sin(pitch), cz + d * Math.cos(pitch) + mouse.y * 0.2)
    cam.lookAt(cx, 0, cz)
    cam.aspect = vw / vh
    cam.setViewOffset(vw, vh, insetR / 2, (ib - insetT) / 2, vw, vh)
    cam.updateMatrixWorld()
  }
  const toScreen = (x: number, y: number, z: number) => { V.set(x, y, z).project(cam); return { x: ((V.x + 1) / 2) * vw, y: ((1 - V.y) / 2) * vh } }
  let raf = 0, dead = false, anim: { to: number; done?: () => void } | null = null, last = 0
  function frame(now: number) {
    raf = 0
    if (dead) return
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016)
    let more = false
    if (anim) {
      const speed = 1 / 2.7
      p = anim.to > p ? Math.min(anim.to, p + dt * speed) : Math.max(anim.to, p - dt * speed * 2)
      if (p === anim.to) { const d = anim.done; anim = null; d?.() } else more = true
      poseAll()
    }
    const ft = sel ? 1 : 0
    if (focus !== ft) { focus = reduce ? ft : ft > focus ? Math.min(1, focus + dt * 1.7) : Math.max(0, focus - dt * 1.7); if (focus !== ft) more = true }
    if (sel) { const h = heads.find((x) => x.key === sel); if (h) { const k = focus < 0.05 || reduce ? 1 : 1 - Math.exp(-dt * 7); focusAt = { x: focusAt.x + (h.x - focusAt.x) * k, z: focusAt.z + (h.z + H / 2 + h.len / 2 - focusAt.z) * k }; if (Math.abs(focusAt.x - h.x) > 0.004) more = true } }
    mouse.x += (mouse.tx - mouse.x) * 0.09; mouse.y += (mouse.ty - mouse.y) * 0.09
    if (Math.abs(mouse.tx - mouse.x) + Math.abs(mouse.ty - mouse.y) > 0.004) more = true
    aim()
    if (!anim) wm.opacity = 1 - clamp(focus * 2)
    renderer.render(scene, cam)
    const a = toScreen(from.length ? -1.9 : 0, 0.6, 0.6), b = toScreen(1.9, 0.6, 0.6), c0 = toScreen(0, 0.6, -0.9), c1 = toScreen(0, 0.1, 2.1)
    place(heads.map((h) => { const s0 = toScreen(h.x - W / 2, h.y, h.z), s1 = toScreen(h.x + W / 2, h.y, h.z); return { key: h.key, x: (s0.x + s1.x) / 2, y: s0.y, w: s1.x - s0.x } }), { x: a.x, y: c0.y, w: b.x - a.x, h: c1.y - c0.y })
    last = more ? now : 0
    if (more) kick()
  }
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(frame) }
  function resize() {
    const box = canvas.parentElement!.getBoundingClientRect()
    vw = Math.max(1, box.width); vh = Math.max(1, box.height)
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    renderer.setSize(vw, vh, false)
    layout(); poseAll(); kick()
  }
  const onMove = (e: PointerEvent) => { if (reduce || e.pointerType !== 'mouse') return; mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; kick() }
  window.addEventListener('pointermove', onMove, { passive: true })
  resize()

  return {
    setProgress(v) { anim = null; p = clamp(v); poseAll(); kick() },
    progress: () => p,
    play(t, done) { if (reduce) { p = t; poseAll(); kick(); done?.() } else { anim = { to: t, done }; kick() } },
    select(k) { if (k && !sel) { const h = heads.find((x) => x.key === k); if (h) focusAt = { x: h.x, z: h.z + H / 2 + h.len / 2 } } sel = k; kick() },
    setInset(rgt, t, btm) { if (rgt !== insetR || t !== insetT || btm !== insetB) { insetR = rgt; insetT = t; insetB = btm; layout(); poseAll(); kick() } },
    resize,
    dispose() { dead = true; cancelAnimationFrame(raf); window.removeEventListener('pointermove', onMove); trash.forEach((x) => x.dispose()); inst.dispose(); renderer.dispose() },
  }
}
