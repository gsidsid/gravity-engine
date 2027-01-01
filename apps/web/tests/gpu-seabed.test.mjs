// node tests/gpu-seabed.test.mjs --gpu
import assert from 'node:assert/strict'
import test from 'node:test'
import { withGPU } from './gpu-fixture.mjs'

if (process.argv.includes('--gpu'))
  test('the float shelf can render before and after the shallow survey arrives on a core device', async () => {
    const samples = await withGPU(async () => {
      const { open } = await import('/tests/gpu-fixture-browser.mjs')
      const { seabedSource } = await import('/src/sandbox/ocean/bathymetry.ts')
      const request = GPUAdapter.prototype.requestDevice
      GPUAdapter.prototype.requestDevice = function (options) {
        return request.call(this, { ...options, requiredFeatures: [], requiredLimits: {} })
      }
      let fixture
      try {
        fixture = await open({ flight: true, width: 4, height: 4 })
      } finally {
        GPUAdapter.prototype.requestDevice = request
      }
      const { scene, fragment, RawTexture, Constants, device } = fixture
      if (device.features.has('float32-filterable')) throw Error('Expected unfilterable float32')
      const chart = h => {
        const cells = new Float32Array(4 * 2 * 2050)
        cells.set([h, h + 2, h + 4, h + 8])
        for (let i = 0; i < 4096; i++) {
          const a = i / 4096, b = (i + 1) / 4096
          cells.set([a, b, a, b], (4 + i) * 4)
        }
        return RawTexture.CreateRGBATexture(cells, 2, 2050, scene, false, false,
          Constants.TEXTURE_NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
      }
      const shelf = chart(10), detail = chart(110)
      const empty = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false, false)
      const fx = await fragment({
        width: 4, height: 4, outputs: ['rgba32float'],
        uniforms: ['shelfBox', 'shallowsBox', 'shoreOrigin'], samplers: ['shelf', 'shallows'],
        shaderLanguage: fixture.ShaderLanguage.WGSL,
        vertexShader: `
          attribute position: vec2f;
          @vertex
          fn main(input: VertexInputs) -> FragmentInputs {
            vertexOutputs.position = vec4f(input.position,0.,1.);
          }`,
        source: seabedSource + `
          @fragment
          fn main(input: FragmentInputs) -> FragmentOutputs {
            let uv = input.position.xy / 4.;
            let p = uv+uniforms.shoreOrigin;
            var depth = depthHere(shelf,p,uniforms.shelfBox);
            let box = uniforms.shallowsBox;
            let rim = edgeDistance(p,box);
            if (box.w>0. && rim>0.) {
              depth = mix(depth,depthHere(shallows,p,box),smoothstep(0.,.09,rim));
            }
            fragmentOutputs.color = vec4f(uv,depth,1.);
          }`,
      })
      const values = []
      for (const map of [empty, detail, empty]) {
        fx.draw(e => {
          e.setTexture('shelf', shelf)
          e.setTexture('shallows', map)
          e.setFloat2('shoreOrigin', 0, 0)
          e.setFloat4('shelfBox', 0, 0, 1, 2)
          e.setFloat4('shallowsBox', 0, 0, 1, map === empty ? 0 : 2)
        })
        values.push([...await fx.read()])
      }
      fx.dispose()
      await fixture.finish()
      return values
    }, undefined, { autoOpen: false })
    assert.equal(samples.length, 3)
    for (const [index, row] of samples.entries()) {
      assert.equal(row.length, 64)
      const locations = new Set()
      for (let i = 0; i < row.length; i += 4) {
        const [u, v, depth, alpha] = row.slice(i, i + 4)
        locations.add([u, v].join())
        assert.equal(alpha, 1)
        assert.equal(depth, (index === 1 ? 110 : 10) + 2 * u + 4 * v + 2 * Math.max(0, u + v - 1))
      }
      assert.equal(locations.size, 16)
    }
    assert.deepEqual(samples[2], samples[0])
  })

if (process.argv.includes('--gpu'))
  test('every inverse chart address and deferred depth match through tile and contact changes', async () => {
    const rows = await withGPU(async () => {
      const { compare } = await import('/tests/gpu-seabed-browser.mjs')
      return compare(window.fixture)
    }, undefined, {width:64,height:64})
    assert.deepEqual(rows, [
      [0,0,6,4,6,12,6],
      [0,0,6,4,6,12,9],
      [0,0,6,4,6,12,7.5],
      [0,0,53,53,6,12,53],
    ])
  })
