import assert from 'node:assert/strict'
import { withGPUPage } from './gpu-fixture.mjs'
import test from 'node:test'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { packWaves, swellCount } from '../src/sandbox/ocean/waves.ts'

// Hold one place in the water while the ship flies across it. One positive
// train at a time lets us recover its phase from height and slope even where
// the amplitude changes in a group of far-off crests.
function* crossings() {
  const point = [372, -247]
  for (let i = 0; i < swellCount; i++) {
    const east = Math.cos(i), south = Math.sin(i), wavelength = 126.2 * .79 ** i
    const k = 2 * Math.PI / wavelength, initial = .42 + .72 * i
    const waves = Array.from({ length: swellCount }, (_, j) =>
      [east, south, j === i ? .1 : 0, wavelength, initial])
    for (const distance of [482, 417, 281, 200, 142, 69, 61, 57, 34, 11, 0, -95, -232, -427]) {
      const p = [.8 * distance, .6 * distance]
      const offset = [point[0] - p[0], point[1] - p[1]]
      const time = 50 + (482 - distance) / 535
      const phase = k * (east * point[0] + south * point[1]) - Math.sqrt(9.81 * k) * time + initial
      const packed = []
      packWaves(packed, { offset, time, waves })
      yield { i, distance, k, p, offset, packed, phase }
    }
  }
}

test('each swell carries the clock of a fixed chart point through the approach', () => {
  for (const { i, p, packed, phase } of crossings()) {
    const [x, z, , origin] = new Float32Array(packed.slice(i * 4, i * 4 + 4))
    const shown = x * p[0] + z * p[1] + origin
    assert.ok(Math.hypot(Math.cos(shown) - Math.cos(phase), Math.sin(shown) - Math.sin(phase)) < 1e-4)
  }
})

// GRAVITY_BROWSER=chromium node tests/ocean-grazing.test.mjs --gpu
if (process.argv.includes('--gpu'))
  test('the actual ocean mesh and reflected slope follow the solver through near and distant water', async t => {
    await withGPUPage(async page => {
      const cases = [...crossings()]
      const { samples, heights } = await page.evaluate(async cases => {
        const { engine, scene, fragment, Matrix, VertexBuffer, RawTexture, Constants } = window.fixture
        const { vertexSource, swell } = await import('/src/sandbox/ocean/swell.wgsl.ts')
        const samplers = ['long_', 'middle_', 'fine_', 'pattern', 'coast', 'washMap', 'terrain', 'shelf', 'shallows']
        // Preserve the exact flight vertex shader and its XYZ input. The
        // receiver matrix projects a single chart point to the pixel centre.
        const position = new VertexBuffer(engine, new Float32Array(3), 'position', true, false, 3)
        const source = swell + `
          uniform at: vec2f;
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let wave = swell(uniforms.at,swayed(uniforms.at,0.));
            fragmentOutputs.color = vec4f(wave.height,wave.slope,input.location.y);
          }`
        const fx = await fragment({
          name: 'Swell and contact', vertexShader: vertexSource, source, samplers,
          shaderLanguage: window.fixture.ShaderLanguage.WGSL, outputs: ['rgba32float'],
          uniforms: ['curvature', 'at', 'world', 'worldViewProjection', 'swells', 'shoreOrigin', 'impact', 'surf', 'seaState'],
        })
        const pixel = value => RawTexture.CreateRGBATexture(new Uint8Array([128, 128, value, 0]), 1, 1, scene,
          false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE)
        const calm = pixel(128), crest = pixel(129)
        const world = Matrix.Identity(), receiver = Matrix.FromArray([...Array(15).fill(0), 1])
        async function draw(p, packed, offset, clearance, hit = 0) {
          const wind = clearance !== undefined
          position.updateDirectly(Float32Array.of(p[0], 0, p[1]), 0)
          fx.draw(e => {
            engine.bindBuffers({ position }, null, e)
            e.setFloat('curvature',5e-7).setMatrix('world', world).setMatrix('worldViewProjection', receiver)
            e.setFloat2('at', ...p).setFloat2('shoreOrigin', ...offset).setArray4('swells', packed)
            e.setFloat4('surf', 8, wind ? 1 : .2, 9.81, 4.5)
            e.setFloat4('seaState', 0, 0, wind ? 25 : 0, 0).setFloat4('impact', .3, hit, 2, clearance ?? 0)
            for (const name of samplers) e.setTexture(name, wind && name === 'long_' ? crest : calm)
          }, { points: 1, clear: [0, 0, 0, 0] })
          return [...await fx.read()]
        }
        const samples = []
        for (const { offset, p, packed } of cases) samples.push(await draw(p, packed, offset))
        // Worst case for solver clearance. All sixteen crests align, giving
        // two metres of lift. Isolate the long wind sea with a nonzero texel.
        const waves = Array.from({ length: 16 }, () => [0, .2, .125, Math.PI/2]).flat()
        const heights = []
        for (const radius of [0, 12, 14, 21, 42, 55, 70, 91]) {
          const height = async (clearance, hit = 0) => {
            const [swell, , , mesh] = await draw([radius, 0], waves, [0, 0], clearance, hit)
            return mesh - swell
          }
          heights.push({
            radius, water: await height(0), contact: await height(17), margin: await height(18),
            quarter: await height(28), half: await height(38), full: await height(58), above: await height(80),
            latched: await height(0, 1), latchedAbove: await height(80, 1),
          })
        }
        position.dispose()
        calm.dispose()
        crest.dispose()
        fx.dispose()
        return { samples, heights }
      }, cases)
      const errors = []
      for (const [n, [h, dx, dz, mesh]] of samples.entries()) {
        const { i, distance, k, phase } = cases[n]
        const gradient = (dx * Math.cos(i) + dz * Math.sin(i)) / k
        const amplitude = Math.hypot(h, gradient)
        const label = `wave ${i} at ${distance} m`
        assert.ok(amplitude > .003, label)
        assert.ok(Math.hypot(h / amplitude - Math.sin(phase), gradient / amplitude - Math.cos(phase)) < .001, label)
        const t = Math.min(1, Math.max(0, (k * (.031 * Math.abs(distance) + .22) - 1.7) / (3.14 - 1.7)))
        const expected = h * (1 - t * t * (3 - 2 * t)), delta = Math.abs(mesh - expected)
        if (!(delta < .0001)) errors.push({ label, delta, mesh, expected, h })
      }
      if (errors.length) t.diagnostic('Mesh heights at contact ' +
        JSON.stringify(samples.filter((_, i) => cases[i].distance === 0).map(([h, , , mesh]) => [h, mesh])))
      assert.equal(errors.length, 0, JSON.stringify(errors.sort((a, b) => b.delta - a.delta).slice(0, 8)))
      await t.test('long crests pass under a flying ship but stay clear of the entire solver contact envelope', () => {
        for (const h of heights) {
          const t = Math.min(1, Math.max(0, (h.radius - 14) / 56))
          assert.ok(h.full > .01)
          assert.ok(Math.abs(h.water - h.full * t * t * (3 - 2 * t)) < .0001)
          assert.equal(h.contact, h.water)
          assert.equal(h.margin, h.water)
          assert.equal(h.latched, h.latchedAbove)
          assert.ok(Math.abs(h.quarter - h.water - .15625 * (h.full - h.water)) < .0001)
          assert.ok(Math.abs(h.half - .5 * (h.water + h.full)) < .0001)
          assert.equal(h.above, h.full)
        }
      })
      await t.test('every skipped corner belongs only to triangles wholly beyond a common clip plane', async () => {
        const views = [
          // Eye height, azimuth, downward tilt, roll, vertical field of view
          [133, 3.28, .21, 0, .8], [0, -1, .01, 1.2, .8], [-4, 1.1, -.38, 0, .8],
          [15, 1.4, .7, -.9, 1.47], [80, 2.4, -.57, .37, .2], [2100, 2, .05, 0, .8],
        ].map(([height, yaw, tilt, roll, fov]) => {
          const world = Matrix.Translation(0, -height, 0)
          const aim = new Vector3(Math.cos(yaw), -Math.tan(tilt), Math.sin(yaw))
          const view = Matrix.LookAtRH(Vector3.Zero(), aim, Vector3.Up()).multiply(Matrix.RotationZ(roll))
          const projection = Matrix.PerspectiveFovRH(fov, 16 / 9, .3, 100000, true)
          return [Array.from(world.m), Array.from(world.multiply(view).multiply(projection).m)]
        })
        const result = await page.evaluate(async views => {
          const { engine, scene, fragment, Matrix, VertexBuffer, RawTexture, Constants } = window.fixture
          const { oceanMesh } = await import('/src/sandbox/ocean/swell.wgsl.ts')
          const { oceanGrid } = await import('/src/sandbox/ocean/sheet.ts')
          const { positions, indices } = oceanGrid()
          const count = positions.length / 3, width = 256, height = Math.ceil(count / width)
          // Render one point to each pair of RGBA32F texels. Capture both
          // clip positions, with vertex ID and skip flag in the unused z's.
          const vertexShader = oceanMesh + `
            varying coarse: vec4f;
            varying displaced: vec4f;
            @vertex
            fn main(input: VertexInputs) -> FragmentInputs {
              let plane = input.position.xz;
              let r = length(plane);
              let clip = uniforms.worldViewProjection;
              let start = clip*vec4f(input.position,1.);
              let skip = outOfView(plane,r,start);
              let end = clip*vec4f(bentPoint(displace(plane,r)),1.);
              let id = input.vertexIndex;
              vertexOutputs.coarse = vec4f(start.xy,select(0.,1.,skip),start.w);
              vertexOutputs.displaced = vec4f(end.xy,f32(id),end.w);
              let pixel = vec2f(vec2u(id%${width}u,id/${width}u))+.5;
              vertexOutputs.position = vec4f(pixel/vec2f(${width}.,${height}.)*2.-1.,0.,1.);
            }`
          const source = `
            varying coarse: vec4f;
            varying displaced: vec4f;
            @fragment
            fn main(input: FragmentInputs) -> FragmentOutputs {
              fragmentOutputs.fragData0 = input.displaced;
              fragmentOutputs.fragData1 = input.coarse;
            }`
          const samplers = ['long_', 'middle_', 'fine_', 'coast', 'washMap', 'terrain', 'shelf', 'shallows']
          const fx = await fragment({
            name: 'Ocean clip capture', vertexShader, source, samplers, width, height,
            outputs: ['rgba32float', 'rgba32float'], shaderLanguage: window.fixture.ShaderLanguage.WGSL,
            uniforms: ['curvature', 'world', 'worldViewProjection', 'swells', 'surf', 'seaState', 'impact'],
          })
          const position = new VertexBuffer(engine, positions, 'position', false, false, 3)
          const water = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene,
            false, false, Constants.TEXTURE_NEAREST_SAMPLINGMODE)
          const waves = Array.from({ length: 16 }, (_, i) => [.18 * Math.cos(i), .18 * Math.sin(i), .2, .3 * i]).flat()
          const planes = (data, i) => (data[i] < -data[i+3] ? 1 : 0) | (data[i] > data[i+3] ? 2 : 0)
            | (data[i+1] < -data[i+3] ? 4 : 0) | (data[i+1] > data[i+3] ? 8 : 0)
          let checks = 0
          for (const [world, clip] of views) {
            fx.draw(e => {
              engine.bindBuffers({ position }, null, e)
              for (const name of samplers) e.setTexture(name, water)
              e.setArray4('swells', waves).setFloat4('surf', 8, 1.6, 9.81, 4.5).setFloat4('seaState', 11, 0, 21, 0)
              e.setFloat4('impact', 0, 0, 0, Math.max(0, -world[13]))
              e.setFloat('curvature',5e-7).setMatrix('world', Matrix.FromArray(world)).setMatrix('worldViewProjection', Matrix.FromArray(clip))
            }, { points: count, clear: [-1, -1, -1, -1] })
            const end = await fx.read(0), start = await fx.read(1)
            const mask = new Uint8Array(count)
            for (let i = 0; i < count; i++) {
              const p = i * 4
              if (end[p+2] !== i || ![0, 1].includes(start[p+2])) throw Error('Missing wave vertex ' + i)
              mask[i] = planes(end, p) & (start[p+2] ? planes(start, p) : 15)
            }
            for (let k = 0; k < indices.length; k += 3) {
              const a = indices[k], b = indices[k+1], c = indices[k+2]
              if (!(start[4*a+2] || start[4*b+2] || start[4*c+2])) continue
              if (!(mask[a] & mask[b] & mask[c])) throw Error('Partly visible triangle ' + k / 3)
              checks++
            }
          }
          fx.dispose()
          position.dispose()
          water.dispose()
          return checks
        }, views)
        assert.ok(result > 100000, result + ' triangles checked')
      })
    })
  })
