import { chromium } from 'playwright-core'
const OUT = process.argv[2] || '../docs'
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const b = await chromium.launch({ executablePath: exe, headless: true })
const U = 'http://localhost:5143/'
const errs = []
async function ctx(vp = { width: 1440, height: 900 }) {
  const c = await b.newContext({ viewport: vp, deviceScaleFactor: 2, permissions: ['clipboard-read', 'clipboard-write'] })
  const p = await c.newPage()
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()) })
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('dialog', (d) => d.accept())
  return p
}
const t = await ctx()
await t.goto(U); await t.waitForTimeout(700)
await t.screenshot({ path: OUT + '/1-home.png' })
// sample class
await t.goto(U + '#/teach'); await t.click('button:has-text("Open a sample class")'); await t.waitForFunction((re) => new RegExp(re).test(location.hash), /#\/class\//.source, { timeout: 60000 }); await t.waitForTimeout(800)
await t.screenshot({ path: OUT + '/2-class-dashboard.png' })
await t.evaluate(() => window.scrollTo(0, 820)); await t.waitForTimeout(300)
await t.screenshot({ path: OUT + '/3-heatmap.png' })
await t.locator('.heat-name a').first().click(); await t.waitForTimeout(800)
await t.screenshot({ path: OUT + '/4-student-report.png' })
await t.pdf?.call ? null : null
// new class + join flow
await t.goto(U + '#/teach'); await t.fill('#cname', 'Period 2 Test'); await t.click('text=Create class'); await t.waitForFunction((re) => new RegExp(re).test(location.hash), /#\/class\//.source, { timeout: 60000 })
const classUrl = t.url()
await t.click('text=Copy join link'); await t.waitForTimeout(300)
const link = await t.evaluate(() => navigator.clipboard.readText())
console.log('join link length', link.length)
const s = await ctx({ width: 390, height: 844 })
await s.goto(link); await s.waitForTimeout(600)
await s.screenshot({ path: OUT + '/m-join.png' })
await s.fill('#sname', 'Test Student'); await s.click('text=Start'); await s.waitForTimeout(500)
for (let i = 0; i < 3; i++) { await s.fill('#answer', '1'); await s.click('text=Check my answer'); await s.waitForTimeout(200) }
await s.screenshot({ path: OUT + '/m-question.png' })
await s.click('text=Stop and see my report'); await s.waitForFunction((re) => new RegExp(re).test(location.hash), /#\/me\//.source, { timeout: 60000 }); await s.waitForTimeout(500)
await s.click('text=Copy result code'); await s.waitForTimeout(300)
const code = await s.evaluate(() => navigator.clipboard.readText())
await s.screenshot({ path: OUT + '/m-send.png' })
await t.goto(classUrl); await t.fill('#codes', code); await t.click('text=Add codes'); await t.waitForTimeout(500)
console.log('toast:', await t.locator('.toast').innerText())
console.log('roster has student:', await t.locator('text=Test Student').count())
// studio
await t.goto(U + '#/studio'); await t.fill('#qtitle', 'Shopping cart'); await t.click('text=Save question'); await t.waitForFunction((re) => new RegExp(re).test(location.hash), /#\/studio\/q-/.source, { timeout: 60000 }); await t.waitForTimeout(500)
await t.screenshot({ path: OUT + '/6-studio.png' })
console.log('studio saved:', await t.locator('.lib-list a').count())
// practice + replay
await t.goto(U + '#/practice'); await t.waitForTimeout(500)
await t.click('button:has-text("Run Maya\'s whole session")')
await t.waitForFunction(() => location.hash.startsWith('#/me/'), null, { timeout: 60000 }); await t.waitForTimeout(600)
console.log('practice report:', await t.locator('h2.display-2').innerText())
await t.locator('button:has-text("Watch both machines run it")').nth(1).click(); await t.waitForTimeout(600)
await t.click('button:has-text("Jump to where they split")'); await t.waitForTimeout(400)
await t.screenshot({ path: OUT + '/5-replay.png' })
// data backup download
const [dl] = await Promise.all([t.waitForEvent('download'), (async () => { await t.goto(U + '#/data'); await t.click('button:has-text("Download a backup")') })()])
console.log('backup file:', dl.suggestedFilename())
// mobile home
const m = await ctx({ width: 390, height: 844 })
await m.goto(U); await m.waitForTimeout(500); await m.screenshot({ path: OUT + '/m-home.png' })
console.log('errors:', JSON.stringify(errs))
await b.close()
