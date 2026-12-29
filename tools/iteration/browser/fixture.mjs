import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

export const root = fileURLToPath(new URL('../../../', import.meta.url))
export const web = join(root, 'apps/web')
export const fixtureDir = join(root, 'tools/iteration/browser')
export const fromWeb = createRequire(join(web, 'package.json'))
export const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
export const kinds = ['projection', 'camera']
export const budgets = { projection: 2000, camera: 3000 }
export const clients = ['index.html', 'client.ts', 'projection.ts', 'camera.ts', 'zero.ts']
export const gpuModules = ['device.ts', 'materials.ts', 'compilers.ts', 'shader.ts', 'shader.worker.ts', 'varyings.ts', 'uniforms.ts', 'vertices.ts', 'warmup.ts']
export const modules = ['views.ts', 'library.ts', 'glb.ts', 'space.ts', 'basis.ts']
export const pins = JSON.parse(readFileSync(join(web, 'content/presentation.json')))
const templates = Object.fromEntries(
  ['projection', 'camera', 'zero'].map((name) => [
    name,
    readFileSync(join(fixtureDir, name + '.ts'), 'utf8'),
  ]),
)

export function sources() {
  const inputs = [
    'tools/iteration/browser.mjs',
    'tools/iteration/volume.py',
    ...[...clients, 'fixture.mjs', 'meter.mjs', 'worker.mjs'].map(
      (f) => 'tools/iteration/browser/' + f,
    ),
    ...modules.map((f) => 'apps/web/src/presentation/' + f),
    ...gpuModules.map((f) => 'apps/web/src/gpu/' + f),
    'apps/web/content/presentation.json',
    'apps/web/content/assets.schema.json',
    'apps/web/package.json',
    'apps/web/package-lock.json',
    'apps/web/public/relay.glb',
    'apps/web/scripts/assets.mjs',
    'apps/web/scripts/gpu-observer.mjs',
    'apps/web/scripts/content/catalog.mjs',
    'apps/web/scripts/content/import.mjs',
    'examples/assets/relay.json',
    'examples/workshop/shipyard.json',
  ]
  return hash(JSON.stringify(inputs.map((name) => [name, hash(readFileSync(join(root, name)))])))
}

function replace(source, needle, value) {
  if (source.split(needle).length !== 2) throw Error('Fixture drift at ' + needle)
  return source.replace(needle, value)
}

// A bad edit actually changes executable code. The next edit repairs the
// expression without changing its target. No deliberately wrong assertion.
export function edit(kind, index, role = 'pass') {
  const n = role === 'repair' ? index - 1 : index,
    fault = role === 'failure'
  let source = templates[kind],
    expected,
    actual
  if (kind === 'projection') {
    const offset = 7 + n * 11
    source = replace(source, 'const offset = 0', 'const offset = ' + offset)
    if (fault) source = replace(source, 'raw + offset + zero', 'raw - offset + zero')
    expected = 290500 + offset
    actual = 290500 + (fault ? -offset : offset)
  } else {
    expected = (1100 + n * 13) / 100
    actual = fault ? expected + 2 : expected
    source = replace(source, 'const radius = 15', 'const radius = ' + expected)
    if (fault) source = replace(source, 'camera.radius = radius', 'camera.radius = radius + 2')
  }
  return { kind, role, index, source, expected, actual, revision: hash(source) }
}

export function ordered(count, lane, reverse) {
  // Keep fault/repair blocks intact while alternating the path that goes first.
  const block = count === 8 ? 8 : 10
  const groups = Array.from({ length: count / block }, (_, i) => i)
  if (reverse) groups.reverse()
  groups.push(...groups.splice(0, lane % groups.length))
  const edits = []
  for (const group of groups)
    for (let i = 0; i < block; i++) {
      const role = i === 4 ? 'failure' : i === 5 ? 'repair' : 'pass'
      const pair = (lane + i + group + Number(reverse)) % 2 ? [...kinds].reverse() : kinds
      for (const kind of pair) edits.push(edit(kind, group * block + i, role))
    }
  assert.equal(new Set(edits.map((e) => e.revision)).size, 2 * count)
  return edits
}

export const calibration = (zero) => replace(templates.zero, 'const zero = 0', 'const zero = ' + zero)
export const fixed = (n) => (n / 1000).toFixed(3) + ' K'

export function summary(rows, budget) {
  const percentile = (field, q) => {
    const sorted = rows.map((r) => r[field]).sort((a, b) => a - b)
    return sorted[Math.ceil(q * sorted.length) - 1]
  }
  const count = (key) => rows.reduce((sum, r) => sum + r[key], 0)
  const peak = (key) => Math.max(...rows.map((r) => r[key]))
  return {
    trials: rows.length,
    passes: rows.filter((r) => r.role === 'pass').length,
    deliberate_failures: rows.filter((r) => r.role === 'failure').length,
    repairs: rows.filter((r) => r.role === 'repair').length,
    wrong_answers: rows.filter((r) => !r.correct).length,
    misses: rows.filter((r) => r.total_ms > budget).length,
    budget_ms: budget,
    first_verdict_ms: {
      p50: percentile('first_ms', 0.5),
      p95: percentile('first_ms', 0.95),
      max: peak('first_ms'),
    },
    total_ms: {
      p50: percentile('total_ms', 0.5),
      p95: percentile('total_ms', 0.95),
      max: peak('total_ms'),
    },
    stages_p95_ms: Object.fromEntries(
      ['save_ms', 'watch_ms', 'transform_ms', 'browser_ms', 'reply_ms'].map((k) => [
        k,
        percentile(k, 0.95),
      ]),
    ),
    max_unique_files_per_edit: peak('files'),
    read_bytes: count('read_bytes'),
    write_bytes: count('write_bytes'),
    http_requests: count('http_requests'),
    http_bytes: count('http_bytes'),
    gpu_readback_bytes: count('readback_bytes'),
    vite_module_transforms: count('transforms'),
    max_node_rss_bytes: peak('rss_bytes'),
  }
}
