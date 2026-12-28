// Same renderer-fixture build as native-entry. A fresh Chrome per arm.
// DEBUG=pw:browser node scripts/flight-study/gpu-fault.mjs BUILD city OUT --arm trace --channel chrome
// Run trace/split/split/trace on one VM. Save stderr by launch, even on failures.
// --launch follows the upstream chase opening without any save or restore.
// Add --classic to select the upstream classic schedule on this opening only.
// stock leaves gameplay commands alone. drain adds blocking readbacks and is
// only for following up a loss. No arm is a frame-rate test.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { runEntry } from './native-entry.mjs'
import { gpuCheckpoint } from './cold-page.mjs'
import { witness } from './gpu-fault-page.mjs'

export function faultSummary(log) {
  const { groups, programs, frames, retirements, lost, proof } = log
  const { through, retired } = lost ?? { through: proof?.through ?? log.operations, retired: log.retired }
  const expand = g => ({ ...g, shader: programs[(g.first?.program ?? g.program) - 1] })
  const pending = groups.filter(g => g.start <= through && (g.end ?? through) > retired)
  const checks = retirements.map(r => ({ ...r, observedDelay: r.observed - r.issued }))
  return { arm: log.arm, renderer: log.renderer, lost, proof, through, retired, operations: through - retired,
    frames: frames.length, firstReady: frames.find(f => f.ready), firstRestore: frames.find(f => f.restored),
    lastFrame: frames.at(-1), groups: groups.length, outstanding: pending.length,
    firstPending: pending.length ? expand(pending[0]) : null,
    pendingFirstUses: pending.filter(g => g.first).map(expand),
    split: checks.filter(r => r.source === 'split').length,
    drained: checks.filter(r => r.source === 'drain').length,
    slowestObserved: checks.sort((a,b) => b.observedDelay - a.observedDelay).slice(0,8),
    scope: 'Unretired work is an upper bound within the monitored GL command classes. A cross-turn fence poll includes browser and CPU delays. Bytes are selected input sizes, not live GPU allocations. The arm is diagnostic only.' }
}

async function main() {
  const arg = { type: 'string' }, flag = { type: 'boolean' }
  const { values: v, positionals: [build, site, out] } = parseArgs({ allowPositionals: true,
    options: { arm: arg, channel: arg, timeout: arg, width: arg, headed: flag, software: flag, launch: flag, classic: flag } })
  const arm = v.arm ?? 'trace', width = Number(v.width ?? 1280), timeout = Number(v.timeout ?? 390) * 1000
  if (!out || (v.classic && !v.launch) || !['city', 'forest'].includes(site) || !['trace', 'split', 'drain', 'stock'].includes(arm) ||
    !Number.isInteger(width) || width < 320 || width > 4096 || !Number.isSafeInteger(timeout) || timeout < 1000)
    throw Error('Use BUILD city|forest NEW_DIRECTORY [--launch [--classic]] [--arm trace|split|drain|stock] [--headed --channel chrome --timeout 390]')
  const { preview } = await import('vite'), { chromium } = await import('playwright')
  mkdirSync(out)
  const save = (name, data) => writeFileSync(join(out, name + '.json'), JSON.stringify(data))
  const events = row => appendFileSync(join(out, 'events.jsonl'), JSON.stringify({ wall: Date.now(), ...row }) + '\n')
  const args = ['--enable-gpu', '--mute-audio']
  if (v.software) args.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader')
  else if (process.platform === 'darwin') args.push('--use-angle=metal')
  const server = await preview({ configFile: false, logLevel: 'error', build: { outDir: resolve(build) },
    preview: { host: '127.0.0.1', port: 0 } })
  const url = 'http://127.0.0.1:' + server.httpServer.address().port
  let browser, page, log, entry
  const errors = [], fail = e => errors.push(String(e).slice(0, 500))
  const host = { site, build, arm, args, options: v, viewport: { width, height: Math.round(width * 9 / 16) } }
  try {
    browser = await chromium.launch({ channel: v.channel ?? 'chromium', args, headless: !v.headed })
    host.browser = browser.version()
    save('host', host)
    page = await browser.newPage({ viewport: host.viewport, deviceScaleFactor: 1 })
    page.on('crash', () => { events({ event: 'crash' }); fail('Renderer crash') })
    page.on('console', m => {
      if (/GL_INVALID|CONTEXT_LOST|WebGL:|context lost|out.of.memory|command buffer/i.test(m.text()))
        events({ event: 'console', message: m.text().slice(0, 500) })
      if (v.launch && errors.length < 20 && (m.type() === 'error' ||
        /CONTEXT_LOST_WEBGL|INVALID_|feedback loop|incomplete framebuffer/i.test(m.text()))) fail(m.text())
    })
    await page.bringToFront()
    await page.exposeFunction('__faultMark', events)
    await page.addInitScript({ content: '(' + witness + ')(' + JSON.stringify(arm) + ',' + gpuCheckpoint + ')' })
    if (v.launch) {
      page.on('pageerror', fail)
      await page.addInitScript(() => {
        window.__beforeFlightFrame = (_, { ctrl }) => { ctrl.camera = 'chase' }
      })
      host.query = (site === 'city' ? 'spaceport' : 'forest') + (v.classic ? '&flightProbes=classic' : '')
      await page.goto(url + '/sandbox.html?flight=' + host.query, { waitUntil: 'domcontentloaded', timeout })
      await page.waitForFunction(() => {
        const { errors, frames } = window.__fault
        return errors.length || frames.length >= 6 && frames.slice(-6).every(f =>
          f.ready && f.covered && f.whole && f.lighting && f.shadows === 'ready')
      }, null, { timeout, polling: 100 })
    } else {
      entry = await runEntry(page, url, site, 45, timeout, true, { crosswind: site === 'city' })
      save('entry', entry)
      errors.push(...entry.errors)
    }
    await page.evaluate(() => window.__endFault())
  } catch (e) { fail(e) } finally {
    if (page && !page.isClosed()) log = await page.evaluate(() => window.__fault).catch(fail)
    await browser?.close()
    await server.close()
  }
  let summary
  if (log) {
    save('witness', log)
    errors.push(...log.errors)
    summary = faultSummary(log)
    if (!log.proof || !summary.firstReady) fail('Missing complete launch and retirement')
    if (!v.launch && (!entry?.armed || !summary.firstRestore)) fail('Missing complete native restore')
    if (!v.software && (!log.renderer || /swiftshader|software|llvmpipe/i.test(log.renderer))) fail('Expected hardware')
    if (arm !== 'stock' && !log.groups.some(g => g.first && g.first.count > 0)) fail('Missing material observations')
    if ((arm === 'split' && !summary.split) || (arm === 'drain' && !summary.drained)) fail('No verified intervention')
  } else fail('Missing witness')
  save('summary', { host, errors, summary })
  console.log(JSON.stringify({ site, arm, errors, ...summary, pendingFirstUses: summary?.pendingFirstUses.slice(0, 4) }))
  if (errors.length) process.exitCode = 1
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
