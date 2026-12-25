// Exercise the landing range's actual geometry without a canvas or browser.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (ctx.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|json)$/.test(name)) name += '.ts'
    }
    return next(name, ctx)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json')) {
      const data = JSON.parse(readFileSync(new URL(url), 'utf8'))
      return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify(data) }
    }
    return next(url, context)
  },
})
const { planRange, parked, trial } = await import('../src/sandbox/terrain/site.ts')
const { basin, hardstand, radius } = await import('../src/sandbox/terrain/pad.ts')
const { scatterBasalt, occlusion, span } = await import('../src/sandbox/terrain/talus.ts')
const { range } = await import('../src/sandbox/terrain/range.ts')
const { landingRange, soundingAt } = await import('../src/sandbox/simulation/relief.ts')
hooks.deregister()

const plan = planRange(),
  terrain = landingRange()
test('the live renderer uploads the contact survey positions and diagonals unmodified', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  try {
    const node = new TransformNode('test', scene)
    range(scene, node, { time: 0, climate: 0, site: trial })
    const surface = node.getChildMeshes().find((m) => m.name === 'Range • alluvial basin')
    const { east, south, vertices } = terrain.base
    const xyz = surface.getVerticesData('position')
    const cells = surface.getIndices()
    const n = east.length
    assert.equal(xyz.length, 3 * n * south.length)
    assert.equal(cells.length, 6 * (n - 1) * (south.length - 1))
    let cursor = 0
    for (let j = 0; j < south.length; j++)
      for (let i = 0; i < n; i++) {
        const k = j * n + i
        assert.equal(xyz[3 * k], Math.fround(east[i]))
        assert.equal(xyz[3 * k + 1], vertices[4 * k])
        assert.equal(xyz[3 * k + 2], Math.fround(south[j]))
        if (i < n - 1 && j < south.length - 1)
          for (const idx of [k, k + 1, k + n, k + n, k + 1, k + n + 1])
            assert.equal(cells[cursor++], idx)
      }
    assert.equal(cursor, cells.length)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
test('the circular touchdown target agrees with the surveyed lowland and approach', () => {
  assert.equal(radius, 40)
  const { positions, normals, indices, uv } = hardstand()
  assert.equal(positions.length, normals.length)
  assert.equal(2 * positions.length, 3 * uv.length)
  for (let n = 0; n < positions.length; n += 3) {
    const [x, h, z] = positions.slice(n, n + 3)
    assert.equal(h, 0)
    assert.equal(h, soundingAt(terrain, x, z))
    assert.equal(normals[n + 1], 1)
  }
  let area = 0
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3).map((x) => x * 3)
    const twice =
      (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]) -
      (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a])
    assert.ok(twice > 0, 'outward ground winding')
    area += twice * 0.5
    if (!a)
      assert.ok(
        twice / Math.hypot(positions[b] - positions[c], positions[b + 2] - positions[c + 2]) > radius,
      )
  }
  assert.ok(area > 80000 && area < 103000)
  for (const x of [-17, 0, 17])
    for (let z = -656; z <= 656; z += 4) assert.equal(soundingAt(terrain, x, z), 0)
})

test('the lake bed ends at the apron without overlapping the two approaches', () => {
  // Compare every vertical slice topology, not just total triangle areas.
  // Splitting at each change in boundary guarantees a linear bed contour
  // throughout each interval, including the widened threshold shoulder.
  const reach = 11362
  const models = [basin(reach), hardstand()]
  const cuts = Array.from(
    new Set(models.flatMap(({ positions }) => positions.filter((_, i) => i % 3 === 2))),
  ).sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    for (const t of [0.232, 0.819]) {
      const z = cuts[i - 1] * (1 - t) + cuts[i] * t
      const slices = []
      for (const { positions, indices } of models) {
        for (let j = 0; j < indices.length; j += 3) {
          const points = []
          for (let k = 0; k < 3; k++) {
            const a = 3 * indices[j + k],
              b = 3 * indices[j + ((k + 1) % 3)]
            const start = positions[a + 2],
              end = positions[b + 2]
            if ((start - z) * (end - z) >= 0) continue
            points.push(positions[a] + ((positions[b] - positions[a]) * (z - start)) / (end - start))
          }
          if (points.length) slices.push(points.sort((a, b) => a - b))
        }
      }
      let edge = -reach
      for (const [l, r] of slices.sort(([a], [b]) => a - b)) {
        assert.ok(Math.abs(edge - l) < 1e-7, 'gap or overlap at ' + z)
        edge = r
      }
      assert.equal(edge, reach)
    }
  }
})

test('every structural face stays clear of the target and batches remain bounded', (t) => {
  const triangles = []
  for (const {
    g: { pos, idx, norm },
  } of plan.batches) {
    assert.equal(pos.length, norm.length)
    assert.ok(pos.every(Number.isFinite))
    assert.ok(idx.every((i) => Number.isInteger(i) && i >= 0 && i * 3 < pos.length))
    for (let i = 0; i < pos.length; i += 3)
      assert.ok(Math.abs(Math.hypot(norm[i], norm[i + 1], norm[i + 2]) - 1) < 1e-6)
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3
      // A conservative plane orthogonal to the triangle centroid's radial
      // vector excludes the entire face, including every interpolated edge.
      const x = pos[a] + pos[b] + pos[c],
        z = pos[a + 2] + pos[b + 2] + pos[c + 2]
      for (const p of [a, b, c]) assert.ok(x * pos[p] + z * pos[p + 2] > radius * Math.hypot(x, z))
      const face = [a, b, c]
      for (const sign of [-1, 1]) {
        assert.ok(
          face.every((k) => sign * pos[k + 2] < 40) ||
            face.every((k) => pos[k] >= 17) ||
            face.every((k) => pos[k] <= -17),
          'hardware in approach',
        )
      }
      const u = pos[b] - pos[a],
        v = pos[b + 1] - pos[a + 1],
        w = pos[b + 2] - pos[a + 2]
      const r = pos[c] - pos[a],
        s = pos[c + 1] - pos[a + 1],
        q = pos[c + 2] - pos[a + 2]
      assert.ok(
        Math.hypot(v * q - w * s, w * r - u * q, u * s - v * r) > 1e-9,
        'collapsed hardware triangle',
      )
    }
    triangles.push(idx.length / 3)
  }
  t.diagnostic('Permanent batch triangles ' + JSON.stringify(triangles))
  assert.ok(triangles.length <= 5 && triangles.reduce((n, t) => n + t, 0) < 86000)
  for (const [x, z, w, d] of trial.obstacles)
    assert.ok(Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, Math.abs(z) - d)) > radius)
})
test('the fleet has detailed wheel contact on both sides of every parking bay', () => {
  const vehicles = plan.batches[3].g
  assert.ok(vehicles.idx.length / 3 > 500 * parked.length)
  const contact = parked.map(() => [0, 0])
  for (let i = 0; i < vehicles.pos.length; i += 3) {
    const [x, y, z] = vehicles.pos.slice(i, i + 3)
    assert.ok(y >= -1e-6)
    const bay = parked.findIndex(([, u, v]) => Math.abs(x - u) < 2 && Math.abs(z - v) < 6.26)
    assert.ok(bay >= 0)
    if (y < 0.00001) contact[bay][x < parked[bay][1] ? 0 : 1]++
  }
  assert.ok(contact.every((s) => Math.min(...s) > 0))
})
test('the approach lamps stay paired and rail lights remain off the target', () => {
  const { signals, bulbs } = plan
  assert.ok(bulbs.length > 55 && bulbs.length < 160)
  assert.ok(signals.every(([[x, y, z]]) => y > 0 && Math.hypot(x, z) > radius))
  const tracks = signals.filter(([, kind]) => kind === 2)
  assert.equal(tracks.length, 4 * 19)
  for (const [[x, , z], , phase] of tracks)
    assert.ok(tracks.some(([[u, , v], , p]) => x === -u && z === v && phase === p))
})
test('basalt clumps stay on the original survey outside the two approach corridors', (t) => {
  const { positions, normals, indices, anchors } = scatterBasalt()
  assert.equal(positions.length, normals.length)
  assert.ok(positions.every(Number.isFinite) && normals.every(Number.isFinite))
  assert.ok(indices.length / 3 < 44000 && anchors.length > 200)
  for (const [x, y, z] of anchors) {
    assert.equal(soundingAt(terrain, x, z), y)
    assert.ok(Math.abs(x) >= 38 && Math.hypot(x, z) >= 202)
  }
  const { pixels, n } = occlusion(anchors)
  const light = (x, z) => pixels[(z * n + x) * 4]
  for (const [x, , z] of anchors) {
    const a = Math.floor((x / span + 0.5) * n),
      b = Math.floor((z / span + 0.5) * n)
    assert.ok(light(a, b) < 255)
  }
  for (let i = 0; i < n; i++) {
    // Clamp-to-edge must stay unoccluded at the basin boundary.
    assert.equal(light(0, i) + light(n - 1, i) + light(i, 0) + light(i, n - 1), 4 * 255)
  }
  t.diagnostic(anchors.length + ' blocks, ' + indices.length / 3 + ' triangles')
})
