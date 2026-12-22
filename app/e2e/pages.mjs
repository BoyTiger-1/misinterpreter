// Gate: every page at 1440x900, 1920x1080 and 390x844. Reports horizontal overflow and page errors.
import { chromium } from 'playwright-core'
const OUT = process.argv[2] || '/tmp/pages'
const only = process.argv[3]
const exe = process.env.HOME + '/Library/Caches/ms-playwright/chromium-1248/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const b = await chromium.launch({ executablePath: exe, headless: true })
const U = 'http://localhost:5103/'
const problems = []
for (const [w, h, tag] of [[1440, 900, 'd'], [1920, 1080, 'xl'], [390, 844, 'm']]) {
  if (only && !only.split(',').includes(tag)) continue
  const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'] })
  const p = await c.newPage()
  p.on('pageerror', (e) => problems.push(`${tag} pageerror ${e}`)); p.on('console', (m) => { if (m.type() === 'error') problems.push(`${tag} console ${m.text()}`) })
  p.on('dialog', (d) => d.accept())
  const shot = async (name) => {
    await p.waitForTimeout(1000)
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (ov > 0) problems.push(`${tag} ${name}: overflows by ${ov}px`)
    await p.screenshot({ path: `${OUT}/${tag}-${name}.png` })
  }
  await p.goto(U + '#/teach'); await shot('classes-empty')
  await p.goto(U + '#/me'); await shot('me-empty')
  await p.click('button:has-text("Open a sample class")').catch(async () => { await p.goto(U + '#/teach'); await p.click('button:has-text("Open a sample class")') })
  await p.waitForFunction(() => /#\/class\//.test(location.hash), null, { timeout: 60000 }); await shot('dashboard')
  const classUrl = p.url(); const cid = classUrl.split('/class/')[1]
  await p.evaluate(() => document.querySelector('.heat-split')?.scrollIntoView()); await shot('heatmap')
  await p.locator('.heat-name a').first().click(); await shot('student')
  await p.goto(classUrl); await p.click('button:has-text("Simulate a follow-up")'); await p.waitForFunction((u) => location.href !== u, classUrl); await shot('followup')
  await p.goto(U + `#/handout/ALIAS_COPIES/${cid}`); await shot('handout')
  await p.goto(U + '#/teach'); await shot('classes')
  await p.goto(U); await shot('home0'); await p.fill('#hx-in', '[1, 2]'); await p.keyboard.press('Enter'); await p.waitForTimeout(4500); await shot('home1')
  await p.goto(U + '#/practice'); await p.click('button:has-text("Answer this one as")'); await p.click('text=Check my answer'); await p.click('button:has-text("Answer this one as")'); await p.click('text=Check my answer'); await shot('practice')
  await p.click('button:has-text("whole session")'); await p.waitForFunction(() => /#\/me\//.test(location.hash), null, { timeout: 60000 }); await shot('report')
  await p.goto(U + '#/me'); await shot('me')
  await p.goto(U + '#/studio'); await shot('studio')
  await p.goto(U + '#/replay'); await p.click('button:has-text("Jump to where they split")'); await shot('replay')
  await p.goto(U + '#/method'); await shot('method')
  await p.goto(U + '#/beliefs'); await shot('beliefs')
  await p.goto(U + '#/fix/RANGE_INCLUSIVE'); await shot('fix0')
  await p.click('text=Start predicting'); await p.fill('#fix-answer', 'no idea'); await p.click('button:has-text("Check")'); await shot('fix1')
  await p.goto(U + '#/data'); await shot('data')
  await p.goto(U + '#/nowhere'); await shot('404')
  await p.goto(U + '#/join/garbage'); await shot('join-bad')
  await c.close()
}
console.log(problems.length ? problems.join('\n') : 'no overflow, no page errors')
await b.close()
