import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { finish } from '../src/sandbox/vessel/finish.ts'
import { surfaces } from '../src/sandbox/station/surfaces.ts'
import { captureHorizon } from '../src/sandbox/vessel/environment.ts'

// Feed real materials, attributes and ink maps into a small indexed patch.
// Include decals, ceramic, foil, glazing, lamps, a hot liner and the station
// rim. Switching probe ownership must leave all four targets unchanged.
export async function compare({ scene, engine, fragment, VertexBuffer, Vector3, Matrix, RawCubeTexture, Constants }) {
  const width = 96, height = 48
  const faces = Array.from({ length: 6 }, (_, i) => Uint8Array.of(45 * i, 80, 120, 255))
  const cube = new RawCubeTexture(scene, faces, 1, Constants.TEXTUREFORMAT_RGBA, 0, false, false, 1)
  const horizon = new ShaderMaterial('Horizon', scene, {}, {})
  const index = engine.createIndexBuffer([0, 1, 2, 0, 2, 3])
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  const rows = []
  for (const station of [false, true]) {
    const coat = station ? surfaces(scene) : finish(scene)
    const m = coat.material, far = m._textures.inkFar
    horizon.metadata = { land: far, sky: far }
    function update(active) {
      scene.metadata = { gravityRadiance: cube, gravityRadianceTarget: active ? 'vessel' : 'none' }
      captureHorizon(scene, new Vector3(0, -1.04, 0), new Vector3(.28, .35, -.9), 0, 0, 0)
      coat.update(12, .7, .5, .6)
    }
    update(false)
    const state = () => JSON.stringify(m.options)
    const before = state()
    const { attributes, uniforms, defines } = m.options
    const row = {
      station, attributes, textures: Object.keys(m._textures).sort(),
      pixels: width * height, decals: 0, lit: 0, finite: true, changed: [0, 0, 0, 0],
    }
    const { vertexSource, fragmentSource } = m.shaderPath
    const program = await fragment({
      name: m.name, width, height, source: fragmentSource, vertexShader: vertexSource,
      defines: defines.map(d => d.startsWith('#define ') ? d : '#define ' + d),
      attributeNames: attributes, uniforms, samplers: Object.keys(m._textures),
      outputs: ['rgba16float', 'rgba8unorm', 'rgba8unorm', 'rgba8unorm'],
    })
    const tags = new Set()
    for (const kind of [.2, .85, 1.2, 2, 3, 3.25, 4, 6, -.3, null]) {
      const x0 = station ? 8.88 : kind < 0 ? -11.8 : 7.6, z0 = station ? 40.34 : kind < 0 ? 4.55 : 2.3
      const info = {
        position: (x, y) => [x + x0, y * .5, z0],
        normal: () => [.12, .03, 1], color: () => [.73, .63, .55, .7], plate: () => [1.3, .4, 2],
        uv: (x, y) => station ? [.63 + x * .11, .63 + y * .11]
          : kind === null ? [.5 + x * .5, .0625 + y * .0625] : [-2.5 - x * .5, .5 + y * .5],
        uv2: () => [.41, kind ?? .1],
      }
      const buffers = {}
      for (const name of attributes) {
        const values = corners.flatMap(([x, y]) => info[name](x, y))
        buffers[name] = new VertexBuffer(engine, Float32Array.from(values), name, false, false, values.length / 4)
      }
      const vp = Matrix.Translation(-x0, 0, -z0).multiply(Matrix.Scaling(1, 2, 1))
      async function draw() {
        program.draw(e => {
          engine.bindBuffers(buffers, index, e)
          for (const name in m._textures) e.setTexture(name, m._textures[name])
          e.setMatrix('world', Matrix.Identity()).setMatrix('worldViewProjection', vp)
          e.setFloat3('cameraPosition', x0 + (station ? 8 : 0), 1, z0 + 2)
          e.setVector4('inkGrid', m._vectors4.inkGrid).setVector4('inkPlace', m._vectors4.inkPlace)
          e.setFloat('beacon', .5)
          if (station) {
            e.setVector3('key', m._vectors3.key).setColor3('keyTint', m._colors3.keyTint)
            e.setVector3('earthCenter', m._vectors3.earthCenter).setVector3('daylight', m._vectors3.daylight)
            e.setVector4('earthFrame', m._vectors4.earthFrame)
          } else e.setFloat('hullReveal', 1).setFloat('power', .7).setFloat('linerHeat', .6)
        }, { clear: [0, 0, 0, 0] })
        const targets = []
        for (let i = 0; i < 4; i++) targets.push(await program.read(i))
        return targets
      }
      update(false)
      const old = await draw()
      update(true)
      const next = await draw()
      for (let i = 0; i < 4; i++) for (let j = 0; j < old[i].length; j++) {
        if (!Number.isFinite(next[i][j])) row.finite = false
        if (old[i][j] !== next[i][j]) row.changed[i]++
      }
      for (let i = 0; i < next[3].length; i += 4) {
        if (next[0][i] > 0) row.lit++
        const code = next[3][i + 3]
        if (code) {
          tags.add(code)
          if (kind === null) row.decals++
        } else if (kind !== null) throw Error('Missing surface for ' + kind)
      }
      for (const b of Object.values(buffers)) b.dispose()
    }
    row.tags = [...tags].sort((a, b) => a - b)
    row.probeStable = before === state()
    rows.push(row)
    program.dispose()
    coat.dispose()
  }
  engine._releaseBuffer(index)
  horizon.dispose()
  cube.dispose()
  return rows
}
