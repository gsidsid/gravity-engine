import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { initSync, site_plan, landscape } from '../../pkg/gravity.js'
import { worldFor } from './worlds.ts'
import { unpack } from './survey.ts'
import { obstacleAt, decodeSite } from './sites.ts'
import { elevation } from './relief.ts'
import { airborne, planAirTraffic } from './aviation.ts'

initSync({ module: readFileSync(new URL('../../pkg/gravity_bg.wasm', import.meta.url)) })
const charts = ['spaceport', 'snowport', 'dustport'].map((mission) => {
  const world = worldFor({ mission }),
    key = JSON.stringify(world)
  const site = decodeSite(site_plan(key))
  const map = unpack(landscape(key, false, 0, 0))
  return { mission, site, map, seed: world.seed, lanes: planAirTraffic(site, map, world.seed) }
})
for (const { mission, site, map, seed, lanes } of charts) {
  test(mission + ' cargo paths agree with the flight survey, terminals and approach', (t) => {
    assert.ok(lanes.length >= 5 && lanes.length <= 9)
    assert.deepEqual(planAirTraffic(site, map, seed), lanes)
    assert.notDeepEqual(planAirTraffic(site, map, seed + 1), lanes)
    let minimum = Infinity,
      approach = Infinity,
      spacing = Infinity
    for (const leg of lanes) {
      for (let i = 0; i <= 400; i++) {
        const { x, y, z } = airborne(leg, (i * leg.duration) / 400 - leg.phase)
        const ground = elevation(map, x, z)
        assert.ok(Number.isFinite(ground))
        minimum = Math.min(minimum, y - Math.max(ground, obstacleAt(site, x, z)))
        approach = Math.min(approach, Math.abs(x))
        if (i % 8 === 0) {
          for (const other of lanes) {
            if (leg === other) continue
            const u = Math.min(
              1,
              Math.max(
                0,
                ((x - other.east) * other.dx + (z - other.south) * other.dz) / other.length ** 2,
              ),
            )
            const d = Math.hypot(x - other.east - u * other.dx, z - other.south - u * other.dz)
            spacing = Math.min(spacing, d - Math.abs(other.bend))
          }
        }
      }
    }
    t.diagnostic(
      `${lanes.length} routes, minimum ${minimum.toFixed(1)} m over obstacles, ${approach.toFixed(1)} m from approach, ${spacing.toFixed(1)} m to another route`,
    )
    assert.ok(minimum >= 34 && approach > 206 && spacing > 68)
  })
}
test('absolute clock reverses, transfers settle, and banking stays continuous through each join', () => {
  for (const { lanes } of charts)
    for (const lane of lanes) {
      const { duration: d, dwell, turn, phase } = lane
      const period = d * 2 + turn + dwell
      const at = (t) => airborne(lane, t - phase)
      const position = (p) => [p.x, p.y, p.z]
      for (const t of [0, d * 0.24, d * 0.76, d, d + turn, d * 2 + turn, period]) {
        const a = at(t - 1e-5),
          b = at(t + 1e-5)
        const delta = Math.hypot(...position(a).map((v, i) => v - position(b)[i]))
        assert.ok(delta < 0.004)
        assert.ok(Math.abs(a.roll - b.roll) < 0.0001 && Math.abs(a.pitch - b.pitch) < 0.0001)
        assert.ok(Math.cos(a.yaw - b.yaw) > 0.9999)
      }
      for (const t of [d + turn * 0.5, 2 * d + turn + dwell * 0.5]) {
        const stop = at(t)
        assert.ok(stop.transfer > 0.9999)
        assert.ok(stop.climb === 0 && stop.speed === 0)
      }
      const t = d * 0.32,
        a = at(t)
      at(-91)
      assert.deepEqual(at(t), a)
      for (const [i, x] of position(a).entries())
        assert.ok(Math.abs(position(at(t + period))[i] - x) < 1e-7)
      const b = at(t + 0.0001)
      assert.ok(Math.abs(a.speed - Math.hypot(a.x - b.x, a.z - b.z) * 10000) < 0.01)
      assert.ok(Math.abs(a.climb - (b.y - a.y) * 10000) < 0.01)
    }
})
test('empty, unbounded and truncated surveys suppress unsafe routes', () => {
  const { site, map, seed } = charts[0]
  assert.deepEqual(planAirTraffic({ ...site, districts: [] }, map, seed), [])
  assert.deepEqual(planAirTraffic(site, map, seed, 0), [])
  assert.deepEqual(planAirTraffic(site, { ...map, east: Float64Array.of(0, 5) }, seed), [])
})
