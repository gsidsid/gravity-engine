// GRAVITY_BROWSER=chromium node tests/flight-observer.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { observeFlightGPU } from '../scripts/flight-observer.mjs'
import { withGPUPage } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('production observers decode WebGPU berth uniforms and count submitted port commands', async () => {
    const evidence = await withGPUPage(async page => {
      await page.evaluate(() => {
        window.berthProbe = { started: true, poses: [], samples: [] }
        window.portDraws = { ports: 0, daylight: 0, issued: 0, linked: 0 }
        const createModule = GPUDevice.prototype.createShaderModule
        GPUDevice.prototype.createShaderModule = function (input) {
          if (input.code.includes('room')) window.berthProbe.layout = input.code
            .split('\n').filter(line => /alias |struct |uniform|@binding|\w+\s*:/.test(line)).slice(0, 35)
          return createModule.call(this, input)
        }
        window.berthPoses = value => window.berthProbe.poses.push(value[12])
        window.berthDraw = fields => window.berthProbe.samples.push({
          room: fields.room && [...fields.room], inside: fields.inside?.[0], jets: fields.jets && [...fields.jets],
          warning: fields.warning && [...fields.warning],
        })
      })
      await page.evaluate(observeFlightGPU, true)
      await page.evaluate(observeFlightGPU, false)
      return page.evaluate(async () => {
        const { device, fragment, Matrix, scene, RawTexture, Constants, Texture } = window.fixture
        const vertex = device.createBuffer({ size: 64, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST })
        const models = new Float32Array(64)
        models[16 + 12] = 73
        device.queue.writeBuffer(vertex, 0, models.subarray(8), 8, 16)
        vertex.destroy()
        const map = new RawTexture(new Uint8Array([255, 255, 255, 255]), 1, 1,
          Constants.TEXTUREFORMAT_RGBA, scene, false, false, Texture.NEAREST_SAMPLINGMODE)
        const fx = await fragment({
          name: 'Submitted site', width: 2, height: 2,
          uniforms: ['toSite', 'room', 'inside', 'jets', 'warning'], samplers: ['citySurvey'],
          vertexShader: `attribute position: vec2f;
            varying portFace: vec2f;
            @vertex
            fn main(input: VertexInputs) -> FragmentInputs {
              vertexOutputs.portFace = input.position * .5 + .5;
              vertexOutputs.position = vec4f(input.position, 0., 1.);
            }`,
          source: `varying portFace: vec2f;
            uniform toSite: mat4x4f;
            uniform room: vec4f;
            uniform inside: f32;
            uniform jets: vec3f;
            uniform warning: array<vec4f,4>;
            var citySurvey: texture_2d<f32>;
            var citySurveySampler: sampler;
            @fragment
            fn main(input: FragmentInputs) -> FragmentOutputs {
              let tint = vec4f(uniforms.room.x, uniforms.inside, uniforms.jets.z, uniforms.warning[3].w);
              fragmentOutputs.color = uniforms.toSite * tint * textureSample(citySurvey, citySurveySampler, input.portFace);
            }`,
        })
        const warning = Array.from({ length: 16 }, (_, k) => k / 16)
        for (const n of [.25, .75]) {
          fx.draw(e => {
            e.setMatrix('toSite', Matrix.Identity())
            e.setFloat4('room', n, 2, 3, 4)
            e.setFloat('inside', .5)
            e.setFloat3('jets', 4, 5, .25)
            e.setArray4('warning', warning)
            e.setTexture('citySurvey', map)
          })
          const out = await fx.read()
          if (Math.abs(out[0] - n * 255) > 1) throw Error('Incorrect WebGPU fixture output')
        }
        fx.dispose()
        map.dispose()
        return { ...window.berthProbe, ...window.portDraws }
      })
    })
    assert.ok(evidence.poses.includes(73))
    assert.equal(evidence.daylight, 2)
    assert.ok(evidence.linked > 0)
    assert.equal(evidence.samples.length, 2, JSON.stringify(evidence.layout))
    for (let i = 0; i < 2; i++) {
      const fields = evidence.samples[i]
      assert.deepEqual(fields.room, [i ? .75 : .25, 2, 3, 4])
      assert.equal(fields.inside, .5)
      assert.deepEqual(fields.jets, [4, 5, .25])
      assert.deepEqual(fields.warning, Array.from({ length: 16 }, (_, k) => k / 16))
    }
  })
