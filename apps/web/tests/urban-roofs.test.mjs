// Node 24, CPU geometry only. No scene, GPU uploads or WASM surveys.
// node --test apps/web/tests/urban-roofs.test.mjs
// ROOF_SURVEY=1 node --test apps/web/tests/urban-roofs.test.mjs
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import original from '../src/sandbox/urban/leases.json' with { type: 'json' }
import {
  clients,
  estateIndex,
  familyLimit,
  firstAddition,
} from '../src/sandbox/urban/estates/ledger.ts'
import { crowns, sections } from '../src/sandbox/urban/estates/sections.ts'

const root = new URL('../src/sandbox/', import.meta.url)
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(root.href) && name.startsWith('.')) {
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (!name.endsWith('.ts')) name += existsSync(new URL(name + '.ts', context.parentURL)) ? '.ts' : '/index.ts'
    }
    return next(name, context)
  },
})
const { Works, tile } = await import('../src/sandbox/port/kit.ts')
const { metal } = await import('../src/sandbox/port/metalwork.ts')
const { estate } = await import('../src/sandbox/urban/estates/index.ts')
const { drawing, roofline } = await import('../src/sandbox/urban/estates/drawing.ts')
const { roof } = await import('../src/sandbox/urban/estates/terraces.ts')
const { leaseOf, staffed } = await import('../src/sandbox/urban/estates/setbacks/allocations.ts')
const { diningRoom } = await import('../src/sandbox/citykit/merchants/diningPlan.ts')
const { tenancy } = await import('../src/sandbox/citykit/merchants/trades/plan.ts')
const { executivePad, executiveDeck } = await import('../src/sandbox/citykit/transfers/executiveSurvey.ts')
hooks.deregister()

const clearGlass = metal.clear()[2]
const triangleLimit = [1500, 27000, 87000]
const themes = ['alpine', 'badlands', 'ice']

function inspect({ g, lease, lod, theme }) {
  const label = lease.name + ' / ' + theme + ' / LOD' + lod
  const { pos, norm, tint, uv, finish, plate } = g.g.content()
  const { idx } = g.g
  const n = pos.length / 3
  assert.ok(Number.isInteger(n) && n > 0, label + ' vertex count')
  assert.ok(idx.length > 0 && idx.length % 3 === 0, label + ' triangle count')
  assert.ok(
    idx.length / 3 <= triangleLimit[lod],
    label + ' exceeds budget at ' + idx.length / 3 + ' triangles',
  )
  for (const [name, values, stride] of [
    ['position', pos, 3],
    ['normal', norm, 3],
    ['tint', tint, 4],
    ['finish', finish, 2],
    ['uv', uv, 2],
    ['plate', plate, 3],
  ]) {
    assert.equal(values.length, stride * n, label + ' ' + name + ' stride')
    assert.ok(values.every(Number.isFinite), label + ' non-finite ' + name)
  }
  const [u, v, h] = lease.size
  let highest = -Infinity
  for (let i = 0; i < n; i++) {
    // Transparent stock needs its own pass. In the opaque city batch
    // a clear canopy would silently obliterate the room underneath it.
    if (finish[2 * i + 1] === clearGlass) assert.fail(label + ' transparent finish at vertex ' + i)
    const x = pos[3 * i],
      y = pos[3 * i + 1],
      z = pos[3 * i + 2]
    if (Math.abs(x) > u + 1e-4 || Math.abs(z) > v + 1e-4 || y < -0.12 || y > h + 1e-4)
      assert.fail(label + ' outside survey at vertex ' + i + ' [' + [x, y, z].join(', ') + ']')
    highest = Math.max(highest, y)
  }
  assert.ok(highest >= h - 0.01, label + ' missing crown at ' + h + ' m, reached ' + highest)
  assert.ok(
    idx.every((i) => Number.isInteger(i) && i >= 0 && i < n),
    label + ' invalid index',
  )
  for (let i = 0; i < idx.length; i += 3) {
    const a = 3 * idx[i],
      b = 3 * idx[i + 1],
      c = 3 * idx[i + 2]
    const x = pos[b] - pos[a],
      y = pos[b + 1] - pos[a + 1],
      z = pos[b + 2] - pos[a + 2]
    const p = pos[c] - pos[a],
      q = pos[c + 1] - pos[a + 1],
      r = pos[c + 2] - pos[a + 2]
    if (Math.hypot(y * r - z * q, z * p - x * r, x * q - y * p) < 1e-8)
      assert.fail(label + ' degenerate triangle ' + i / 3)
  }
  return idx.length / 3
}

test('every residential lease carries its surveyed roof and terrace assignments at flight distance', () => {
  const names = clients.map((lease) => lease.name)
  assert.equal(new Set(names).size, names.length, 'Repeated estate name')
  assert.equal(familyLimit - firstAddition, clients.length - original.length)
  const assignments = new Map()
  for (const [index, { name, size }] of clients.entries()) {
    const id = index < original.length ? 16 + index : firstAddition + index - original.length
    assert.equal(estateIndex(id), index, name + ' family mapping')
    const [u, v, h] = size
    assert.ok(
      size.every((d) => Number.isFinite(d) && d > 0),
      name + ' invalid bounds',
    )
    assert.ok(crowns[name] && sections[name]?.length, name + ' missing roof schedule')
    const site = drawing(new Works(), 'alpine', index, 0)
    for (const wing of site.wings) {
      const [l, r, b, f, bottom, top] = wing
      assert.ok(-u <= l && l < r && r <= u && -v <= b && b < f && f <= v, name + ' wing footprint')
      const { crown, y, rise } = roofline(site, wing)
      assert.ok(bottom < y && top <= h && Math.abs(y + rise - top) < 1e-6, name + ' wing height')
      if (!crown) {
        const use = leaseOf(site, wing)
        if (['dining', 'orchard', 'grow'].includes(use)) {
          if (!assignments.has(use)) assignments.set(use, new Set())
          assignments.get(use).add(staffed(site, wing))
        }
      }
      const before = site.g.g.idx.length
      roof(site, wing)
      assert.ok(site.g.g.idx.length > before, name + ' missing roof deck at ' + y + ' m')
    }
    inspect(site)
  }
  // Keep residential decks alongside the larger staffed facilities.
  for (const use of ['dining', 'orchard', 'grow'])
    assert.deepEqual(assignments.get(use), new Set([false, true]), use + ' lost an allocation type')
})

test('estate geometry stays inside its lease across climate and detail changes', (t) => {
  const full = process.env.ROOF_SURVEY === '1'
  const examples = new Map([
    ['Dovecote', 'alpine'],
    ['The Fold', 'ice'],
    ['Hammer Yard', 'badlands'],
  ])
  const peaks = [0, 0, 0]
  let count = 0
  for (const [index, { name }] of clients.entries()) {
    if (!full && !examples.has(name)) continue
    for (const theme of full ? themes : [examples.get(name)]) {
      for (const lod of [0, 1, 2]) {
        const g = new Works()
        estate(g, theme, index, lod)
        const triangles = inspect({ g, lease: clients[index], lod, theme })
        peaks[lod] = Math.max(peaks[lod], triangles)
        count++
      }
    }
  }
  assert.equal(count, 3 * (full ? themes.length * clients.length : examples.size))
  t.diagnostic(count + ' drawings, peak triangles by LOD ' + peaks.join(' / '))
})

test('banking halls keep their own entrances within the same estate budgets', () => {
  for (const family of [35, 37]) for (const theme of themes) for (const lod of [1, 2]) {
    const g = new Works(), index = estateIndex(family)
    estate(g, theme, index, lod, family)
    inspect({ g, lease: clients[index], lod, theme })
  }
})

test('approach windows match both storefront surveys and give way to real sheltered rooms', () => {
  const index = clients.findIndex(lease => lease.name === 'Dovecote')
  for (const theme of themes) {
    const g = new Works()
    estate(g, theme, index, 1)
    const { pos, uv } = g.g.content()
    const opening = (x, width, bottom, top, z) => {
      for (let i = 0; i < pos.length / 3; i++) {
        const k = 3 * i
        if (Math.abs(pos[k] - (x - width / 2)) > 1e-6 || pos[k + 1] !== top) continue
        if (pos[k + 2] >= z || pos[k + 2] < z - .2) continue
        if (Math.abs(pos[k + 3] - (x + width / 2)) > 1e-6 || pos[k + 7] !== bottom) continue
        assert.equal(Math.floor(uv[2*i]*4) + 4 * Math.floor(uv[2*i+1]*8), tile.windows)
        return
      }
      assert.fail(`missing ${theme} window at ${x}, ${bottom}, ${z}`)
    }
    const close = new Works()
    estate(close, theme, index, 2)
    const p = close.g.pos, stock = new Float32Array(4 * p.length / 3)
    close.chartStock(p, stock)
    const types = new Set()
    for (const side of [-1, 1]) {
      const cafe = diningRoom(theme, index, side), shop = tenancy(theme, index, side)
      const room = cafe ?? shop
      types.add(cafe ? 'dining' : 'retail')
      const z = room.front + room.depth
      if (cafe) for (const q of cafe.panes) opening(side * q.x, q.width, q.bottom, q.top, z)
      else for (const q of shop.bays)
        opening(side * (room.start + (q.l + q.r) / 2), q.r - q.l, q.sill, q.lintel, z)
      const end = cafe ? cafe.end : room.start + shop.w
      let furnishings = 0
      for (let i = 0; i < p.length; i += 3) {
        const x = side * p[i], y = p[i + 1], depth = z - p[i + 2]
        if (x > room.start && x < end && y > .1 && y < 3 && depth > .2 && depth < room.depth
          && stock[4*i/3] === -2) furnishings++
      }
      assert.ok(furnishings > 100, `${theme} ${room.word} interior lost its shelter or furniture`)
    }
    assert.deepEqual(types, new Set(['dining', 'retail']))
  }
})

test('executive roofs retain deck altitude, inlays, signal lights and cabin headroom at all distances', () => {
  for (const family of [36, 157]) {
    const pad = executivePad(family), [x,y,z] = pad.centre
    const { clearX, clearZ, inlay, headroom } = executiveDeck
    let lights
    for (const lod of [0, 1, 2]) {
      const site = drawing(new Works(), 'alpine', estateIndex(family), lod)
      roof(site, site.wings.find(w => roofline(site, w).crown))
      const { pos } = site.g.g
      let deck = 0, markings = 0, crest = 0
      for (let i = 0; i < pos.length; i += 3) {
        const h = pos[i + 1]
        crest = Math.max(crest, h)
        if (Math.abs(h - y) < 1e-6) deck++
        if (Math.abs(pos[i] - x) > clearX || Math.abs(pos[i + 2] - z) > clearZ) continue
        assert.ok(h <= y + inlay, 'boarding hardware obstructs the landing')
        if (h > y) markings++
      }
      assert.ok(deck >= 8 && markings >= 12)
      assert.equal(crest, site.height)
      assert.ok(crest <= y + headroom)
      lights ??= site.g.lamps
      assert.equal(lights.length, 8)
      assert.deepEqual(site.g.lamps, lights)
    }
  }
})
