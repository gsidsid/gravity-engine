import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

// Moving craft need all four attachments and both model orientations, even
// when the selected gameplay test city has no active aircraft.
if (process.argv.includes('--gpu'))
  test('lift craft retain livery, registration, canopy, lights and fan motion', async () => {
    const stats = await withGPU(async () => {
      const { engine, scene, Matrix, RawTexture2DArray, VertexBuffer, ShaderLanguage, fragment } =
        window.fixture
      const { craft, craftAttributes, craftUniforms, craftSamplers, dress, plates, stencils } =
        await import('../src/sandbox/light/craft.ts')
      const width = 128,
        height = 96
      const fx = await fragment({
        width,
        height,
        attributeNames: craftAttributes,
        uniforms: craftUniforms,
        samplers: craftSamplers,
        source: craft.fragmentSource,
        vertexShader: craft.vertexSource,
        shaderLanguage: ShaderLanguage.WGSL,
        outputs: ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'],
      })
      const look = dress('ice', 'ferry', 7, 0)
      const marks = stencils(scene, 'ice', [{ fleet: 'ferry', seed: 7 }])
      const map = (bytes) =>
        RawTexture2DArray.CreateRGBATexture(
          new Uint8Array([...bytes, ...bytes, ...bytes]),
          1,
          1,
          3,
          scene,
          false,
          false,
        )
      const grain = map([128, 128, 128, 128]),
        finish = map([128, 128, 100, 0])
      const index = engine.createIndexBuffer([0, 1, 2, 0, 2, 3])
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]
      const field = (name, size, values) =>
        new VertexBuffer(engine, Float32Array.from(corners.flatMap(values)), name, false, false, size)
      const [x, z, r] = look.fans
      const draw = async (
        kind,
        { seconds = 0, fan = false, plate = plates.ferry, body = 17, turn = 0 } = {},
      ) => {
        const buffers = {
          position: field('position', 3, ([u, v]) =>
            fan ? [u + x, 0.37 + 0.225 * r, v + z] : [u, v, 0.5],
          ),
          normal: field('normal', 3, () => (fan ? [0, 1, 0] : [0, 0, 1])),
          uv: field('uv', 2, ([u, v]) => [-2.5 - 0.5 * u, 0.5 + 0.5 * v]),
          uv2: field('uv2', 2, () => [0.4, kind]),
          color: field('color', 4, () => [0.63, 0.47, 0.18, 0.74]),
        }
        fx.draw(
          (e) => {
            engine.setState(false)
            engine.bindBuffers(buffers, index, e)
            const top = Matrix.FromValues(1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, -x, -z, 0.5, 1)
            e.setMatrix('worldViewProjection', fan ? top : Matrix.Identity())
            e.setMatrix('world', Matrix.RotationY(turn))
            e.setFloat('body', body)
              .setFloat('seconds', seconds)
              .setFloat('size', 1)
              .setFloat('serial', 0)
              .setFloat('rows', 1)
            e.setFloat3('plate', ...plate).setFloat4('wear', ...look.wear)
            e.setFloatArray3('coats', look.coats).setFloatArray3('fans', look.fans)
            e.setFloat4('inkGrid', ...marks.grid).setFloat4('inkPlace', ...marks.place)
            e.setTexture('inkMap', marks.map)
            e.setTexture('inkFar', marks.small)
            e.setTexture('grainMap', grain)
            e.setTexture('finishMap', finish)
          },
          { clear: [0, 0, 0, 0], indexCount: 6 },
        )
        const [glow, normal, base, material] = await Promise.all([0, 1, 2, 3].map((i) => fx.read(i)))
        for (const b of Object.values(buffers)) b.dispose()
        if (!glow.every(Number.isFinite)) throw Error('Non-finite craft light')
        const code = 8 * body + (kind > 2.9 && kind <= 3.8 ? 2 : 1)
        for (let i = 0; i < material.length; i += 4)
          if (material[i + 3] !== code || material[i + 1] !== 255)
            throw Error('Invalid lift craft body or sunlight')
        return { glow, normal, base, material }
      }
      const hull = await draw(0.166)
      const blank = await draw(0.166, { plate: [20, 0, 0.8] })
      const stripe = await draw(0.086)
      const metal = await draw(0.92)
      const canopy = await draw(3)
      const yawed = await draw(3, { body: 24, turn: 1 })
      const lit = await draw(7)
      const dim = await draw(7, { seconds: 0.6 })
      const fan = await draw(0.9, { fan: true })
      const spinning = await draw(0.9, { fan: true, seconds: 0.05 })
      const lift = await draw(8, { fan: true })
      const diff = (a, b) => a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / a.length
      const mean = (a, k) => a.reduce((sum, c, i) => sum + (i % 4 === k ? c : 0), 0) / (a.length / 4)
      fx.dispose()
      return {
        print: diff(hull.base, blank.base),
        coat: diff(hull.base, stripe.base),
        steel: mean(metal.material, 0),
        glass: mean(canopy.base, 3),
        turn: diff(canopy.normal, yawed.normal),
        light: diff(lit.glow, dim.glow),
        motion: diff(fan.base, spinning.base),
        lift: mean(lift.glow, 2),
      }
    })
    assert.ok(stats.print > 1 && stats.coat > 10, JSON.stringify(stats))
    assert.ok(
      stats.steel > 150 && stats.glass > 5 && stats.glass < 25 && stats.turn > 10,
      JSON.stringify(stats),
    )
    assert.ok(stats.light > 0.25 && stats.motion > 0.5 && stats.lift > 0.5, JSON.stringify(stats))
  })
