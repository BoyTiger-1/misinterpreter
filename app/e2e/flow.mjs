// The whole job in a real browser, as a teacher and as a student.  node e2e/flow.mjs
// Needs a server on BASE (npm run preview -- --port 5143). Exits 1 if any step fails or the page logs an error.
import { BASE, open, page, problems } from './browser.mjs'
import { createServer } from 'node:http'
import { existsSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { extname, join } from 'node:path'
import { tmpdir } from 'node:os'

const tmp = mkdtempSync(join(tmpdir(), 'mis-'))
const b = await open()
let ok = 0, bad = 0
const step = async (name, f) => { try { await f(); ok++; console.log('ok   ' + name) } catch (e) { bad++; console.log('FAIL ' + name + '\n     ' + String(e).split('\n').slice(0, 3).join('\n     ')) } }
const is = (got, want, what = '') => { const y = want instanceof RegExp ? want.test(String(got)) : got === want; if (!y) throw new Error(`${what} got ${JSON.stringify(got)?.slice(0, 200)}, wanted ${want}`) }
const at = (p, re) => p.waitForFunction((s) => new RegExp(s).test(location.hash), re.source, { timeout: 20000 })
const go = async (p, path, base = BASE) => { await p.goto('about:blank'); await p.goto(base + '#' + path) }
const text = (p, s) => p.locator(s).first().innerText()
const saved = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('misinterpreter.v1')))
const save = async (p, act) => { const [d] = await Promise.all([p.waitForEvent('download'), act()]); return { name: d.suggestedFilename(), body: readFileSync(await d.path(), 'utf8') } }
const noPrint = (p) => p.addInitScript(() => { window.printed = 0; window.print = () => { window.printed++ } })

const t = await page(b, 1440, 900, { acceptDownloads: true }); await noPrint(t)

// ---------- the sample, from the pile to tomorrow ----------
await step('home opens on an unsorted pile and says the work is made up', async () => {
  await go(t, '/'); await t.waitForSelector('.desk.ready'); is(await text(t, '.home-say'), /287 answers from 24 made-up students/)
  is(await t.locator('.stack-label').count(), 0)
})
await step('pushing the pile sideways sorts it into stacks', async () => {
  const r = await t.locator('.pile-hit').boundingBox(); const x = r.x + r.width * 0.3, y = r.y + r.height * 0.3
  await t.mouse.move(x, y); await t.mouse.down(); await t.mouse.move(x + 60, y, { steps: 4 }); await t.mouse.move(x + 160, y, { steps: 6 }); await t.mouse.up()
  await t.waitForSelector('.stack-label'); is(await t.locator('.stack-label').count(), 6); is(await text(t, '.stack-label[aria-pressed=true]'), /4 students[\s\S]*Assigning a list makes a copy/)
})
await step('picking another stack changes the panel', async () => { await t.click('.stack-label:has-text("/ keeps whole numbers")'); is(await text(t, '.desk-panel'), /3\s*of 24 students[\s\S]*whole numbers/); await t.click('.desk-panel [aria-label="Bigger stack"]') })
await step('one press turns the biggest stack into a lesson', async () => { await t.click('.desk-panel >> text=Teach this tomorrow'); await at(t, /class\/.*\/tomorrow/); is(await text(t, '.tom h1'), /Assigning a list makes a copy/); is(await t.locator('.steps > *').count(), 4) })
const sampleId = (await t.evaluate(() => location.hash)).split('/')[2]
await step('lesson settings and notes are kept after a reload', async () => {
  await t.selectOption('#t-min', '20'); await t.fill('#t-time', '10:30'); await t.fill('#t-notes', 'Bring the whiteboards'); await t.reload()
  is(await t.inputValue('#t-min'), '20'); is(await t.inputValue('#t-time'), '10:30'); is(await t.inputValue('#t-notes'), 'Bring the whiteboards')
})
await step('the lesson prints and exports to a calendar', async () => {
  await t.click('button:has-text("Print")'); is(await t.evaluate(() => window.printed), 1)
  const f = await save(t, () => t.click('text=Add to calendar')); is(f.name, /\.ics$/); is(f.body, /BEGIN:VEVENT[\s\S]*DTSTART:\d{8}T103000[\s\S]*END:VCALENDAR/)
})
await step('show it line by line opens the split on the same program', async () => { await t.click('text=Show it line by line'); await at(t, /replay/); await t.click('text=Go to where they split'); is(await text(t, '.rp-say'), /first step where they disagree/); await t.goBack(); await at(t, /tomorrow/) })
await step('marking it as taught asks for a second check', async () => { await t.click('text=Mark as taught'); is(await text(t, '.tom'), /Check again/); await go(t, `/class/${sampleId}/check`); await t.click('text=Try it with the made-up class'); await t.waitForSelector('.check.done'); is(await text(t, '.check'), /15 of 20 cases\s+are gone[\s\S]*Simulated/) })
await step('mark book: find, all rules, spreadsheet', async () => {
  await go(t, `/class/${sampleId}/marks`); is(await t.locator('.ledger tbody th[scope=row] a').count(), 24)
  await t.fill('[placeholder="Find a student"]', 'ele'); is(await t.locator('.ledger tbody th[scope=row] a').count(), 1); await t.fill('[placeholder="Find a student"]', '')
  await t.click('text=All 20 rules'); is(await t.locator('.ledger thead th').count(), 22)
  const f = await save(t, () => t.click('text=Spreadsheet')); is(f.name, /\.csv$/); is(f.body.trim().split('\n').length >= 25, true, 'csv rows')
})
await step('a student page shows every answer against Python', async () => { await t.click('.ledger tbody a >> text=Elena'); await at(t, /\/s\//); is(await text(t, '.score'), /5\s*of 11 right/); is(await t.locator('.rep-work .slip').count(), 11) })

// ---------- a real class, by link ----------
let classId = '', link = '', code = ''
await step('make a class and copy its link', async () => {
  await go(t, '/teach'); await t.fill('#cname', 'Period 2'); await t.selectOption('#cmax', '8'); await t.click('text=Make the class'); await at(t, /collect/)
  classId = (await t.evaluate(() => location.hash)).split('/')[2]; await t.click('text=Copy the class link'); await t.waitForSelector('.toast'); link = await t.evaluate(() => navigator.clipboard.readText()); is(link, /#\/join\/[\w-]{40,}/)
})
const s = await page(b, 390, 844, { acceptDownloads: true, hasTouch: true })
await step('a student on a phone joins, answers and gets a code', async () => {
  await s.goto(link); await s.fill('#sname', 'Test Student'); await s.click('button:has-text("Start")')
  is(await s.locator('.engine, .demo').count(), 0, 'teacher tools shown to a student')
  for (let i = 0; i < 4; i++) { await s.fill('#answer', '1'); await s.click('text=Check my answer') }
  await s.click('text=Stop and see my results'); await at(s, /\/me\//); await s.click('text=Copy my code'); await s.waitForSelector('text=Copied.'); code = await s.evaluate(() => navigator.clipboard.readText()); is(code.length > 60, true, 'code length')
})
await step('the code goes in once, a repeat updates, a broken one is reported', async () => {
  await go(t, `/class/${classId}/collect`); await t.fill('#codes', code + '\nnot-a-code'); await t.click('text=Add codes'); is(await text(t, '.toast'), /1 result added, 1 could not be read/)
  await t.fill('#codes', code); await t.click('text=Add codes'); await t.waitForSelector('text=1 updated'); is((await saved(t)).classes.find((c) => c.id === classId).students.length, 1)
})
await step('a code from another class is refused', async () => { await go(t, `/class/${sampleId}/collect`); await t.fill('#codes', code); await t.click('text=Add codes'); is(await text(t, '.toast'), /1 from a different class, skipped/) })

// ---------- the same class, on paper ----------
await step('worksheet prints; typed and pasted answers join the class', async () => {
  await go(t, `/class/${classId}/collect`); await t.click('text=On paper'); is(await t.locator('.ws ol > li').count(), 8)
  await t.click('button:has-text("Print the worksheet")'); await t.waitForFunction(() => window.printed > 0)
  await t.fill('[aria-label="Row 1, question 1"]', '70 2'); is(await t.locator('.type-in .btn.main').isDisabled(), true, 'nameless row'); await t.fill('[aria-label="Name, row 1"]', 'Ada')
  await t.click('text=Paste from a spreadsheet instead'); await t.fill('[aria-label="Cells copied from a spreadsheet"]', 'Bo\t70 2\t"5\n7"\t1\nCy\t100 2\t\t2'); await t.click('text=Fill in the rows')
  is(await t.inputValue('[aria-label="Name, row 2"]'), 'Bo'); is(await t.inputValue('[aria-label="Row 2, question 2"]'), '5 / 7')
  await t.click('text=Add 3 students to the class'); await t.waitForSelector('text=3 students added')
  const st = (await saved(t)).classes.find((c) => c.id === classId).students; is(st.map((x) => x.name).join(), 'Test Student,Ada,Bo,Cy'); is(st[2].answers.length, 3); is(st[3].answers.length, 2)
})
await step('that class now has a desk of its own', async () => { await go(t, `/class/${classId}`); await t.waitForSelector('.desk.ready'); await go(t, `/class/${classId}/marks`); is(await t.locator('.ledger tbody th[scope=row] a').count(), 4) })
await step('a second check for a real class is a new class with its own link', async () => {
  await go(t, `/class/${classId}/check`)
  if (await t.locator('text=Make the second check').count()) { await t.click('text=Make the second check'); is((await saved(t)).classes.some((c) => c.followOf === classId), true); await at(t, /collect/); await go(t, `/class/${classId}/check`); await t.waitForSelector('text=Collect the second check') } else is(await text(t, 'main'), /Nothing to check yet/)
})

// ---------- teacher tools ----------
await step('write a question, see what it catches, add it to a class', async () => {
  await go(t, '/studio'); await t.fill('#acode', 'a = [1]\nb = a\nb.append(2)\nprint(len(a))'); await t.waitForSelector('text=It can catch'); await t.fill('#qtitle', 'Two lists?'); await t.click('text=Save question'); await at(t, /studio\/q-/)
  await go(t, `/class/${classId}/collect`); await t.click('text=On a screen'); await t.click('summary:has-text("Questions in this class")'); await t.click('label:has-text("Two lists?")'); is((await saved(t)).classes.find((c) => c.id === classId).custom.length, 1)
})
await step('a program Python cannot run cannot be saved', async () => { await go(t, '/studio'); await t.fill('#qtitle', 'Bad'); await t.fill('#acode', 'for x in\n  print('); is(await t.locator('button:has-text("Save question")').isDisabled(), true) })
await step('practice runs, is marked and is kept', async () => { await go(t, '/practice'); await t.click('text=/^Finish as Maya/'); await at(t, /\/me\//); is(await text(t, '.report'), /range includes its end[\s\S]*Assigning a list makes a copy|Assigning a list makes a copy[\s\S]*range includes its end/); await go(t, '/me'); is(await t.locator('main li a').count(), 1) })
await step('drill marks a wrong answer and explains it', async () => { await go(t, '/fix/RANGE_INCLUSIVE'); await t.click('.fix-work .btn.main'); await t.fill('#fix-answer', 'x'); await t.click('text=/^Check$/'); is(await text(t, '.fix'), /Python/) })
let backup = ''
await step('backup saves; delete empties; opening the backup brings it all back', async () => {
  await go(t, '/data'); const f = await save(t, () => t.click('text=Save a backup')); is(f.name, /^misinterpreter-backup-.*\.json$/); backup = join(tmp, 'b.json'); writeFileSync(backup, f.body)
  const before = (await saved(t)).classes.length; await t.click('text=Delete everything'); is((await saved(t)).classes.length, 0)
  await t.setInputFiles('input[type=file]', backup); await t.waitForSelector('text=/^Restored/'); is((await saved(t)).classes.length, before)
  writeFileSync(join(tmp, 'x.json'), '{"hello":1}'); await t.setInputFiles('input[type=file]', join(tmp, 'x.json')); await t.waitForSelector("text=isn't a Misinterpreter backup"); is((await saved(t)).classes.length, before)
})
await step('work saved by the earlier version still opens', async () => {
  const d = await saved(t); const old = { ...d, classes: d.classes.filter((c) => c.id === sampleId).map(({ plan, sheet, ...c }) => c) } // eslint-disable-line no-unused-vars
  const o = await page(b, 1440, 900); await o.goto(BASE); await o.evaluate((x) => localStorage.setItem('misinterpreter.v1', JSON.stringify(x)), old); await o.reload(); await o.waitForSelector('.desk.ready');
  await go(o, `/class/${sampleId}/tomorrow`); is(await o.locator('.choose-list button').count(), 9); await o.context().close()
})

// ---------- without a mouse, without motion, without 3D, from a folder ----------
await step('keyboard alone: skip link, sort, change stack, plan, menu, Escape', async () => {
  const k = await page(b, 1200, 750, { reducedMotion: 'reduce' }); await go(k, '/'); await k.waitForSelector('.desk.ready')
  const tab = async (sel, max = 25) => { for (let i = 0; i < max; i++) { await k.keyboard.press('Tab'); if (await k.evaluate((q) => document.activeElement?.matches(q), sel)) return } throw new Error('never reached ' + sel) }
  await k.keyboard.press('Tab'); is(await k.evaluate(() => document.activeElement.textContent), 'Skip to content')
  await tab('.pile-hit'); is(await k.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid', 'focus ring'); await k.keyboard.press('Enter'); await k.waitForSelector('.stack-label')
  await tab('.stack-label:nth-child(2)'); await k.keyboard.press('Enter'); is(await text(k, '.desk-panel'), /3\s*of 24/)
  await tab('.desk-panel .btn.main'); await k.keyboard.press('Enter'); await at(k, /tomorrow/)
  await k.focus('.menu-btn'); await k.keyboard.press('Enter'); await k.waitForSelector('dialog[open]'); await k.keyboard.press('Escape'); await k.waitForSelector('dialog[open]', { state: 'detached' }); is(await k.evaluate(() => document.activeElement.className), /menu-btn/, 'focus after menu'); await k.context().close()
})
await step('reduced motion: sorted at once, nothing animating', async () => {
  const k = await page(b, 1440, 900, { reducedMotion: 'reduce' }); await go(k, '/'); await k.waitForSelector('.desk.ready'); const t0 = Date.now(); await k.click('.stage-go .btn'); await k.waitForSelector('.stack-label'); is(Date.now() - t0 < 900, true, 'took ' + (Date.now() - t0)); is(await k.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), 0); await k.context().close()
})
await step('no WebGL: same words, same stacks, same buttons', async () => {
  const n = problems.length; const k = await page(b, 1440, 900); await k.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : g.call(this, type, ...a) } })
  await go(k, '/'); await k.waitForSelector('.desk.flat'); await k.click('.stage-go .btn'); is(await k.locator('.stack-label').count(), 6); is(await k.locator('.desk-panel >> text=Teach this tomorrow').count(), 1); if (process.env.SHOT) await k.screenshot({ path: process.env.SHOT + '/flat.png', fullPage: true }); await k.context().close(); problems.length = n // three.js logs that WebGL is missing
})
await step('works from a sub-folder on a plain file server', async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' }
  const srv = createServer((q, r) => { const f = join('dist', decodeURI(q.url.split('?')[0]).replace(/^\/a\/b/, '').replace(/\/$/, '/index.html')); if (!q.url.startsWith('/a/b/') || !existsSync(f)) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': types[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f)) }).listen(0)
  const base = `http://localhost:${srv.address().port}/a/b/`; const k = await page(b, 1440, 900); const missed = []; k.on('response', (r) => { if (r.status() >= 400 && !/favicon\.ico/.test(r.url())) missed.push(r.url()) })
  await go(k, '/', base); await k.waitForSelector('.desk.ready'); await go(k, '/practice', base); await k.waitForSelector('#answer'); is(missed.join(), ''); await k.context().close(); srv.close()
})
await step('nothing is sent anywhere: every request goes to this site', async () => {
  const k = await page(b, 1440, 900); const out = []; k.on('request', (r) => { if (!r.url().startsWith(BASE) && !/^(data|blob|about):/.test(r.url())) out.push(r.url()) })
  await go(k, '/'); await k.waitForSelector('.desk.ready'); await k.click('.stage-go .btn'); await k.waitForSelector('.desk-panel'); await k.click('.desk-panel >> text=Teach this tomorrow'); await at(k, /tomorrow/); await go(k, '/method'); await k.waitForTimeout(400); is(out.join(), ''); await k.context().close()
})
await step('no page or console errors along the way', async () => is(problems.join(' | '), ''))

await b.close()
console.log(`${ok} passed, ${bad} failed`)
process.exitCode = bad ? 1 : 0
