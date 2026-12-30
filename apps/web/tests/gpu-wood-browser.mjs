import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { createDeadwood } from '../src/sandbox/land/deadwood.ts'
import { emptySeat, grain } from '../src/sandbox/simulation/survey.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { bend } from '../src/sandbox/land/curve.ts'

// Seed 6 plants one snag at these nine survey knots. Submit its actual
// near mesh and its first distant trunk with the game's instance layout.
export async function exercise({ scene, engine, fragment, Matrix, RawTexture }) {
  const seat = { step: 4, ...emptySeat(9) }
  for (let k = 0; k < seat.cover.length; k += grain) {
    seat.cover[k+2] = 200
    seat.cover[k+5] = 255
    for (const c of [3,24,25,26]) seat.cover[k+c] = 64
  }
  const data = { seed: 6, theme: 'marsh', seat, sea: -3, axis: Float64Array.of(-4,0,4),
    vertices: new Float32Array(), biomes: new Float32Array() }
  const root = new TransformNode('Marsh', scene)
  const grit = RawTexture.CreateRGBATexture(Uint8Array.from({ length: 1024 }, (_,i) => i*47+27),16,16,scene,false)
  const exposure = RawTexture.CreateRGBATexture(Uint8Array.of(243,211,0,0),1,1,scene,false)
  const common = { defines: [bend(),'#define WOODLAND'], uniforms: ['world','worldViewProjection','cameraPosition',
    'climateAir','moisture','sun','viewDistance'], samplers: ['exposure','crownLight'] }
  const wood = finish(createDeadwood(root,data,common,grit,[],true))
  wood.update({ x: 0,y: 2,z: 0 })
  const near = scene.getMeshByName('Dead wood snag 3')
  const far = scene.getMeshByName('Distant dead wood')
  const [x,y,z,,,,,,extent,first] = near.getVertexBuffer('stand').getData()
  const { options, shaderPath } = wood.material
  const program = await fragment({
    name: 'Marsh wood', width: 144, height: 144, vertexShader: shaderPath.vertexSource, source: shaderPath.fragmentSource,
    attributeNames: options.attributes, defines: options.defines, shaderLanguage: options.shaderLanguage,
    samplers: options.samplers, uniforms: options.uniforms, outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
  })
  const rows = {}
  for (const [name,mesh] of [['bark',near],['trunk',far]]) {
    const attrs = Object.fromEntries(options.attributes.map(k => [k,mesh.getVertexBuffer(k)]))
    const size = extent * near.getVertexBuffer('stand').getData()[4]
    const k = 1.82/size
    const projection = Matrix.FromArray([k,0,0,0, 0,k,0,0, 0,0,0,0, -k*x,-k*y-.85,.5,1])
    for (const mode of ['side','rain','exchange','gone']) {
      const d = size/.001/(mode === 'exchange' ? 70 : mode === 'gone' ? 1 : name === 'bark' ? 1000 : 26)
      program.draw(effect => {
        engine.setState(false)
        engine.bindBuffers(attrs,mesh.geometry.getIndexBuffer(),effect)
        effect.setTexture('grit',grit)
        effect.setTexture('exposure',exposure)
        effect.setTexture('crownLight',exposure)
        effect.setMatrix('world',Matrix.Identity())
        effect.setMatrix('worldViewProjection',projection)
        effect.setFloat3('cameraPosition',x,y,z+d)
        effect.setFloat3('climateAir',.7,mode === 'rain' ? .82 : 0,1)
        effect.setFloat4('moisture',1,1,1,0)
        effect.setFloat('detailGrain',.001)
        effect.setFloat('woodPixel',.0008)
        effect.setFloat('woodFrame',first+12)
      },{clear:[0,0,0,0],indexCount:mesh.getTotalIndices()})
      if ((await program.read(0)).some(v=>v!==0)) throw Error('wood emitted light')
      const bytes = []
      for (const index of [1,2,3]) bytes.push((await program.read(index)).toBase64())
      rows[name+'.'+mode] = bytes
    }
  }
  program.dispose()
  wood.dispose()
  grit.dispose()
  exposure.dispose()
  root.dispose()
  return rows
}
