// Design review shots: hero before/after a guess at three sizes, plus each tool view.
import { chromium } from 'playwright-core'
const OUT = process.argv[2] || '/tmp/look'
const only = process.argv[3]
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const b = await chromium.launch({ executablePath: exe, headless: true })
const U = 'http://localhost:5103/'
const errs = []
for (const [w, h, tag] of [[1440, 900, 'd'], [1920, 1080, 'xl'], [390, 844, 'm']]) {
  if (only && only !== tag) continue
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
  const p = await c.newPage()
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
  await p.goto(U); await p.waitForTimeout(600)
  await p.screenshot({ path: `${OUT}/${tag}-hero0.png` })
  await p.fill('#hx-in', '[1, 2]'); await p.keyboard.press('Enter'); await p.waitForTimeout(5000)
  await p.screenshot({ path: `${OUT}/${tag}-hero1.png` })
  if (tag === 'd') {
    await p.screenshot({ path: `${OUT}/d-home-full.png`, fullPage: true })
    for (const r of ['practice', 'teach', 'studio', 'replay', 'method', 'beliefs']) { await p.goto(U + '#/' + r); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/d-${r}.png` }) }
  }
  await c.close()
}
console.log('errors:', errs)
await b.close()
