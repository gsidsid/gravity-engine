// Compare the actual street buffers after the sky bake and material tagging.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { adopt, seen } from '../src/sandbox/view/detail.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (name.startsWith('.') && !/[.](ts|js)$/.test(name))
        name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works } = await import('../src/sandbox/port/kit.ts')
const { prepareWorks } = await import('../src/sandbox/port/prepared.ts')
const { interline } = await import('../src/sandbox/citykit/interline/index.ts')
const { regionals } = await import('../src/sandbox/citykit/mobility/regional.ts')
const { bearing } = await import('../src/sandbox/citykit/orbits/steel.ts')
const { orbits } = await import('../src/sandbox/citykit/orbits/survey.ts')
const { expressLoops } = await import('../src/sandbox/citykit/orbits/install.ts')
hooks.deregister()

const themes = ['alpine', 'badlands', 'ice']

function build(draw) {
  const works = new Works(), boxes = []
  const mesh = works.g, box = mesh.box.bind(mesh)
  mesh.box = (coat, center, size, cut, axes) => {
    const first = mesh.idx.length
    box(coat, center, size, cut, axes)
    boxes.push({ coat, center, size, cut, first, last: mesh.idx.length })
  }
  draw(works)
  return { ...finish(prepareWorks(works)), boxes }
}

test('only interior posts drop out of a distant chord, with both end posts, lamps, heat and baked paint intact', () => {
  for (const theme of themes) for (const mode of [1, 2, 3]) {
    const make = level => build(g => interline(g, theme, level, mode))
    const full = make(0), outline = make('outline')
    const posts = full.boxes.filter(({size}) => size[0] === .252 && size[2] === .275)
    const omit = new Set()
    for (const hand of [-1, 1]) {
      const row = posts.filter(p => Math.sign(p.center[2]) === hand)
      assert.ok(row.length >= 8)
      for (const p of row.slice(1, -1)) {
        assert.ok(p.center[0] > row[0].center[0] && p.center[0] < row.at(-1).center[0])
        assert.deepEqual(p.center.slice(1), row[0].center.slice(1))
        assert.deepEqual(p.size, row[0].size)
        for (let i = p.first; i < p.last; i++) omit.add(i)
      }
    }
    assert.deepEqual(outline.lamps, full.lamps)
    assert.ok(outline.data.indices.length < .75 * full.data.indices.length)
    const expected = full.data.indices.filter((_, i) => !omit.has(i))
    const actual = outline.data.indices
    assert.equal(actual.length, expected.length)
    // Compare every retained corner in winding order, including panel tags.
    for (const key of ['position', 'normal', 'uv', 'uv2', 'color', 'panel']) {
      const a = full.data[key] ?? full[key], b = outline.data[key] ?? outline[key]
      const width = a.length / (full.data.position.length / 3)
      for (let i = 0; i < actual.length; i++) for (let j = 0; j < width; j++)
        assert.equal(b[actual[i] * width + j], a[expected[i] * width + j], key)
    }
  }
})

test('a distant saddle keeps all seats and steel finishes, with only subpixel end bevels filled', () => {
  for (const theme of themes) {
    const make = level => build(g => bearing(g, theme, level))
    const full = make(0), outline = make('outline')
    assert.ok(outline.data.indices.length < .6 * full.data.indices.length)
    assert.deepEqual(outline.lamps, full.lamps)
    const stock = ({ coat, center, size }) => [coat, center, size]
    assert.deepEqual(outline.boxes.map(stock), full.boxes.map(stock))
    const changed = full.boxes.filter((b, i) => b.cut !== outline.boxes[i].cut)
    assert.deepEqual(changed.map(b => b.cut), [.29, .24])
    // The broad stone seat shades the exposed steel ribs. Dropping that
    // chamfer too can shift their baked linear colour by more than .14.
    function colors({ position, normal, color }) {
      const entries = new Map()
      for (let i = 0; i < position.length / 3; i++) {
        const key = [position, normal].map(a => a.subarray(i * 3, i * 3 + 3).join()).join()
        entries.set(key, color.subarray(i * 4, i * 4 + 3))
      }
      return entries
    }
    const a = colors(full.data), b = colors(outline.data)
    let retained = 0
    for (const [key, rgb] of b) if (a.has(key)) {
      retained++
      assert.ok(rgb.every((x, i) => Math.abs(x - a.get(key)[i]) < .005))
    }
    assert.ok(retained > .75 * b.size)
    const support = ({position}, x, y, z) => {
      let high = -Infinity
      for (let i = 0; i < position.length; i += 3)
        high = Math.max(high, x * position[i] + y * position[i + 1] + z * position[i + 2])
      return high
    }
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
      const delta = support(outline.data, x, y, z) - support(full.data, x, y, z)
      const n = Math.hypot(x, y, z)
      assert.ok(delta >= 0 && delta <= (n > 1 ? n * Math.SQRT2 * .29 : 0))
    }
  }
})

test('a sloped regional road follows zoom with hysteresis and keeps the same placements and special bays', t => {
  const lens = seen()
  t.after(() => adopt(lens))
  const wards = [[-59,58,0,0,0,0,1,0], [965,58,0,0,0,0,1,0]]
  const city = { wards, trunks: [[0,1,1,1,[[95,0,0],[105,0,0]]]] }
  let rows
  const draw = regionals(city, 'alpine', {
    part: key => ({ key }), visible: () => true, request: () => true, stand() {},
    add(part, matrix) { rows.push([part.key, ...matrix]) },
  })
  function view(pixel, z = 10000) {
    adopt({ pixel, sharpness: 1 })
    rows = []
    draw({ x: 512, y: 100, z })
    return rows
  }
  const near = view(.0003), far = view(.001)
  assert.ok(near.some(([key]) => key.includes('shoulder closure')))
  assert.ok(far.some(([key]) => key.includes('distant chord')))
  assert.deepEqual(far, near.map(([key, ...pose]) =>
    [key === 'Interurban chord 1/0/0' ? 'Interurban distant chord 1/0' : key, ...pose]))
  assert.deepEqual(view(.00078), far)
  assert.deepEqual(view(.0003), near)
  assert.deepEqual(view(.00078), near)
  assert.deepEqual(view(.001, 8240), near) // leave room for the next 224 metres
  assert.deepEqual(view(.001, 8320), far)
  assert.deepEqual(view(.02, 2000), near) // even at very low resolution
})

test('a visible offset saddle stays on its shoe during zoom even when its deck is offscreen', t => {
  const lens = seen()
  t.after(() => adopt(lens))
  const city = {
    wards: [[0,0,30,30,0,0,1,0]], houses: [[0,0,12,12,20,0,0,0]], walks: [],
    motorways: [[[0,100,0,1,2],[260,100,0,4,2]]],
  }
  // Supply one surveyed span in this city's private plan.
  const plan = orbits(city)
  assert.notEqual(plan, orbits({}))
  const a = { x: 0, y: 100, z: 0, dx: 1, dz: 0, length: 64, station: 0, tangent: 0 }
  const b = { ...a, x: 64, station: 64 }
  plan.loops.push({
    marks: [a,b], length: 64, spans: [{ a, b }], posts: [{ ...a, hand: 1, level: 0 }], joints: [], lamps: [],
  })
  const rows = []
  const streets = {
    part: key => ({ key }), visible: (_, y) => y === 50,
    stand(part, ...pose) { rows.push([part.key, ...pose]) },
  }
  const stock = key => () => ({ key })
  const { draw } = expressLoops(city, 'alpine', streets, stock, () => {})
  function view(pixel, z = 10000) {
    rows.length = 0
    adopt({ pixel, sharpness: 1 })
    draw({ x: 0, y: 100, z })
    const seats = rows.filter(([key]) => key.includes('saddle'))
    assert.equal(seats.length, 1)
    return seats[0]
  }
  const near = view(.0003), far = view(.001)
  assert.equal(near[0], 'orbital saddle')
  assert.equal(far[0], 'Expressway distant orbital saddle')
  assert.deepEqual(far.slice(1), near.slice(1))
  assert.deepEqual(view(.00078), far)
  assert.deepEqual(view(.0003), near)
  assert.deepEqual(view(.00078), near)
  assert.deepEqual(view(.02, 1280), near)
})
