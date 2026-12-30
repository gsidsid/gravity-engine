import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { withGPU } from './gpu-fixture.mjs'
import { Ledger, sheets, slotOf, wanted } from '../src/sandbox/light/ledger.ts'
import { bankReach } from '../src/sandbox/light/rings.ts'
import { deposits } from '../src/sandbox/light/matter.ts'
import { SurveyBudget } from '../src/sandbox/light/survey.ts'

const loader = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/light/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.startsWith('./') && !name.endsWith('.ts')) name += '.ts'
    }
    return next(name, context)
  },
})
const { SnowSheets } = await import('../src/sandbox/light/snow.ts')
const { snowResidency } = await import('../src/sandbox/light/bed.wgsl.ts')
loader.deregister()

function visible([left, top, lo, hi], x, z) {
  const i = x - left,
    j = z - top
  if (i < 0 || i >= 6 || j < 0 || j >= 6) return false
  const bit = i + 6 * j
  return !!((bit < 18 ? lo : hi) & (1 << (bit % 18)))
}
const full = [2 ** 18 - 1, 2 ** 18 - 1]

for (const [name, sheet] of Object.entries(sheets)) {
  const span = sheet.texel * sheet.piece
  test(name + ' snow rejects aliases and never publishes heights alone after a camera cut', () => {
    const l = new Ledger(sheet)
    assert.equal(sheet.size / sheet.piece, 8)
    l.next(1, 1, 0, 64, 36)
    assert.deepEqual(l.tiles, [-3, -3, ...full])
    for (const [x, z] of [
      [32, 0],
      [0, -32],
      [-64, 32],
    ]) {
      // These shared both a texture address and the old modulo-32 tag.
      assert.deepEqual(slotOf(sheet, { x, z }), slotOf(sheet, { x: 0, z: 0 }))
      assert(!visible(l.tiles, x, z))
    }
    const jump = 32 * span
    l.next(jump, -jump, 0, 0, 0)
    assert.deepEqual(l.tiles.slice(2), [0, 0])
    l.next(jump, -jump, 0, 64, 0)
    assert.deepEqual(l.tiles.slice(2), [0, 0])
    const published = new Set()
    for (let i = 1; i <= 36; i++) {
      const {
        settle: [p],
      } = l.next(jump, -jump, 0, 0, 1)
      published.add([p.x, p.z].join())
      assert.equal(l.active, published.size)
      for (const q of wanted(sheet, jump, -jump))
        assert.equal(visible(l.tiles, q.x, q.z), published.has([q.x, q.z].join()))
    }
    assert.deepEqual(l.tiles.slice(2), full)
    // During a change of depth the existing deposit can stay on the same ground.
    l.next(jump, -jump, 1, 0, 2)
    assert.deepEqual(l.tiles.slice(2), full)
    l.clear()
    assert.deepEqual(l.tiles, [0, 0, 0, 0])
    l.next(jump, -jump, 1, 6, 6)
    assert.deepEqual(l.tiles.slice(2), [0, 0])
  })

  test(
    name + ' snow keeps its exact height neighborhood during reversals and negative half steps',
    () => {
      const l = new Ledger(sheet)
      l.next(-span / 2, -span * 1.5, 1, 64, 36)
      assert.deepEqual(l.tiles, [-3, -4, ...full])
      for (const factor of [-0.51, -1.5, 2.5, 0, 5, 0, -3.5, 32, -1.5]) {
        const x = factor * span,
          z = -x - span / 2
        for (let i = 0; i < 7; i++) {
          l.next(x, z, 1, 7, 3)
          const heights = new Set(Array.from(l.heights.values(), (p) => p.x + ',' + p.z))
          for (const p of wanted(sheet, x, z)) {
            let expected = p.inner && l.settled(p, 1)
            for (let j = -1; j <= 1; j++)
              for (let k = -1; k <= 1; k++) expected &&= heights.has(p.x + k + ',' + (p.z + j))
            assert.equal(visible(l.tiles, p.x, p.z), expected)
          }
        }
      }
    },
  )
}

test('weather and drift uniforms agree, hide inactive sheets and reset after replacement or context loss', () => {
  let restore
  const noop = () => {}
  const allocated = []
  const budget = new SurveyBudget()
  const snow = new SnowSheets({
    onContextRestoredObservable: {
      add(fn) {
        restore = fn
        return fn
      },
      remove(fn) {
        assert.equal(fn, restore)
        restore = undefined
      },
    },
    createRenderTargetTexture: (_, { label }) => {
      allocated.push(label)
      return { texture: {}, dispose: noop }
    },
    updateTextureWrappingMode: noop,
    unBindFramebuffer: noop,
    enableScissor: noop,
    disableScissor: noop,
  }, { write: noop, publish: noop }, budget)
  const uniforms = {}
  const effect = {
    _bindTexture: noop,
    setFloat(name, value) { uniforms[name] = value },
    setFloat2(name, ...values) { uniforms[name] = values },
    setFloatArray4: noop,
    setFloat4(name, ...values) {
      uniforms[name] = values
    },
  }
  // Freezing airflow needs a fine material, never a ground survey.
  assert.deepEqual(allocated, [])
  for (let i = 0; i < 3; i++) snow.textures(() => effect, noop)
  assert.deepEqual(allocated, ['snow grain', 'frost feathers'])
  snow.advance(() => effect, noop, { root: -1, texture: {} }, { x: 0, y: 0, z: 0 }, 0.2, -1, deposits.snow)
  snow.bind(effect)
  assert.deepEqual(uniforms.snowShare, [0, 0])
  assert.deepEqual(allocated, ['snow grain', 'frost feathers'])
  const web = { root: 40, texture: { uniqueId: 0 } }
  function step(y, x = 1, z = 1) {
    budget.begin(true)
    snow.advance(() => effect, noop, web, { x, y, z }, 0.2, 1, deposits.snow)
    snow.lend(effect)
    const { nearTiles, wideTiles } = uniforms
    delete uniforms.nearTiles
    delete uniforms.wideTiles
    snow.bind(effect)
    assert.deepEqual(uniforms.nearTiles, nearTiles)
    assert.deepEqual(uniforms.wideTiles, wideTiles)
  }
  function fill(y, x, z) {
    for (let i = 0; i < 360; i++) {
      step(y, x, z)
      assert(budget.used <= budget.limit)
      if (!budget.queued) return
    }
    assert.fail('the bounded surveys did not finish')
  }
  fill(10)
  assert.deepEqual(allocated.slice(2).sort(), ['skyline', 'skyline', 'snow bed', 'snow bed', 'snow piece', 'snow piece'])
  assert.ok(uniforms.detailGrain > 0)
  assert.deepEqual(uniforms.snowShare, [1, 1])
  assert.deepEqual(uniforms.nearTiles, [-3, -3, ...full])
  // A 261 m cruise still resolves both sheets at the flight lens.
  step(261)
  assert.deepEqual(uniforms.snowShare, [1, 1])
  step(bankReach('near') * 1.2 + 1)
  assert.deepEqual(uniforms.snowShare, [0, 1])
  assert.deepEqual(uniforms.nearTiles, [0, 0, 0, 0])
  assert.deepEqual(uniforms.wideTiles, [-3, -3, ...full])
  step(10)
  assert.ok(uniforms.snowShare[0] > 0 && uniforms.snowShare[0] < 1)
  assert.deepEqual(uniforms.nearTiles, [-3, -3, ...full])
  assert(snow.matches(web.root, web.texture))
  assert(!snow.matches(web.root + 1, web.texture))
  web.texture = { uniqueId: 1 }
  assert(!snow.matches(web.root, web.texture))
  step(10)
  assert.deepEqual(uniforms.nearTiles.slice(2), [0, 0])
  assert.deepEqual(uniforms.wideTiles.slice(2), [0, 0])
  fill(10)
  web.revision = 3
  fill(10)
  // Moving actors can relocate a site while leaving its deposits intact.
  web.root += 32
  web.texture = { uniqueId: 2 }
  assert(snow.matches(web.root, web.texture, 3))
  step(10)
  assert.deepEqual(uniforms.nearTiles, [-3, -3, ...full])
  // A replacement of identical size at the same address must invalidate.
  web.revision++
  assert(!snow.matches(web.root, web.texture, 4))
  step(10)
  assert.deepEqual(uniforms.nearTiles.slice(2), [0, 0])
  assert.deepEqual(uniforms.wideTiles.slice(2), [0, 0])
  fill(10)
  step(bankReach('wide') * 1.2 + 1)
  assert.deepEqual(uniforms.snowShare, [0, 0])
  for (const z of [-196, 196]) {
    let previous = 0
    for (let i = 0; i < 360; i++) {
      step(813, -744, z)
      const next = uniforms.snowShare[0]
      assert.ok(next >= previous && next - previous <= 1 / 8)
      previous = next
      if (!budget.queued) break
    }
    assert.deepEqual(uniforms.snowShare, [1, 1])
    assert.deepEqual(uniforms.nearTiles.slice(2), full)
    assert.deepEqual(uniforms.wideTiles.slice(2), full)
  }
  restore()
  assert(!snow.matches(web.root, web.texture, 4))
  assert(!snow.matches(web.root, web.texture))
  snow.lend(effect)
  assert.deepEqual(uniforms.snowShare, [0, 0])
  assert.deepEqual(uniforms.nearTiles, [0, 0, 0, 0])
  assert.deepEqual(uniforms.wideTiles, [0, 0, 0, 0])
  snow.dispose()
  assert.equal(restore, undefined)
})

test('a fitted coat publishes once, keeps the complete bed through replacement and cancels stale work', () => {
  const noop = () => {}
  const budget = new SurveyBudget()
  const active = new Set(), emptyTexture = {}, bound = {}
  const snow = new SnowSheets({
    emptyTexture, unBindFramebuffer: noop, updateTextureWrappingMode: noop,
    enableScissor: noop, disableScissor: noop,
    onContextRestoredObservable: { add: noop, remove: noop },
    createRenderTargetTexture(_, { label }) {
      const texture = { label }
      active.add(texture)
      return { texture, dispose() { assert(active.delete(texture)) } }
    },
  }, { write: noop, publish: assert.fail }, budget)
  const effect = {
    _bindTexture(name, t) { bound[name] = t },
    setFloat4(name, ...v) { bound[name] = v },
    setFloat: noop, setFloat2: noop, setFloatArray4: noop,
  }
  const web = { texture: { uniqueId: 2 }, root: -1, revision: 1 }
  const coat = { low: [-20, -20], span: 40, roots: [18, 29] }
  function step(depth = .2, visible = true) {
    budget.begin(false, 256 * 1024)
    const waiting = snow.advance(() => effect, noop, web, { x: 1, y: 1, z: 1 },
      depth, -1, deposits.snow, visible ? coat : undefined)
    assert(budget.used <= budget.limit)
    snow.bind(effect)
    return waiting
  }
  for (let i = 0; i < 11; i++) {
    assert(step())
    assert.equal(bound.shipSheet[3], 0)
    assert.equal(bound.shipBed, emptyTexture)
    assert.equal(bound.shipHeights, emptyTexture)
  }
  assert(!step())
  assert.equal(bound.shipSheet[3], 1)
  const first = bound.shipBed
  assert.equal(first.label, 'coat bed')
  for (let i = 0; i < 3; i++) {
    assert(!step(.4))
    assert.equal(bound.shipBed, first)
  }
  step(.4)
  assert.notEqual(bound.shipBed, first)
  assert(!active.has(first))
  web.revision++
  assert(step(.4))
  assert.equal(bound.shipSheet[3], 0)
  assert(!step(.4, false))
  assert.deepEqual(Array.from(active, t => t.label), ['snow grain', 'frost feathers'])
  snow.dispose()
  assert.equal(active.size, 0)
})

// Optional graphics check, also runnable without a game build:
// node apps/web/tests/snow-residency.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the WebGPU shader rejects every incomplete filter footprint', async () => {
    const cases = []
    for (const sheet of Object.values(sheets)) {
      const l = new Ledger(sheet),
        m = sheet.texel * sheet.piece
      for (const count of [0, 1, 10, 23, 2]) {
        l.next(-m / 2, -m, 0, 64, count)
        for (const offset of [0, -32, 32])
          for (const radius of [0, sheet.texel / 2, m / 4])
            cases.push({ tiles: [...l.tiles], m, offset, radius })
      }
    }
    const pixels = await withGPU(async ({ source, cases }) => {
      const { engine, fragment } = window.fixture
      const fx = await fragment({
        width: 17, height: 17 * cases.length, uniforms: ['nearTiles', 'probe'],
        shaderLanguage: window.fixture.ShaderLanguage.WGSL,
        source: source + `
          varying vUV: vec2f;
          uniform nearTiles: vec4f;
          uniform probe: vec3f;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let probe = uniforms.probe;
            let p = (floor(input.position.xy%17.)*.5+vec2f(-4.+probe.y,-5.))*probe.x;
            fragmentOutputs.color = vec4f(select(0.,1.,holdsSnow(uniforms.nearTiles,p,probe.x,probe.z)),0.,0.,1.);
          }`,
      })
      try {
        cases.forEach(({ tiles, m, offset, radius }, i) => {
          engine.enableScissor(0, 17 * i, 17, 17)
          fx.draw(e => {
            e.setFloat4('nearTiles', ...tiles)
            e.setFloat3('probe', m, offset, radius)
          })
        })
        const red = (await fx.read()).filter((_, k) => k % 4 === 0)
        return cases.map((_, i) => [...red.subarray(289 * i, 289 * (i + 1))])
      } finally {
        engine.disableScissor()
        fx.dispose()
      }
    }, { source: snowResidency, cases })
    for (const [i, { tiles, m, offset, radius }] of cases.entries())
      pixels[i].forEach((red, index) => {
        const x = (index % 17) / 2 - 4 + offset,
          z = Math.floor(index / 17) / 2 - 5
        let expected = true
        for (const a of [-radius, radius])
          for (const b of [-radius, radius])
            expected &&= visible(tiles, Math.floor(x + a / m), Math.floor(z + b / m))
        assert.equal(red, expected ? 255 : 0)
      })
  })
