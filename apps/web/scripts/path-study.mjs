// Run from apps/web. --pairs 0 verifies images only. --split also tests
// guide gating and angular weight reuse individually against the former pass.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { withGPUPage } from '../tests/gpu-fixture.mjs'
import { machine } from './renderer-webgpu.mjs'
import { pathControls } from './path-controls.mjs'

const str = { type: 'string' }
const { values } = parseArgs({ options: {
  width: str, height: str, pairs: str, batch: str, split: { type: 'boolean' }, out: str,
} })
const width = Number(values.width ?? 641), height = Number(values.height ?? 361)
const pairs = Number(values.pairs ?? 6), batch = Number(values.batch ?? 1)
for (const n of [width, height, batch]) assert(Number.isSafeInteger(n) && n > 0)
assert(Number.isSafeInteger(pairs) && pairs >= 0 && pairs % 2 === 0, 'Use an even number of pairs')
const contrasts = [['before', 'current'], ['current', 'fused']]
if (values.split) contrasts.push(['before', 'guide'], ['before', 'powers'])
const settings = { width, height, batch, pairs, contrasts }

const report = await withGPUPage(async page => {
  const host = machine(page.context().browser())
  const result = await page.evaluate(async options => {
    const { study } = await import('/tests/path-study-browser.mjs')
    return study(window.fixture, options)
  }, settings)
  return { host, settings, ...result }
}, { plugins: [pathControls()], timeout: 600000 })

function median(values) {
  if (!values.length) return null
  const sorted = values.toSorted((a, b) => a - b)
  return (sorted[(values.length - 1) >> 1] + sorted[values.length >> 1]) / 2
}

report.units = {
  completionMs: 'Wall time from encoding through GPU queue completion divided by batch size',
  encodeMs: 'CPU encoding and submission time divided by batch size',
  gpuMs: 'Device timestamps spanning the first through last path pass divided by batch size, when available',
  ratio: 'Median candidate/control within pairs. Values below one mean less time.',
}
for (const item of report.cases) {
  item.summary = contrasts.map(([a, b]) => {
    const summary = { control: a, candidate: b }
    for (const metric of ['completionMs', 'gpuMs', 'encodeMs']) {
      const rows = item.samples.filter(r => r.a === a && r.b === b && r[a][metric] > 0 && r[b][metric] > 0)
      if (!rows.length) continue
      const ratios = rows.map(r => r[b][metric] / r[a][metric])
      summary[metric] = {
        n: ratios.length, wins: ratios.filter(x => x < 1).length,
        control: median(rows.map(r => r[a][metric])), candidate: median(rows.map(r => r[b][metric])), ratio: median(ratios),
      }
    }
    return summary
  })
}
if (values.out) writeFileSync(values.out, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ ...report, cases: report.cases.map(({ samples, ...rest }) => rest) }))
