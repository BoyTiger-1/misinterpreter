// The pictures in docs/.  node e2e/gallery.mjs ../docs   (needs a server on BASE)
import { BASE, open, page } from './browser.mjs'
import { mkdirSync, readFileSync } from 'node:fs'
const OUT = process.argv[2] || '../docs'; mkdirSync(OUT, { recursive: true })
const b = await open()
const run = async (w, h, scale, shot) => {
  const p = await page(b, w, h, { deviceScaleFactor: scale })
  const go = async (x) => { await p.goto('about:blank'); await p.goto(BASE + '#' + x); await p.waitForTimeout(800) }
  const snap = async (n, ms = 700) => { if (!shot.includes(n)) return; await p.waitForTimeout(ms); await p.screenshot({ path: `${OUT}/${n}${w < 500 ? '-390' : ''}.png` }) }
  await go('/'); await p.waitForSelector('.desk.ready'); await snap('01-pile', 1200)
  await p.click('.stage-go .btn'); await p.waitForSelector('.desk-panel'); await snap('02-stacks', 1500)
  await p.click('.desk-panel >> text=Teach this tomorrow'); await p.waitForTimeout(600)
  const id = (await p.evaluate(() => location.hash)).split('/')[2]; await snap('03-tomorrow')
  await go(`/class/${id}/marks`); await snap('05-mark-book'); await p.click('.ledger tbody a'); await snap('06-student')
  await go(`/class/${id}/check`); await p.click('text=Try it with the made-up class'); await p.waitForSelector('.check.done'); await snap('07-check-again')
  await go(`/class/${id}/collect`); await p.click('text=On paper'); await snap('08-paper')
  await go('/replay'); await p.click('text=Go to where they split'); await snap('09-side-by-side')
  await go('/method'); await snap('10-does-it-work')
  await go('/practice'); await p.click('text=Fill in this one'); await p.evaluate(() => scrollTo(0, 0)); await snap('04-question')
  await p.context().close()
}
await run(1440, 900, 1.5, ['01-pile', '02-stacks', '03-tomorrow', '05-mark-book', '06-student', '07-check-again', '08-paper', '09-side-by-side', '10-does-it-work'])
await run(390, 844, 2, ['01-pile', '02-stacks', '03-tomorrow', '04-question'])
// three phones side by side
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 })
const img = (n) => `<img src="data:image/png;base64,${readFileSync(`${OUT}/${n}-390.png`).toString('base64')}">`
await p.setContent(`<style>body{margin:0;height:900px;background:#2b1540;display:flex;gap:44px;justify-content:center;align-items:center}img{height:790px;border-radius:26px}</style>${img('01-pile')}${img('02-stacks')}${img('04-question')}`)
await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/11-phone.png` })
await b.close()
