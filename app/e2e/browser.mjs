// Opens headless Chromium. CHROME can point at another build.
import { chromium } from 'playwright-core'
export const BASE = process.env.BASE || 'http://localhost:5143/'
const exe = process.env.CHROME || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-mac-arm64/chrome-headless-shell'
export const open = () => chromium.launch({ executablePath: exe, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
export const problems = []
export async function page(b, w, h, extra = {}) {
  const c = await b.newContext({ viewport: { width: w, height: h }, permissions: ['clipboard-read', 'clipboard-write'], ...extra })
  const p = await c.newPage()
  p.on('pageerror', (e) => problems.push(`${w}: ${e}`))
  p.on('console', (m) => { if (m.type() === 'error') problems.push(`${w} console: ${m.text()}`) })
  p.on('dialog', (d) => d.accept())
  return p
}
