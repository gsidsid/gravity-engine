import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { createHandover, localDaylight } from '../src/sandbox/view/handover.ts'
import { smooth } from '../src/sandbox/view/navigation.ts'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (/^\.\.?\//.test(name) && !/\.(ts|js|json)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { adaptation } = await import('../src/sandbox/light/haze.ts').finally(() => hooks.deregister())

// Kestrel over the island at -0.8°, 1.88°, weather 82 at 12:45. The local
// cloud cover remains almost total even 7 km above the deck.
const coast = {
  sight_m: 74000, cloud: .9845506997161517, precipitation: 0,
  sunHeight: .8942063660716546, sunshine: 1, forward: .55,
}
const orbit = [1, 1, 1, 1, 1]
const gains = ({ sun, shown, kindled }) => [...sun, shown, kindled]
const delta = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])))

test('the final metre of the island survey leaves a sunlit Kestrel in both directions', () => {
  assert.ok(adaptation(coast).sun[0] < .09)
  const next = createHandover()
  for (const height of [11899, 11900, 11901, 11900, 11899, 11898]) {
    const range = 52
    const { ground } = next({ height, range, standing: true, mapped: true, seconds: 1 / 30 })
    assert.equal(ground, height < 11900)
    const under = 1 - smooth(1016.54, 4734.40, height)
    const light = ground ? gains(adaptation(coast, under, localDaylight(height, range))) : orbit
    assert.ok(delta(light, orbit) < 1e-5)
  }
})

test('through a real cloud layer only the optical depth still above the ship dims direct light', () => {
  const storm = { ...coast, sight_m: 1300, cloud: 1, precipitation: .76 }
  const ground = adaptation(storm)
  assert.deepEqual(adaptation(storm, 1, 1), ground)
  const above = adaptation(storm, 0, 1)
  assert.deepEqual(above.sun, adaptation({ ...storm, cloud: 0, precipitation: 0 }).sun)
  assert.equal(above.lamp, ground.lamp)
  const middle = adaptation(storm, .5, 1)
  for (let i = 0; i < 3; i++)
    assert.ok(Math.abs(middle.sun[i] ** 2 - above.sun[i] * ground.sun[i]) < 1e-12)
  let old = ground.sun
  for (let height = 700; height <= 4200; height += 10) {
    const light = adaptation(storm, 1 - smooth(900, 4000, height), localDaylight(height, 52))
    assert.ok(light.sun[0] >= old[0] && delta(light.sun, old) < .02)
    old = light.sun
  }
})

test('ground exposure ends smoothly across altitude, lens range and early or late survey retirement', () => {
  assert.equal(localDaylight(12, 100), 1)
  for (const [start, stop, zoom] of [[4500, 11900, false], [5800, 14100, true]]) {
    for (const sunHeight of [-.2, -.007, .015, .7]) {
      const weather = { ...coast, sunHeight }
      let previous
      for (let x = start - 1; x <= stop + 1; x++) {
        const local = zoom ? localDaylight(100, x) : localDaylight(x, 52)
        const light = gains(adaptation(weather, zoom ? 1 : 0, local))
        assert.ok(light.every(Number.isFinite))
        if (previous) assert.ok(delta(light, previous) < .002)
        if (x <= start) assert.equal(local, 1)
        if (x >= stop) assert.deepEqual(light, orbit)
        previous = light
      }
    }
  }
})
