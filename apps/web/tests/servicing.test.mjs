// node --test apps/web/tests/servicing.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { field } from '../src/sandbox/berths/reserve.ts'
import { rise, stands, receiving } from '../src/sandbox/berths/operations.ts'
import { servicePlan } from '../src/sandbox/servicing/plan.ts'
import manifest from '../src/sandbox/servicing/footprints.json' with { type: 'json' }
import launch from '../src/sandbox/launchworks/clearance.json' with { type: 'json' }
import range from '../src/sandbox/port/layout.json' with { type: 'json' }
import frost from '../src/sandbox/port/layout-ice.json' with { type: 'json' }
import { planCopper, circuits, laneDistance } from '../src/sandbox/copper/plan.ts'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (specifier.startsWith('@babylonjs/core/') && !specifier.endsWith('.js')) specifier += '.js'
      if (/^\.\.?\//.test(specifier) && !/[.](ts|json)$/.test(specifier)) specifier += '.ts'
    }
    return next(specifier, context)
  },
  load(url, context, next) {
    if (url.endsWith('/sandbox/port/layout.json'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export default ' + readFileSync(new URL(url), 'utf8'),
      }
    return next(url, context)
  },
})
const { Yard } = await import('../src/sandbox/port/fabrication.ts')
const { Works } = await import('../src/sandbox/port/kit.ts')
const { groundServices } = await import('../src/sandbox/servicing/index.ts')
const { returnHose, diameter, rollerRadius, rollers } = await import('../src/sandbox/servicing/skid.ts')
const { axle } = await import('../src/sandbox/servicing/tender.ts')
const { table, finishes } = await import('../src/sandbox/berths/markings.ts')
const { transport } = await import('../src/sandbox/berths/transport.ts')
const { hardstand } = await import('../src/sandbox/launchworks/hardstand.ts')
const { markings } = await import('../src/sandbox/frontage/landing.ts')
const { survey } = await import('../src/sandbox/frontage/index.ts')
hooks.deregister()

const themes = ['alpine', 'ice', 'badlands']
const sides = [-1, 1]
const angle = (t) => (t * Math.PI) / 2
const dx = (r, t) =>
  Math.abs(Math.cos(angle(t - r[8]))) * r[2] + Math.abs(Math.sin(angle(t - r[8]))) * r[3]
function clearance(a, b) {
  return Math.max(
    ...[a[8], a[8] + 1, b[8], b[8] + 1].map(
      (t) =>
        Math.abs((a[0] - b[0]) * Math.cos(angle(t)) - (a[1] - b[1]) * Math.sin(angle(t))) -
        dx(a, t) -
        dx(b, t),
    ),
  )
}
function corners([x, z, u, v, , , , , t]) {
  const c = Math.cos(angle(t)),
    s = Math.sin(angle(t))
  return [
    [x, z],
    ...sides.flatMap((i) => sides.map((j) => [x + c * u * i + s * v * j, z - s * u * i + c * v * j])),
  ]
}

// Test the actual deck faces under each envelope. This catches mismatches
// at seams, recessed lights, chamfered edges and the pad's raised collar.
function support({ g: { idx, pos } }, height) {
  const faces = []
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = idx.slice(i, i + 3).map((k) => k * 3)
    if ([a, b, c].some((k) => Math.abs(pos[k + 1] - height) > 0.00001)) continue
    const edges = [
      [a, b],
      [b, c],
      [c, a],
    ].map(([p, q]) => {
      const u = pos[q] - pos[p],
        v = pos[q + 2] - pos[p + 2]
      return (x, z) => u * (z - pos[p + 2]) - v * (x - pos[p])
    })
    if (Math.abs(edges[0](pos[c], pos[c + 2])) > 0.0000001) faces.push(edges)
  }
  return (x, z) =>
    faces.some((edges) => edges.every((f) => f(x, z) > -1e-6) || edges.every((f) => f(x, z) < 1e-6))
}
function decks(theme) {
  const deck = new Map()
  for (const inside of [false, true]) {
    const w = new Works()
    table(w, theme, inside, true)
    deck.set(inside ? 'bay' : 'pad', support(w, inside ? 0.08 : 0.06))
  }
  if (theme === 'alpine') {
    for (const plan of survey()) {
      const w = new Works()
      markings(plan, 17).deck.render(w, plan.id)
      deck.set('R' + plan.id, support(w, 0))
    }
  } else {
    const { capital, carrier } = field(theme)
    const yard = new Yard(new Works())
    transport(yard, '', capital, finishes[theme], () => [capital.x, -capital.depth, capital.z])
    deck.set('capital', support(yard.parts().next().value.g, 0.022))
    const launch = new Yard(new Works())
    hardstand(launch, carrier[0], carrier[1], theme === 'ice')
    deck.set('launch', support(launch.parts().next().value.g, 0.118))
  }
  return deck
}

for (const theme of themes)
  test(
    theme + ' servicing survey reserves the clear court, roads, extractors and all shoulder seats',
    () => {
      const chart = field(theme)
      const rows = servicePlan(theme)
      assert.deepEqual(
        rows,
        manifest[theme],
        'regenerate with node apps/web/src/sandbox/servicing/survey.mjs',
      )
      const stations = stands(theme)
      const deck = decks(theme)
      for (const id of [...stations.map((s) => s.id), 'origin', ...(chart.carrier ? ['launch'] : [])]) {
        const list = rows.filter((r) => r[6] === id)
        for (const part of ['operator', 'tender', 'can', 'pallet', 'skid', 'flood'])
          assert.ok(
            list.some((r) => r[7] === part),
            id + ' missing ' + part,
          )
        const station = stations.find((s) => s.id === id)
        for (const [i, row] of list.entries()) {
          for (const other of list.slice(i + 1))
            assert.ok(clearance(row, other) > 0.1, 'overlap ' + row + ' / ' + other)
          const [x, z, , , , , , part] = row
          if (!station) {
            const fixed =
              id === 'launch'
                ? launch[theme]
                : { ice: frost, alpine: range, badlands: planCopper() }[theme]
            for (const [a, b, u, v] of fixed)
              assert.ok(clearance(row, [a, b, u, v, , , , , 0]) > 0.09, 'road or wall ' + row)
            if (id === 'origin') {
              assert.ok(Math.abs(x) - dx(row, 0) > 80)
              if (theme === 'badlands')
                for (const [lane] of circuits)
                  assert.ok(Math.abs(laneDistance(lane, x, z)) > Math.hypot(row[2], row[3]) + 6)
            } else
              for (const [u, v] of corners(row))
                assert.ok(
                  deck.get('launch')(u - chart.carrier[0], v - chart.carrier[1]),
                  'launch edge ' + row,
                )
            continue
          }
          const { type, radius, capital, ordinal } = station
          const a = Math.abs(x - station.x) - dx(row, 0),
            b = Math.abs(z - station.z) - dx(row, 1)
          assert.ok(Math.hypot(Math.max(a, 0), Math.max(b, 0)) > radius, 'landing clearance ' + row)
          if (type === 'terrace' && id !== 'R2')
            for (const sign of sides) {
              const hu = Math.max(0, Math.abs(x - station.x - sign * 38) - dx(row, 0))
              assert.ok(
                Math.hypot(hu, Math.max(0, b)) > 16,
                id + (sign === 1 ? '-C' : '-A') + ' blocked by ' + part,
              )
            }
          for (const [u, v] of corners(row)) {
            const px = u - station.x,
              pz = v - station.z
            const key = type === 'terrace' ? id : capital ? 'capital' : type
            assert.ok(deck.get(key)(px, pz), 'unsupported ' + row + ' at ' + [px, pz])
            if (type === 'terrace') {
              const [, , w, h] = chart.terraces[ordinal - 1]
              const inset = Math.min(w - Math.abs(px), h - Math.abs(pz))
              assert.ok(inset > 6.3 && inset < 13.1, 'terrace traffic ' + row)
            } else if (capital) {
              assert.ok(Math.min(a, b) > 12, 'crossing ' + row)
              assert.ok(
                Math.min(capital.u - 48 - Math.abs(px), capital.v - 66 - Math.abs(pz)) < 9.4,
                'perimeter ' + row,
              )
            } else {
              assert.ok(Math.min(a, b) > 18, 'axial clearance ' + row)
              assert.ok(Math.hypot(px, pz) > (type === 'bay' ? 56 : 58), 'extractor ring ' + row)
            }
          }
        }
      }
    },
  )

function fleet(theme, seed) {
  const yard = new Yard(new Works())
  const state = receiving(theme)
  groundServices(yard, theme, seed, state)
  return { parts: [...yard.parts()], yard, state }
}

test('stable survey positions, glass and contact patches follow every lift through replay seeks', () => {
  for (const theme of themes) {
    const { parts, yard, state } = fleet(theme, 4)
    const rows = manifest[theme]
    assert.deepEqual(
      parts.map((b) => b.poses),
      fleet(theme, 5781).parts.map((b) => b.poses),
    )
    const lifts = stands(theme).filter((s) => s.type === 'bay')
    assert.equal(yard.liftedImprints.length, lifts.length)
    const group = rows.map((row) => {
      const [x, z, , , , , id, part] = row
      const bay = lifts.find((s) => s.id === id)
      const name = 'Flight service • ' + (bay ? 'lift • ' : '') + part
      const batch = parts.find((b) => b.name === name)
      const i = batch.poses.findIndex(([u, , v]) => u === x && v === z)
      assert.ok(i >= 0)
      const glass = part === 'tender' ? parts.find((b) => b.name === name + ' • glass') : undefined
      if (part === 'tender') assert.equal(glass.poses.length, batch.poses.length)
      const patch = bay
        ? yard.liftedImprints[bay.ordinal - 1]
        : { marks: yard.imprints, height: () => 0 }
      assert.ok(patch.marks.some(([a, h, b]) => a === x && b === z && h === row[4]))
      return { row, bay, batch, i, glass, patch }
    })
    for (const target of [...lifts, undefined]) {
      for (const fraction of [0, 0.5, 1, 0]) {
        const [lo, hi] = target?.capital ? [3.6, 28.6] : [1.4, 11.6]
        if (target) state.update(target.x, target.z, target.deck, lo + (hi - lo) * fraction)
        else state.update(0, 0, 3000)
        for (const { row, bay, batch, i, glass, patch } of group) {
          const [x, z, , , deck, , , , turn] = row
          const offset = bay ? (bay.capital?.hoist ?? rise) * (bay === target ? fraction : 1) : 0
          const pose = bay ? batch.tracks[i](16) : batch.poses[i]
          assert.deepEqual([pose[0], pose[2], pose[3], pose.length], [x, z, turn, 4])
          assert.ok(Math.abs(pose[1] - deck - offset) < 1e-7)
          assert.ok(Math.abs(patch.height() - offset) < 1e-7)
          if (glass) assert.deepEqual(bay ? glass.tracks[i](16) : glass.poses[i], pose)
        }
      }
    }
  }
})

function geometry(w, part, row, fine) {
  const { idx, pos, norm } = w.g
  assert.equal(pos.length, norm.length)
  assert.ok(idx.length % 3 === 0 && idx.length > 0)
  let low = Infinity,
    high = -Infinity
  const soles = []
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i],
      y = pos[i + 1],
      z = pos[i + 2]
    low = Math.min(low, y)
    high = Math.max(high, y)
    if (Math.abs(x) > row[2] || Math.abs(z) > row[3] || y < -1e-6 || y > row[5])
      assert.fail(part + ' outside envelope at ' + [x, y, z])
    if (y < 1e-6) soles.push([x, z])
  }
  assert.ok(Math.abs(low) < 1e-6 && high > row[5] - 0.15, 'contact and height ' + part)
  if (part === 'tender' || part === 'can') {
    for (const a of part === 'tender' ? axle : [-1.129, 1.129])
      for (const t of sides) {
        const z = (part === 'tender' ? 1.048 : 0.941) * t
        assert.ok(
          soles.some(([u, v]) => Math.hypot(a - u, z - v) < 0.22),
          'unseated tyre ' + [a, z],
        )
      }
  }
  // Front faces in Babylon have clockwise winding.
  for (let k = 0; k < idx.length; k += 3) {
    const i = 3 * idx[k],
      j = 3 * idx[k + 1],
      l = 3 * idx[k + 2]
    const a = pos[j] - pos[i],
      b = pos[j + 1] - pos[i + 1],
      c = pos[j + 2] - pos[i + 2]
    const x = pos[l] - pos[i],
      y = pos[l + 1] - pos[i + 1],
      z = pos[l + 2] - pos[i + 2]
    const dot =
      (b * z - c * y) * norm[i] + (c * x - a * z) * norm[i + 1] + (a * y - b * x) * norm[i + 2]
    if (!(dot < 0)) assert.fail('degenerate or reversed ' + part + ' triangle ' + k / 3)
  }
  assert.ok(idx.length / 3 < (fine ? 60_000 : 2000))
}

test('all manufactured bodies stay in their contact envelopes at both distances', () => {
  for (const theme of themes) {
    const { parts } = fleet(theme, 1)
    let approachCost = 0
    assert.ok(parts.length <= 16)
    for (const batch of parts) {
      approachCost += (batch.g.g.idx.length / 3) * batch.poses.length
      if (batch.tracks || !batch.detail) continue
      const part = batch.name.split(' • ').at(-1)
      const row = manifest[theme].find((r) => r[7] === part)
      const close = new Works()
      batch.detail.create(close)
      geometry(batch.g, part, row, false)
      geometry(close, part, row, true)
      assert.ok(close.g.idx.length > batch.g.g.idx.length * 4)
      assert.deepEqual(batch.g.lamps, close.lamps)
      if (['tender', 'flood', 'skid'].includes(part))
        assert.ok(close.lamps.some((lamp) => lamp.mode < 0))
    }
    assert.ok(approachCost < 220_000, theme + ' distant triangles ' + approachCost)
  }
})

test('the feed hose clears both guide rollers and rests on the deck at its return bend', () => {
  const path = returnHose([0.39, 0.938, 0.633])
  assert.equal(Math.min(...path.map((p) => p[1])), diameter / 2)
  for (const [y, z] of rollers) {
    let clearance = Infinity
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i]
      // Only test lengths over the reel. The return fitting sits at
      // the opposite end of the skid, outboard of the roller bearings.
      if (Math.max(a[0], b[0]) + diameter / 2 < 0.122) continue
      const u = b[1] - a[1],
        v = b[2] - a[2]
      const t = Math.max(0, Math.min(1, ((y - a[1]) * u + (z - a[2]) * v) / (u * u + v * v)))
      clearance = Math.min(
        clearance,
        Math.hypot(y - a[1] - t * u, z - a[2] - t * v) - rollerRadius - diameter / 2,
      )
    }
    assert.ok(clearance > 0.023, 'roller gap ' + clearance)
  }
})
