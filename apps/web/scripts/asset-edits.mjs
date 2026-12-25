// A warm edit includes the saved recipe, dependency check, real GLB
// conversion, immutable publication, load and assertion on emitted material.
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir, cpus, release } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { compileCatalog, migrate, project } from './content/catalog.mjs'

const root = mkdtempSync(join(tmpdir(), 'gravity-material-'))
const file = 'assets.json'
const recipe = migrate({ file: 'examples/assets/relay.json' })
const io = new NodeIO()
const run = () => compileCatalog({ root, file, out: 'versions' })
const write = () => writeFileSync(join(root, file), JSON.stringify(recipe))
const samples = []
try {
  for (const item of recipe.assets) {
    copyFileSync(join(project, item.source), join(root, item.id + '.glb'))
    item.source = item.id + '.glb'
  }
  copyFileSync(join(project, recipe.workshop), join(root, 'yard.json'))
  recipe.workshop = 'yard.json'
  write()
  const warm = await run()
  assert.deepEqual(
    warm.imports.map((row) => row.action),
    ['imported', 'imported'],
  )
  const revisions = new Set()
  for (let i = 0; i < 50; i++) {
    const invalid = i % 10 === 4
    const value = (i + 1) / 101
    const start = performance.now()
    const color = recipe.assets[1].colors[0]
    color.rgba[1] = value
    color.material = invalid ? 'missing-' + i : 'foil'
    write()
    if (invalid) {
      await assert.rejects(run(), new RegExp('Missing material ' + color.material))
      samples.push({ value, expected: 'missing material', elapsed_ms: performance.now() - start })
      continue
    }
    const result = await run()
    const [unchanged, edited] = result.imports
    assert.equal(unchanged.action, 'reused')
    assert.equal(unchanged.descriptor, warm.imports[0].descriptor)
    assert.equal(edited.action, 'imported')
    assert(!revisions.has(result.revision))
    revisions.add(result.revision)
    const bytes = readFileSync(join(root, 'versions/public', edited.model.location))
    const doc = await io.readBinary(bytes)
    const material = doc
      .getRoot()
      .listMaterials()
      .find((m) => m.getName() === 'foil')
    assert.equal(material.getBaseColorFactor()[1], value)
    samples.push({
      value,
      expected: 'updated material',
      revision: result.revision,
      elapsed_ms: performance.now() - start,
    })
  }
  const times = samples.map((v) => v.elapsed_ms).sort((a, b) => a - b)
  const p = (q) => times[Math.ceil(times.length * q) - 1]
  console.log(
    JSON.stringify(
      {
        command: 'npm run assets:bench --prefix apps/web',
        compiler: warm.compiler,
        version: warm.revision,
        node: process.version,
        platform: process.platform,
        os: release(),
        cpu: cpus()[0].model,
        scope: 'warm local two-model catalog, one process, editor save to GLB readback',
        initial_ms: warm.elapsed_ms,
        distinct_edits: samples.length,
        expected_failures: 5,
        verified_outputs: revisions.size,
        wrong_answers: 0,
        elapsed_ms: { p50: p(0.5), p95: p(0.95), max: p(1) },
        samples,
      },
      null,
      2,
    ),
  )
} finally {
  rmSync(root, { recursive: true, force: true })
}
