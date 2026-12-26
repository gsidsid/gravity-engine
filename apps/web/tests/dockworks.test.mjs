// node --test apps/web/tests/dockworks.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import { rise, stands, receiving, laneAt } from '../src/sandbox/berths/operations.ts'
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
const { elevators } = await import('../src/sandbox/berths/elevator.ts')
hooks.deregister()

// Check whole triangles, including thin details between the sampled
// stations. The half-width of the flying prism is 60 m in both axes.
function clear(shell, name) {
  const { idx, pos, norm } = shell
  assert.ok(pos.length && idx.length && idx.length % 3 === 0)
  assert.equal(pos.length, norm.length)
  assert.ok(pos.every(Number.isFinite) && norm.every(Number.isFinite))
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3
    const x = pos[b] - pos[a],
      y = pos[b + 1] - pos[a + 1],
      z = pos[b + 2] - pos[a + 2]
    const u = pos[c] - pos[a],
      v = pos[c + 1] - pos[a + 1],
      f = pos[c + 2] - pos[a + 2]
    if (!(Math.hypot(y * f - z * v, z * u - x * f, x * v - y * u) > 1e-10))
      assert.fail(name + ' collapsed triangle ' + i)
    // The parent well is drawn around a bay centre. Individual transfer
    // modules face +Z from the wall. They are checked using placements below.
    if (name.startsWith('Dockworks')) continue
    if (Math.max(pos[a + 1], pos[b + 1], pos[c + 1]) <= 0) continue
    const outside = (k) =>
      Math.max(pos[a + k], pos[b + k], pos[c + k]) <= -60 ||
      Math.min(pos[a + k], pos[b + k], pos[c + k]) >= 60
    assert.ok(outside(0) || outside(2), name + ' enters the 120 m flight prism')
  }
}

for (const theme of ['ice', 'badlands']) {
  const lanes = stands(theme).filter((x) => x.type === 'bay' && !x.capital)
  test(
    theme +
      ' installed well clears the flying prism, service trucks and moving roof at both detail levels',
    () => {
      const yard = new Yard(new Works())
      elevators(yard, theme)
      let walls = 0,
        fittings = 0,
        coarse = 0,
        lamps = 0,
        inspectors = 0
      for (const { name, g, poses, detail } of yard.parts()) {
        const well = name === 'Arrival • ' + theme
        if (!well && !name.startsWith('Dockworks')) continue
        if (well) walls = poses.length
        if (name === 'Dockworks • inspector') inspectors = poses.length
        if (!well) coarse += (g.g.idx.length / 3) * poses.length
        lamps += g.lamps.filter((a) => a.mode < 0).length * poses.length
        const drawings = [g]
        if (detail) {
          const high = new Works()
          detail.create(high)
          drawings.push(high)
        }
        for (const w of drawings) {
          clear(w.g, name)
          if (well) continue
          const { pos } = w.g
          // Rotate all four local frames using Yard's clockwise convention.
          // No corner of a component crosses the clear plane of its wall.
          let front = -Infinity,
            top = -Infinity
          for (let k = 0; k < pos.length; k += 3) {
            front = Math.max(front, pos[k + 2])
            top = Math.max(top, pos[k + 1])
          }
          for (const [x, y, z, t] of poses) {
            const wall = Math.round(t),
              a = [1, 0, -1, 0][wall],
              q = [0, 1, 0, -1][wall]
            assert.ok(y + top < 96.4, 'roof travel ' + name)
            const lane = lanes.find((b) => Math.abs(b.x - x) < 70 && Math.abs(b.z - z) < 70)
            assert.ok(lane, 'unassigned or capital bay ' + name)
            // Inspectors are positioned with a small additional turn.
            assert.ok(
              (lane.x - x) * q + (lane.z - z) * a - front - (wall === t ? 0 : 0.55) > 60,
              name + ' cuts the clear opening',
            )
          }
        }
        if (name === 'Dockworks • crew threshold') fittings = poses.length
      }
      assert.equal(walls, 3)
      assert.equal(fittings, 48)
      assert.ok(inspectors >= lanes.length)
      assert.ok(lamps > 40 && coarse < 175000)
    },
  )
  test(theme + ' crossover plates interlock with their own hoist and retract on a reverse seek', () => {
    const yard = new Yard(new Works())
    const state = elevators(yard, theme)
    const batch = [...yard.parts()].find((p) => p.name === 'Dockworks • loading bridge')
    assert.equal(batch.tracks.length, 4 * lanes.length)
    const clock = 362
    for (const b of lanes) {
      const run = (sec) => {
        state.update(b.x, b.z, 0, sec)
        state.signal = { ...laneAt(b, b.x, b.z, 0, sec), seconds: clock + sec }
        return batch.tracks.map((track, k) => {
          const [x, y, z] = track(clock)
          assert.equal(y, rise + 0.08)
          const owner = lanes[Math.floor(k / 4)]
          const d = Math.hypot(owner.x - x, owner.z - z)
          assert.ok(d > 59.15, 'intrudes on the lift')
          if (sec <= 11.76 || owner !== b) assert.ok(d > 60)
          else if (sec >= 13.63) assert.ok(d < 59.25, 'excessive gap at transfer')
          return d
        })
      }
      const before = run(0)
      run(8)
      run(11.6)
      const deploying = run(12.46)
      assert.ok(deploying.some((d) => d < 60 && d > 59.25))
      run(14)
      run(28)
      assert.deepEqual(run(12.46), deploying)
      assert.deepEqual(run(0), before)
    }
  })
}
test('open alpine terraces carry no pressure galleries', () => {
  const yard = new Yard(new Works())
  elevators(yard, 'alpine')
  assert.equal([...yard.parts()].length, 0)
})
