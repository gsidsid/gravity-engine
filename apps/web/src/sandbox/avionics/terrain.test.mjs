// node --test src/sandbox/avionics/terrain.test.mjs from apps/web
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderSurvey, unproject, contourInterval } from './terrain.ts'
import { depthScale, lens, maxRange, projector } from '../maneuver/lens.ts'
import { movePoint } from '../maneuver/chart.ts'
import { strokeRoute } from '../maneuver/trace.ts'
import { contours } from '../view/contours.ts'
import { chartPalette } from './terrainPalette.ts'
import { scanner } from '../view/scan.ts'
import { kestrelScan } from './hullScan.ts'

const epsilon = (a, b, tol = 1e-4) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b)
const grid = (x, z, height) => {
  const vertices = new Float32Array(x.length * z.length * 4)
  z.forEach((s, j) =>
    x.forEach((e, i) => {
      vertices[4 * (i + j * x.length)] = height(e, s)
    }),
  )
  return { east: Float64Array.from(x), south: Float64Array.from(z), vertices }
}
const plain = (h = 0) => {
  const axis = Array.from({ length: 41 }, (_, i) => (i - 20) * 10)
  return { base: grid(axis, axis, () => h), port: false }
}
const view = (settings = {}) => ({
  origin: [0, 0, 0],
  x: 160,
  y: 120,
  width: 320,
  height: 240,
  az: 0,
  el: 0.57,
  factor: 2,
  interval: contourInterval(2),
  radius: maxRange,
  ...settings,
})
function render(q, map, palette) {
  const count = q.width * q.height
  const depth = new Float32Array(count),
    image = new Uint8ClampedArray(count * 4)
  renderSurvey(q, map, image, depth, palette)
  return { depth, image }
}

test('measured heights survive projection, tile edges, and inverse landing picks', () => {
  const axis = Array.from({ length: 65 }, (_, i) => (i - 32) * 15)
  const terrain = (x, z) => 7 + x * 0.07 + z * 0.12
  const base = grid(axis, axis, terrain)
  for (const el of [0.3, 0.61, Math.PI / 2]) {
    const q = view({ az: 0.48, el, origin: [-27, 30, 16] })
    const { depth } = render(q, { base })
    const project = projector(q, q.origin, { x: q.x, y: q.y, w: 0, h: 0 })
    for (let y = 28; y < 215; y += 13)
      for (let x = 13; x < 312; x += 11) {
        const d = depth[y * q.width + x]
        assert.ok(Number.isFinite(d), 'unbroken coverage across shared edges')
        const [east, h, south] = unproject(q, x + 0.5, y + 0.5, d)
        epsilon(h, terrain(east, south))
        const p = project([east, h, south])
        epsilon(x + 0.5, p.x)
        epsilon(y + 0.5, p.y)
        epsilon(d, (0.5 - p.z) * depthScale)
      }
  }
})

test('gentle dry land is distinguished from water, roofs and regional samples', () => {
  const q = view({ el: Math.PI / 2 })
  const center = q.x + q.width * q.y
  const sample = (map) => {
    const { image, depth } = render(q, map)
    return { height: depth[center], rgb: image.slice(4 * center, 4 * center + 3) }
  }
  const field = plain(2)
  const land = sample(field)
  assert.equal(land.height, 2)
  assert.ok(land.rgb[1] > land.rgb[2])
  const water = sample({ ...field, sea: 4 })
  assert.equal(water.height, 4)
  assert.ok(water.rgb[1] < water.rgb[2])
  const building = sample({ ...field, site: { base: 2, central: [[0, 0, 12, 14, 37]], districts: [] } })
  assert.equal(building.height, 39)
  assert.ok(building.rgb[1] < building.rgb[2])
  const info = sample({ base: grid([120, 130], [120, 130], () => 5), regional: field.base })
  assert.equal(info.height, 2)
  assert.ok(info.rgb[1] < info.rgb[2])
  const fine = sample({ ...field, detail: grid([-10, 10], [-10, 10], () => 1) })
  assert.equal(fine.height, 1, 'a coarser patch must not cover a depression in the measured window')
})

test('a surface pan, reference slice and free look stop at the local ground', () => {
  const l = lens(),
    ship = [0, 36, 0],
    frame = (kind = 'surface') =>
      l.frame({ x: 0, y: 0, w: 550, h: 430 }, kind, ship, 10, true, [ship], undefined, false, () => 42)
  frame()
  l.angle(0, -Math.PI)
  l.move([4, -200, 8])
  l.command('level', -1e6)
  const f = frame()
  assert.ok(f.el > 0 && f.origin[1] >= 42 && f.level >= 42)
  const cliff = l.frame(
    { x: 0, y: 0, w: 550, h: 430 },
    'surface',
    ship,
    10,
    true,
    [ship],
    undefined,
    false,
    () => 800,
  )
  assert.ok(cliff.origin[1] >= 800 && cliff.level >= 800)
  assert.ok(l.status().high >= l.status().low)
  l.release()
  l.command('front')
  assert.equal(frame().el, 0)
  const side = view({ el: 0 })
  const section = render(side, plain(0))
  assert.equal(section.depth[side.x + side.width * (side.y - 1)], -Infinity)
  assert.equal(section.depth[side.x + side.width * side.y], 0)
  frame('station')
  l.angle(1, -0.52)
  assert.equal(frame('station').el, -0.52, 'free station inspection can still look up')
  const stopped = movePoint({ p: [0, 100, 0], speed: 0 }, true, 0, 1000, {
    ...view(),
    ground: 4,
    chart: plain(4),
    support: 2.65,
  })
  assert.equal(stopped.p[1], 6.65)
})

test('a straight path behind an intervening ridge fades, while a landing selects its visible face', (t) => {
  const q = view({ el: 0.52 })
  const map = {
    base: grid([-200, -18, -8, 8, 18, 200], [-200, -10, 0, 10, 20, 200], (x, z) =>
      Math.abs(x) <= 8 && z === 10 ? 26 : 0,
    ),
  }
  let renders = 0
  const prior = globalThis.document
  t.after(() => {
    if (prior) globalThis.document = prior
    else delete globalThis.document
  })
  globalThis.document = {
    createElement() {
      return {
        getContext: () => ({
          createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
          putImageData() {
            renders++
          },
        }),
      }
    },
  }
  const draws = []
  const canvas = {
    canvas: { width: 640, height: 480 },
    getTransform: () => ({ a: 2, d: 2 }),
    save() {},
    restore() {},
    drawImage() {},
    globalAlpha: 1,
    beginPath() {},
    moveTo() {},
    lineTo() {},
    setLineDash(dash) {
      this.dash = dash
    },
    stroke() {
      draws.push({ alpha: this.globalAlpha, dash: this.dash })
    },
  }
  const project = projector(q, q.origin, { x: q.x, y: q.y, w: 0, h: 0 })
  const plate = contours()
  const paint = () => plate.draw(canvas, map, project, q.origin, q, maxRange, true, 0.8, q.origin)
  const relief = paint()
  paint()
  assert.equal(renders, 1, 'a stable or paused view reuses the prior plate')
  const concealed = project([0, 0, -9])
  assert.ok(relief.hidden(concealed))
  assert.ok(!relief.hidden(project([0, 30, -9])))
  assert.ok(!relief.hidden(project([45, 0, -9])))
  strokeRoute(canvas, [project([-45, 1, -9]), project([45, 1, -9])], 60, relief, 'white', 1.5)
  assert.ok(draws.some((s) => s.alpha < 0.3 && s.dash.length))
  assert.ok(draws.some((s) => s.alpha > 0.6 && !s.dash.length))
  const start = [45, 0, -9],
    marker = project(start)
  const landed = movePoint(
    { p: start, speed: 0, land: true },
    false,
    concealed.x - marker.x,
    concealed.y - marker.y,
    { ...q, ground: 0, chart: map, screen: project, pick: relief.pick, plane: 'horizontal' },
  )
  assert.equal(landed.land, true)
  assert.ok(landed.p[2] > 10 && landed.p[2] < 20)
  epsilon(landed.p[1], 2.6 * (20 - landed.p[2]))
  epsilon(project(landed.p).x, concealed.x, 0.5)
  epsilon(project(landed.p).y, concealed.y, 1.5)
  const shifted = [3, 1, 2]
  const translated = projector(q, shifted, { x: q.x, y: q.y, w: 0, h: 0 })
  const moved = plate.draw(canvas, map, translated, shifted, q, maxRange, true, 0.8, shifted)
  assert.equal(renders, 1, 'a short translation reprojects the plate without resampling')
  const mark = translated([45, 0, -9])
  const captured = moved.pick(mark.x, mark.y)
  epsilon(captured[0], 45)
  epsilon(captured[1], 0)
  epsilon(captured[2], -9)
  assert.ok(moved.hidden(translated([0, 0, -9])))
  plate.dispose()
})

test('each cockpit palette is independent of measured depth and replay', () => {
  const q = view({ el: Math.PI / 2 })
  const ground = plain(0)
  const local = render(q, ground)
  const alternate = render(q, ground, { ...chartPalette, gentle: [234, 150, 61] })
  assert.deepEqual(local.depth, alternate.depth)
  assert.notDeepEqual(local.image, alternate.image)
  const replay = render(q, ground)
  assert.deepEqual(local, replay)
})

test('oriented service equipment and the physical scanner boundary mask only occupied ground', () => {
  const q = view({ el: Math.PI / 2, radius: 45, observer: [8, 0, 0] })
  const s = Math.SQRT1_2
  const field = {
    ...plain(0),
    site: {
      base: 0,
      central: [],
      districts: [],
      services: [[0, 0, 24, 2, 0, 7, s, s]],
    },
  }
  const { depth } = render(q, field)
  const sample = (x, z) => depth[q.x + q.factor * x + (q.y + q.factor * z) * q.width]
  assert.equal(sample(11, -11), 7)
  // At a vertical view cos(π/2) leaves a sub-femtometre depth.
  epsilon(sample(11, 11), 0, 1e-12)
  assert.equal(sample(-40, 0), -Infinity)
  epsilon(sample(40, 0), 0, 1e-12)
})

test('a replacement ship selects and frames its own geometry without changing Meridian', (t) => {
  const { document, ImageData } = globalThis
  t.after(() => {
    if (document) globalThis.document = document
    else delete globalThis.document
    if (ImageData) globalThis.ImageData = ImageData
    else delete globalThis.ImageData
  })
  let pixels
  const context = {
    putImageData(image) {
      pixels = image.data.slice()
    },
    save() {},
    restore() {},
    translate() {},
    drawImage() {},
  }
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  globalThis.ImageData = class {
    data = new Uint8ClampedArray(256 * 256 * 4)
  }
  const mesh = (name, uniqueId, enabled = true) => ({
    uniqueId,
    name,
    metadata: { signal: name === 'Wing' },
    isEnabled: () => enabled,
    computeWorldMatrix: () => ({ m: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }),
    getVerticesData: () => [25, -6, 0, 37, -6, 0, 37, 6, 0],
    getIndices: () => [0, 1, 2],
  })
  const parts = [mesh('Wing', 1), mesh('Wing', 2, false), mesh('emitter', 3), mesh('ring.hull', 4)]
  let ids = []
  const root = {
    position: { x: 0, y: 0, z: 0 },
    scaling: { x: 1, y: 1, z: 1 },
    getChildMeshes(_, include) {
      const visible = parts.filter(include)
      ids = visible.map((p) => p.uniqueId)
      return visible
    },
  }
  const profile = { extentM: 58, markerM: 40, samples: (part) => (part.metadata.signal ? 120 : 0) }
  assert.equal(kestrelScan.samples(parts[0]), 0)
  const layer = scanner(profile, { ...chartPalette, hull: [255, 0, 0] })
  assert.equal(layer.markerM, 40)
  const draw = (station) =>
    layer.draw(context, root, [0, 0, 0], ([x, y]) => ({ x, y: -y, z: 0.5 }), 40, 1, station)
  draw(false)
  assert.deepEqual(ids, [1])
  const lit = pixels.findIndex((value, index) => index % 4 === 0 && value > 0)
  assert.ok(lit >= 0 && (lit / 4) % 256 > 160, 'the long wing appears in the scan')
  assert.equal(pixels[lit + 2], 0, 'custom hull color')
  draw(true)
  assert.deepEqual(ids, [4])
  assert.ok(
    pixels.some((value, index) => index % 4 === 2 && value > 0),
    'station color remains separate',
  )
  assert.throws(() => scanner({ ...profile, extentM: 0 }), RangeError)
})
