// node tests/gpu-effluent.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu')) test('roof condensate survives zoom, clock wrap and reactivation on the native translucent pass', async t => {
  const report = await withGPU(async () => {
    const { stage } = await import('/tests/gpu-flight-overlay.mjs')
    const { discharges } = await import('/src/sandbox/citykit/effluent/index.ts')
    const { scene, Vector3, Matrix, Constants } = window.fixture
    const { root, shot, finish } = stage(window.fixture)
    const entry = { share: 1 }
    const valves = discharges(root, { visible: () => true }, 'ice', entry)
    const pose = Matrix.Identity().m
    const sun = new Vector3(.3,.9,.1)
    const air = { precipitation: .16, humidity: .82, cloud: .74, visibility_m: 4800, temperature: 260 }
    const lens = [0,4,24]
    function place(eye) {
      valves.begin(new Vector3(...eye))
      valves.offer([[0,0,0,1.86,2]], pose, 0)
      valves.publish()
    }
    place(lens)
    const mesh = scene.getMeshByName('City • roof exhaust')
    const mat = mesh.material
    if (!mat.disableDepthWrite || mat.backFaceCulling || mat.alphaMode !== Constants.ALPHA_COMBINE ||
        !mesh.metadata.skipRadiance || mesh.thinInstanceCount !== 1) throw Error('Incorrect return-air pass')
    async function draw(name, time = 0, eye = lens, fov = .8, wind = 0) {
      valves.update(time, sun, [wind,0,0], air)
      await shot(name, mesh, eye, [0,4,0], fov)
    }
    await draw('cold')
    await draw('wrap', 2048)
    await draw('wind', 0, lens, .8, 9)
    await draw('inside', 0, [0,4,.5])
    await draw('wide', 0, [0,4,150])
    mat.setFloat('outputHeight', 8192)
    await shot('full', mesh, [0,4,150], [0,4,0])
    await draw('zoom', 0, [0,4,150], .18)
    sun.y = -.5
    await draw('night')
    sun.y = .9
    entry.share = 0
    await draw('hidden')
    entry.share = 1
    place([0,4,990])
    if (mesh.isEnabled()) throw Error('An empty valve list still draws')
    place(lens)
    await draw('restored')
    valves.dispose()
    const kiln = discharges(root, { visible: () => true }, 'badlands')
    kiln.begin(new Vector3(...lens))
    kiln.offer([[0,0,0,1.86,2]], pose, 0)
    kiln.publish()
    const flue = scene.getMeshByName('City • roof exhaust')
    for (const [name, precipitation] of [['dry', 0], ['rain', 1]]) {
      kiln.update(0, sun, [0,0,0], { ...air, temperature: 304, precipitation })
      await shot(name, flue, lens, [0,4,0])
    }
    kiln.dispose()
    const rows = finish()
    return {
      same: rows.cold.data === rows.wrap.data && rows.cold.data === rows.restored.data,
      deflected: rows.cold.data !== rows.wind.data,
      signals: Object.fromEntries(Object.entries(rows).map(([key,{ pixels, power }]) => [key, { pixels, power }])),
    }
  })
  t.diagnostic(JSON.stringify(report.signals))
  assert.ok(report.same && report.deflected)
  for (const [key, { pixels, power }] of Object.entries(report.signals)) {
    if (key === 'hidden') assert.equal(pixels, 0)
    else assert(pixels > 0 && Number.isFinite(power) && power > 0, key)
  }
  const { zoom, wide, full, dry, rain, night, cold } = report.signals
  assert(zoom.pixels > wide.pixels)
  assert(cold.power > night.power && dry.power > rain.power)
  assert(Math.abs(wide.power / full.power - 1) < .1, 'visible plume energy at distance')
})
