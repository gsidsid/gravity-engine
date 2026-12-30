import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { bed } from '../src/sandbox/berths/foundations.ts'
import { tiles } from '../src/sandbox/illumination/tiles.ts'
import { surveyAxis } from '../src/sandbox/land/footing.ts'
import { footings } from '../src/sandbox/land/footings.ts'
import { terrainInputs, vertexSource } from '../src/sandbox/land/surface.wgsl.ts'
import { corners, quads, top } from '../src/sandbox/land/tile.ts'
import { createTiles } from '../src/sandbox/land/tiles.ts'

// Cover four separately addressed packets. Include a surveyed plateau,
// different signed normals, moisture and height on each side of the seams.
function packet({ x, z }) {
  const k = 1 + (x + 1) * 2 + z + 1, height = k * 110
  const field = (v, T = Uint8Array) => T.from({length: 4 * corners}, (_, i) => v * k + i % 7)
  return {
    low: height, high: height, loss: { two: 8, four: 16, eight: 32 },
    heights: new Float32Array((quads + 1) ** 2).fill(height),
    normal: field(-24, Int8Array), climate: field(14), pasture: field(22), arid: field(34),
    earth: field(18), state: field(41), shape: field(11), burnt: field(55),
  }
}

// Keep the flight vertex stage. Read its outgoing fields directly so
// atmospheric haze, tone mapping and temporal reuse cannot hide mistakes.
const fragmentSource = terrainInputs + `
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let n = fragmentInputs.side.w;
  let y = fragmentInputs.site.y;
  let a = vec3f(.25 - .5 * n, y / 600., .3 + .4 * fragmentInputs.site.w);
  let b = fragmentInputs.green.gbr + fragmentInputs.dry.rga + fragmentInputs.soil.bga;
  let c = fragmentInputs.biome.xyw + fragmentInputs.lasting.yzw + fragmentInputs.fired.rgb;
  fragmentOutputs.color = vec4f(.5 * a + .08 * (b + c), 1.);
}
`

export async function compare({ canvas, engine, scene, FreeCamera, Vector3, ShaderLanguage, RawTexture }) {
  scene.clearColor.set(0,0,0,1)
  const eye = new Vector3(0, 90000, -10)
  const camera = scene.activeCamera = new FreeCamera('observer', eye, scene)
  camera.maxZ = 300000
  camera.minZ = 1000
  camera.setTarget(Vector3.Zero())
  const stream = tiles(scene, camera)
  const axis = surveyAxis(Float64Array.of(-32768,0,32768))
  const exp = RawTexture.CreateRGBATexture(Uint8Array.of(255,255,0,0),1,1,scene,false,false,1)
  const history = []
  const issue = GPURenderPassEncoder.prototype.drawIndexed
  GPURenderPassEncoder.prototype.drawIndexed = function (count, instances, start, base, first) {
    history.push([start, count, first || 0])
    return issue.call(this, count, instances, start, base, first)
  }
  async function run(direct, clipped) {
    const ledger = footings(scene, false, axis)
    const material = new ShaderMaterial('Mountain ecology',scene,{ vertexSource, fragmentSource },{
      shaderLanguage: ShaderLanguage.WGSL,
      attributes: ['position',
        'normal','climate','pasture','arid','earth','state','shape','burnt','farNormal','farPasture','farArid','farState',
      ],
      uniforms: ['world','worldViewProjection','cameraPosition','surveyGrid','aperture','tileAt','surfaceAt','eased'],
      samplers: ['terrain','exposure'],
      defines: ['#define TILED','#define SURVEY_AXIS', ...(direct ? ['#define TILE_STREAM'] : [])],
    })
    material.metadata = { tileStream: direct }
    material.backFaceCulling = false
    material.setTexture('terrain', ledger.texture).setTexture('exposure',exp)
    material.setVector3('surveyGrid',new Vector3(axis.x,axis.z,axis.extent))
    material.freeze()
    const root = new TransformNode('survey', scene), queue = []
    const cuts = clipped ? [bed(12000,16000,3000,3000,150)] : []
    const land = createTiles(scene,root,material,() => { throw Error('unexpected UV') }, k => queue.push(k), cuts, ledger)
    land.update(eye)
    for (const k of queue.filter(k => k.level === top)) land.receive(k,packet(k))
    land.update(eye)
    await scene.whenReadyAsync()
    async function frame() {
      history.length = 0
      engine.beginFrame()
      scene.render()
      const pixels = engine.readPixels(0,0,canvas.width,canvas.height)
      engine.endFrame()
      return { pixels: await pixels, draws: history.slice() }
    }
    await frame()
    const samples = [await frame()]
    // Turn away, exercise individual clipped draws and return to the grid.
    camera.setTarget(new Vector3(64000,0,35000))
    samples.push(await frame())
    camera.setTarget(Vector3.Zero())
    samples.push(await frame())
    // A projected interior grid can be coarser than the edge. Keep the
    // selected range even after a previous view used different diagonals.
    material.metadata.aperture = { x: 0, z: 0 }
    samples.push(await frame())
    // Another camera must take the ordinary draw path. The first view
    // coming back after it cannot inherit any of its state.
    const other = new FreeCamera('secondary', eye.clone(), scene)
    other.maxZ = camera.maxZ
    other.minZ = camera.minZ
    other.setTarget(Vector3.Zero())
    scene.activeCamera = other
    samples.push(await frame())
    scene.activeCamera = camera
    other.dispose()
    // A translated grid breaks a group without disturbing later ranges.
    const one = scene.meshes.filter(mesh => mesh.name.startsWith('Ground '))[1]
    one.position.x = 8000
    samples.push(await frame())
    one.position.x = 0
    samples.push(await frame())
    land.dispose()
    root.dispose()
    ledger.texture.dispose()
    material.dispose()
    return samples
  }
  try {
    const result = []
    for (const clipped of [false,true]) {
      const ref = await run(false, clipped)
      const trial = await run(true, clipped)
      for (let i = 0; i < ref.length; i++) {
        let peak = 0, sum = 0, lit = 0
        const a = ref[i].pixels, b = trial[i].pixels
        for (let j = 0; j < a.length; j++) if (j % 4 !== 3) {
          const d = Math.abs(a[j] - b[j])
          peak = Math.max(peak,d)
          sum += d
          if (b[j] > 0) lit++
        }
        result.push({ clipped, view: i, before: ref[i].draws, after: trial[i].draws,
          peak, mean: sum / (.75 * a.length), lit: lit / (.75 * a.length) })
      }
    }
    return result
  } finally {
    GPURenderPassEncoder.prototype.drawIndexed = issue
    stream.dispose()
    exp.dispose()
  }
}
