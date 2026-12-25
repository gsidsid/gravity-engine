// Cross the Rust/GLB boundary using the real workshop CLI. All edits create
// temporary drafts. Never mutate an authored design or compiled catalog.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { compileCatalog, migrate, digest, project } from '../../apps/web/scripts/content/catalog.mjs'

const start = performance.now()
process.chdir(project)
const prebuilt = process.argv[2] === '--prebuilt'
if (!prebuilt)
  execFileSync(
    'cargo',
    [
      'build',
      '--release',
      '--locked',
      '-j',
      '1',
      '-p',
      'gravity-workshop',
      '--bin',
      'gravity-workshop',
    ],
    { stdio: 'inherit' },
  )
const tool = 'target/release/gravity-workshop'
const run = (...args) => JSON.parse(execFileSync(tool, args, { encoding: 'utf-8' }))
const temp = mkdtempSync(join(tmpdir(), 'gravity-binding-'))
const file = 'examples/assets/relay.json'
const authored = compileCatalog({ file })
try {
  const recipe = migrate({ file })
  const {
    imports: [primary, blue],
    bindings,
    revision,
  } = await authored
  const original = run('inspect', recipe.workshop)
  assert.equal(bindings.length, 1)
  assert(bindings[0].error_m <= 0.001)
  const patch = join(temp, 'revision.json')
  writeFileSync(
    patch,
    JSON.stringify([
      { op: 'replace', path: '/artwork/0/asset', value: blue.id },
      { op: 'replace', path: '/artwork/0/sha256', value: blue.model.sha256 },
    ]),
  )
  const edited = run('revise', recipe.workshop, patch)
  for (const model of recipe.assets) {
    copyFileSync(model.source, join(temp, model.id + '.glb'))
    model.source = model.id + '.glb'
  }
  const design = join(temp, 'draft.json')
  recipe.workshop = 'draft.json'
  writeFileSync(join(temp, 'recipe.json'), JSON.stringify(recipe))
  writeFileSync(design, JSON.stringify(edited))
  const swapped = await compileCatalog({
    root: temp,
    file: 'recipe.json',
    out: 'content',
  })
  assert.equal(swapped.bindings[0].asset, blue.id)
  assert(swapped.bindings[0].error_m <= 0.001)
  const packed = run('pack', design, join(temp, 'world'))
  const modified = run('inspect', packed.restricted)
  writeFileSync(design, JSON.stringify({ ...edited, artwork: [] }))
  const missing = run('inspect', design)
  assert.equal(original.physics, modified.physics)
  assert.equal(original.physics, missing.physics)
  assert.equal(new Set([original.display, modified.display, missing.display]).size, 3)
  assert.deepEqual(original.inspection, modified.inspection)
  assert.deepEqual(original.inspection, missing.inspection)
  const bound = original.inspection['101'].members['10'].sockets.find(
    (s) => s.id === bindings[0].connector,
  )
  assert.deepEqual(bound.at_m, primary.poses[0].at_m)
  assert.deepEqual(bound.outward, primary.poses[0].outward)
  assert.equal((await compileCatalog({ file })).revision, revision)
  console.log(
    JSON.stringify(
      {
        command: 'npm run assets:workshop --prefix apps/web' + (prebuilt ? ' -- --prebuilt' : ''),
        revision,
        prebuilt,
        workshop_binary_sha256: digest(readFileSync(tool)),
        physics: original.physics,
        unchanged: ['physical digest', 'mass properties', 'compiled member and socket transforms'],
        display: [original.display, modified.display, missing.display],
        model: [primary.model.sha256, blue.model.sha256, null],
        bindings: [bindings[0], swapped.bindings[0]],
        elapsed_ms: performance.now() - start,
      },
      null,
      2,
    ),
  )
} finally {
  rmSync(temp, { recursive: true, force: true })
}
