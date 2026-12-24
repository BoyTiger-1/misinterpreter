// Every page at every size: a screenshot, plus a check for sideways scroll, page errors, clipped words,
// small text, and one block of text sitting on another.  node e2e/pages.mjs <out dir> [sizes] [pages]
import { BASE, open, page, problems } from './browser.mjs'
import { mkdirSync } from 'node:fs'
const OUT = process.argv[2] || '/tmp/pages'; mkdirSync(OUT, { recursive: true })
const sizes = (process.argv[3] || '1440x900,1200x750,390x844').split(',').map((s) => s.split('x').map(Number))
const only = process.argv[4]?.split(',')
const b = await open()
const check = () => {
  const bad = []
  if (document.documentElement.scrollWidth > innerWidth) bad.push(`sideways scroll ${document.documentElement.scrollWidth - innerWidth}px`)
  const boxes = []
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0 || e.classList.contains('sr-only') || e.classList.contains('print-only')) return false } return true }
  const walk = document.createTreeWalker(document.querySelector('dialog[open]') || document.querySelector('.shell'), NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const n = walk.currentNode; if (!n.textContent.trim()) continue
    const el = n.parentElement; if (!shown(el) || el.closest('details:not([open])') && !el.closest('summary') || el.closest('option, .print-only, .grid-scroll, .ledger, .ws-scroll')) continue
    if (parseFloat(getComputedStyle(el).fontSize) < 14 && !el.closest('svg')) bad.push(`small text: ${n.textContent.trim().slice(0, 30)}`)
    const r = document.createRange(); r.selectNodeContents(n)
    for (const q of r.getClientRects()) if (q.width > 2) boxes.push({ q, el, t: n.textContent.trim().slice(0, 24), clip: el.closest('.code, .desk-panel') })
  }
  for (const x of boxes) if (!x.clip && (x.q.right > innerWidth + 1 || x.q.left < -1)) bad.push(`off screen: ${x.t}`)
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], c = boxes[j]; if (a.el === c.el || a.clip !== c.clip) continue
    const w = Math.min(a.q.right, c.q.right) - Math.max(a.q.left, c.q.left), h = Math.min(a.q.bottom, c.q.bottom) - Math.max(a.q.top, c.q.top)
    if (w > 4 && h > Math.min(a.q.height, c.q.height) * 0.42) bad.push(`overlap: "${a.t}" / "${c.t}"`)
  }
  return [...new Set(bad)].slice(0, 6)
}
for (const [w, h] of sizes) {
  const p = await page(b, w, h)
  const go = async (path) => { await p.goto('about:blank'); await p.goto(BASE + '#' + path) }
  const shot = async (name, full = false) => {
    if (only && !only.includes(name)) return
    await p.waitForTimeout(650)
    for (const x of await p.evaluate(check)) problems.push(`${w} ${name}: ${x}`)
    await p.screenshot({ path: `${OUT}/${name}-${w}.png`, fullPage: full })
  }
  const desk = () => p.waitForSelector('.desk.ready', { timeout: 30000 })
  await go('/'); await desk(); await shot('home')
  await p.click('.stage-go .btn'); await p.waitForSelector('.desk-panel', { timeout: 15000 }); await shot('sorted')
  await p.click('.stack-label >> nth=1'); await p.waitForTimeout(900); await shot('zoom')
  await p.click('.menu-btn'); await shot('menu'); await p.keyboard.press('Escape')
  await go('/teach'); await shot('classes-empty'); await go('/me'); await shot('past-empty')
  await go('/teach'); await p.click('button:has-text("Open a sample class")'); await p.waitForFunction(() => /class\//.test(location.hash)); await desk(); await shot('stacks')
  const id = (await p.evaluate(() => location.hash)).split('/')[2]
  await go('/'); await desk(); await shot('home-back')
  await go('/teach'); await shot('classes')
  await go(`/class/${id}/collect`); await shot('collect', true); await p.click('text=On paper'); await shot('paper', true)
  await go(`/class/${id}/marks`); await shot('marks', true)
  await p.click('.ledger tbody a'); await shot('student', true)
  await go(`/class/${id}/tomorrow`); await shot('choose'); await p.click('.choose-list button'); await shot('tomorrow', true)
  await go(`/handout/ALIAS_COPIES/${id}`); await shot('handout', true)
  await go(`/class/${id}/check`); await shot('check', true); await p.click('text=Try it with the made-up class'); await p.waitForSelector('.check.done'); await shot('check-done', true)
  await go('/practice'); await p.waitForSelector('#answer'); await shot('practice')
  await p.click('text=Fill in this one'); await p.click('text=Check my answer'); await p.fill('#answer', 'nope'); await p.click('text=Check my answer'); await shot('practice-2', true)
  await p.click('text=/^Finish as/'); await p.waitForFunction(() => /#\/me\//.test(location.hash)); await shot('result', true)
  await go('/me'); await shot('past')
  await go('/studio'); await shot('studio', true); await go('/beliefs'); await shot('rules', true)
  await go('/replay'); await p.click('text=Go to where they split'); await shot('replay', true)
  await go('/method'); await shot('method', true); await go('/data'); await shot('data'); await go('/help'); await shot('help', true)
  await go('/fix/RANGE_INCLUSIVE'); await shot('fix'); await p.click('.fix-work .btn.main'); await p.fill('#fix-answer', 'x'); await p.click('text=/^Check$/'); await shot('fix-2', true)
  await go('/nowhere'); await shot('404'); await go('/join/garbage'); await shot('join-bad'); await go('/class/none'); await shot('class-missing')
  await p.context().close()
}
await b.close()
console.log(problems.length ? problems.join('\n') : 'all pages: no sideways scroll, overlap, small text or errors')
process.exitCode = problems.length ? 1 : 0
