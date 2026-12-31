import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('terminal exteriors retain measured rooms, street lighting, skyline and live handovers', async (t) => {
    const {
      stats: s,
      turn,
      shift,
      walls,
      programs,
      engineState,
      wgsl,
    } = await withGPU(async () => {
      const { terminal } = await import('/tests/gpu-terminal-browser.mjs')
      return { ...(await terminal(window.fixture)), wgsl: window.fixture.ShaderLanguage.WGSL }
    })
    t.diagnostic(JSON.stringify({ programs, turn, shift, walls, stats: s }))
    assert.equal(engineState.language, wgsl)
    assert.equal(engineState.direct, 4, 'split stream, rigid stand-in and two terminal levels')
    for (const [defines, [order]] of Object.entries(programs)) {
      assert.equal(order, defines.includes('CITY_SHAPES') ? 2 : defines.includes('CITY_OPAQUE') ? 0 : 1)
    }
    assert.ok(Object.keys(programs).some((p) => p.includes('PROFILE_PANES')))
    assert.ok(s.near.glass > 5000 && s.near.toward > 8500 && s.near.levels > 20)
    assert.ok(turn > 0.01 && shift < 0.0005)
    assert.equal(s.near.glass, s.rebased.glass)
    for (const f of [s.close, s.middle, s.approach, s.night]) {
      assert.ok(f.glass > 2000 && f.solid > 1000)
      assert.ok(f.levels > 25, 'visible room lighting')
    }
    const count = (f) => f.solid + f.glass
    assert.equal(count(s.middle), count(s.tele))
    assert.ok(Math.abs(s.middle.glass - s.tele.glass) < 250)
    for (const [a, b] of [
      [s.partial, s.near],
      [s.arrival, s.middle],
    ]) {
      assert.ok(Math.abs(count(a) / count(b) - 0.5) < 0.01)
    }
    for (const f of [s.gone, s.hidden]) assert.equal(count(f), 0)
    assert.deepEqual(s.owned, s.middle)
    assert.deepEqual(s.again, s.middle)
    assert.equal(count(s.occluded), count(s.middle))
    assert.ok(s.occluded.sun < s.middle.sun * 0.23 && s.occluded.sky < s.middle.sky * 0.6)
    assert.ok(s.lit.glow > s.shut.glow + 100, 'the south-facing windows illuminate the panel')
    assert.ok(Math.abs(s.turned.glow / s.lit.glow - 1) < .01, 'a rotated survey preserves directional return')
    assert.equal(s.sunlit.glow,s.noon.glow,'the window page never leaks into daylight')
    assert.equal(s.lit.colour,s.shut.colour,'reflected light leaves pigment unchanged')
    assert.ok(s.relayOn.glow > 100 && s.relayOn.levels > 10, 'the powered lens resolves its cells')
    assert.equal(s.relayOff.glow,0,'a passive lens does not emit')
    assert.ok(s.sign.paints > 40 && s.steel.paints > 30)
    assert.notEqual(s.ice.colour, s.dust.colour)
    assert.deepEqual(s.heated.codes, [7])
    assert.deepEqual(s.vehicle.codes, [249])
    assert.ok(s.vehicle.glow > 1000)
    assert.ok(s.running.lit > 0 && s.running.glass > 200, 'headlamps and bowed glazing')
    assert.equal(s.running.glass, s.parked.glass)
    assert.equal(count(s.parked), count(s.showroom))
    assert.ok(Math.abs(s.parked.glass - s.zoomed.glass / 1.5 ** 2) < 15, 'projected glass scales with zoom')
    for (const car of [s.parked, s.zoomed, s.showroom]) {
      assert.equal(car.lit, 0, 'no running lights or false turn signal')
      assert.ok(car.glow > 0, 'laminate still returns light')
    }
    assert.deepEqual(s.showroom.codes, [0, 255], 'only indoor cars stay dry')
    assert.equal(s.showroom.colour, s.parked.colour, 'the weather tag preserves the original laminate')
    assert.deepEqual(s.skyline.codes, [1])
    assert.equal(s.skyline.colour, s.dusk.colour)
    assert.ok(s.dusk.glow > s.skyline.glow * 1.25)
    for (const [i,name] of ['Day','Night'].entries()) {
      const both = [s['street'+name],s['survey'+name]]
      for (const f of both) assert.ok(f.solid > 850 && f.paints>3 && f.glow>0)
      assert.equal(count(both[0]),count(both[1]))
      assert.ok(walls[i].base<1 && walls[i].meta<1 && walls[i].emission<.004, 'same wall across the skyline ring')
    }
    assert.ok(s.streetNight.glow>s.streetDay.glow && s.streetZoom.glass>1800)
    assert.deepEqual(s.streetZoom,s.originalZoom,'zoom retains the original rooms and paint')
  })
