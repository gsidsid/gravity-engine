// node --test apps/web/tests/approachLights.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { stands, receiving, selectedStand } from '../src/sandbox/berths/operations.ts'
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
const { approachLights } = await import('../src/sandbox/approachLights/index.ts')
const { approachHardware } = await import('../src/sandbox/approachLights/projector.ts')
const { optics } = await import('../src/sandbox/approachLights/light.ts')
const { survey, emitters, aperture, guidanceColor, atmosphere } =
  await import('../src/sandbox/approachLights/survey.ts')
const { guidance } = await import('../src/sandbox/frontage/guides.ts')
hooks.deregister()
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
const themes = ['ice', 'badlands', 'alpine']
const shoulder = (stand) => selectedStand({ mission: 'spaceport', stand })

test('Assigned optics follow each real site including the off-centre berths', () => {
  for (const theme of themes) {
    const all = stands(theme).slice()
    if (theme === 'alpine') all.push(...['R1-A', 'R1-C', 'R3-A', 'R3-C'].map(shoulder))
    assert.ok(survey(theme).every((s) => s.role === 'standby'))
    for (const b of all) {
      const sources = survey(theme, b)
      const active = sources.filter((s) => s.role !== 'standby')
      const shafts = active.filter((s) => s.axis)
      assert.equal(shafts.filter((s) => s.role === 'locator').length, 2, b.id)
      const gates = shafts.filter((s) => s.role === 'gate')
      assert.equal(gates.length, 2, b.id)
      for (const s of gates) {
        assert.ok(Math.abs(s.at[0] - b.x + s.axis[0]) < Math.abs(s.at[0] - b.x))
        assert.ok(s.axis[1] > 0)
      }
      const sockets = active.filter((s) => s.role === 'threshold' || s.role === 'chase')
      assert.ok(sockets.length >= 10, b.id)
      assert.ok(sockets.filter((s) => s.role === 'threshold').length >= 2)
      for (const s of sockets) {
        const [x, y, z] = s.at,
          dx = x - b.x,
          dz = z - b.z
        assert.equal(s.ride, b.type === 'bay')
        if (b.type === 'terrace') {
          const mid = stands(theme).find((t) => t.id === b.id.split('-')[0])
          assert.ok(guidance(b.ordinal).some((a) => Math.hypot(x - mid.x - a.x, dz - a.z) < 0.00001))
          if (b.ordinal !== 2) assert.ok(Math.abs(dx) < 17)
        } else if (b.capital) {
          assert.equal(y, b.deck + 0.073)
          assert.ok(Math.abs(dx) === 41.5 ? dz % 19 === 0 : Math.abs(dx) === 69 && dz % 47 === 0)
        } else assert.ok(Math.abs(Math.hypot(dx, dz) - 49.94) < 0.00001)
      }
      const v = optics(sources),
        count = v.pos.length / 3
      assert.ok(count < 3000 && v.indices.length < 7200, b.id + ' exceeds the optical budget')
      for (const [key, width] of Object.entries({ pos: 3, color: 4, corner: 4, axis: 4, pulse: 3 })) {
        assert.equal(v[key].length, count * width)
        assert.ok(v[key].every(Number.isFinite))
      }
      assert.ok(v.indices.every((i) => i >= 0 && i < count))
    }
  }
})

test('Hardware and optical apertures coincide without projecting into the flight opening', () => {
  for (const theme of themes) {
    const yard = new Yard(new Works())
    approachHardware(yard, theme)
    const parts = [...yard.parts()]
    if (theme === 'alpine') {
      assert.equal(parts.length, 0)
      continue
    }
    assert.equal(parts.length, 1)
    const { g, poses, detail } = parts[0]
    const bays = stands(theme).filter((b) => b.type === 'bay')
    assert.deepEqual(
      poses,
      bays.flatMap((b) => emitters(theme, b)),
    )
    assert.equal(poses.length, 16)
    const high = new Works()
    detail.create(high)
    assert.ok(g.g.idx.length / 3 < 800)
    for (const w of [g, high]) {
      const { pos, norm } = w.g
      assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite))
      assert.equal(pos.length, norm.length)
      let top = 0,
        edge = 0
      for (let i = 0; i < pos.length; i += 3) {
        top = Math.max(top, pos[i + 1])
        edge = Math.max(edge, Math.hypot(pos[i], pos[i + 2]))
      }
      assert.equal(top, aperture)
      assert.ok(edge < 1.1)
      for (const b of bays) {
        const lights = survey(theme, b).filter((s) => s.axis && s.role !== 'standby')
        for (const [x, y, z] of emitters(theme, b)) {
          assert.ok(lights.some((s) => s.at[0] === x && s.at[1] === y + top && s.at[2] === z))
          assert.ok(Math.abs(x - b.x) - edge > (b.capital?.u ?? 60))
          assert.ok(Math.abs(z - b.z) - edge > (b.capital?.v ?? 60))
        }
      }
    }
  }
})

test('Clearance indication tightens on descent and interlocks with the moving shutter', () => {
  const bay = stands('ice').find((b) => b.id === 'F1')
  const green = guidanceColor(bay, bay.x, 100, bay.z, 1)
  const red = guidanceColor(bay, bay.x, 100, bay.z, 0)
  const amber = guidanceColor(bay, bay.x + 45, 100, bay.z, 1)
  assert.equal(new Set([green, amber, red]).size, 3)
  assert.equal(guidanceColor(bay, bay.x + 45, 300, bay.z, 1), green)
  assert.equal(guidanceColor(bay, bay.x, 300, bay.z, 0), amber)
  assert.equal(guidanceColor(bay, bay.x + 100, 100, bay.z, 1), red)
  const deck = shoulder('R1-A')
  assert.equal(guidanceColor(deck, deck.x, deck.deck + 8, deck.z, 0), green)
  assert.equal(guidanceColor(deck, deck.x + 38, deck.deck + 8, deck.z, 0), red)
})

test('Twilight is continuous and denser air has greater local scatter and shorter reach', () => {
  const clear = atmosphere(-0.4, 50000, 0.02, 0),
    snow = atmosphere(-0.4, 1400, 0.9, 0.94)
  const twilight = atmosphere(0, 50000, 0.02, 0)
  assert.equal(clear.dark, 1)
  assert.equal(atmosphere(0.225, 50000, 0.02, 0).dark, 0)
  assert.ok(twilight.dark > 0 && twilight.dark < clear.dark)
  assert.ok(snow.extinction > clear.extinction && snow.scatter > clear.scatter)
  assert.ok(Number.isFinite(atmosphere(-1, 0, 1, 1).extinction))
})

test('One lazy night batch survives reassignment and releases all GPU objects with its scene', () => {
  const engine = new NullEngine()
  const scene = new Scene(engine)
  const root = new TransformNode('field', scene)
  const dispatch = receiving('ice')
  const resources = () => [scene.meshes.length, scene.materials.length, scene.geometries.length]
  const old = resources()
  const field = approachLights(scene, root, 'ice', dispatch)
  const tick = {
    craft: { altitude_m: 605 },
    air: {
      environment: { offset_m: [838, -2115], visibility_m: 35000, cloud: 0.5, precipitation: 0.1 },
    },
    setup: { mission: 'snowport', stand: 'F1' },
  }
  try {
    for (let i = 0; i < 360; i++) field.update(tick, i / 60, 0.25, 0)
    field.update(tick, 0, -1, 1)
    assert.deepEqual(resources(), old)
    field.update(tick, 0, -1, 0)
    const first = scene.meshes[0]
    assert.ok(first?.isEnabled() && first.parent === root)
    assert.equal(first.material.disableDepthWrite, true)
    assert.equal(first.isPickable, false)
    assert.deepEqual(
      resources(),
      old.map((n) => n + 1),
    )
    for (let i = 0; i < 120; i++) field.update(tick, i / 60, -1, 0)
    assert.equal(scene.meshes[0], first)
    field.update(tick, 3, -1, 1)
    assert.ok(!first.isEnabled())
    field.update(tick, 4, -1, 0)
    assert.ok(first.isEnabled())
    field.update(tick, 5, 1, 0)
    assert.ok(!first.isEnabled())
    for (const stand of ['F4', 'F1', 'P1', undefined, 'F3']) {
      const prev = scene.meshes[0]
      tick.setup.stand = stand
      field.update(tick, 6, -1, 0)
      assert.ok(prev.isDisposed())
      assert.deepEqual(
        resources(),
        old.map((n) => n + 1),
      )
    }
    field.dispose()
    assert.deepEqual(resources(), old)
  } finally {
    scene.dispose()
    engine.dispose()
  }
})
