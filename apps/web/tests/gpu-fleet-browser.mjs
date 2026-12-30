import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js'
import { Wear, width } from '../src/fleet/wear.ts'
import { stage } from './gpu-flight-overlay.mjs'

export async function hull(fixture) {
  const { scene, ShaderLanguage, Vector3, RawTexture, Constants, Matrix } = fixture
  const { shot, root, finish } = stage(fixture)
  const light = new HemisphericLight('Sky', new Vector3(0,1,1), scene)
  const material = new PBRMaterial('Fleet hull', scene)
  if (material.shaderLanguage !== ShaderLanguage.WGSL) throw Error('The fleet hull needs native WGSL')
  material.metallic = .12
  material.roughness = .48
  material.backFaceCulling = false
  const plugin = new Wear(material)
  const n = width(1)
  const data = new Float32Array(n*4*3)
  data.set([0,0,0,1],0)
  data.set([.34,.19,.9,1,0,0,0,.44,0,0,1,.88],4*n)
  const rows = RawTexture.CreateRGBATexture(data,n,3,scene,false,false,Constants.TEXTURE_NEAREST_SAMPLINGMODE,Constants.TEXTURETYPE_FLOAT)
  plugin.rows = rows
  const mesh = new Mesh('Test hull',scene)
  mesh.parent = root
  mesh.setVerticesData('position',Float32Array.of(-1,-1,0,1,-1,0,1,1,0,-1,1,0))
  mesh.setVerticesData('normal',Float32Array.of(0,0,1,0,0,1,0,0,1,0,0,1))
  mesh.setVerticesData('wearPart',Float32Array.of(0,.1,-1,.2,0,.15,-1,.2,0,.15,1,.2,0,.1,1,.2),false,4)
  mesh.setIndices([0,1,2,0,2,3])
  mesh.material = material
  mesh.thinInstanceSetBuffer('matrix',new Float32Array(Matrix.Identity().m),16,false)
  const number = new Float32Array(1)
  mesh.thinInstanceSetBuffer('wearRow',number,1,false)
  mesh.thinInstanceCount = 1
  // PBR compiles against the live submesh's lighting and instance layout.
  // Its first readiness call can start asynchronous texture preparation.
  material.allowShaderHotSwapping = false
  await scene.whenReadyAsync(true)
  while (!material.isReadyForSubMesh(mesh,mesh.subMeshes[0],true))
    await new Promise(resolve => requestAnimationFrame(resolve))
  for (const [row,name] of ['intact','hot','missing'].entries()) {
    number[0] = row
    mesh.thinInstanceBufferUpdated('wearRow')
    await shot(name,mesh,[0,0,4])
  }
  const result = finish()
  rows.dispose()
  material.dispose()
  light.dispose()
  return Object.fromEntries(Object.entries(result).map(([key, { power, pixels }]) => [key,{ power, pixels }]))
}

export async function sky(fixture) {
  const { fleetSky } = await import('./fleet/sky.ts')
  const { scene } = fixture
  const { shot, finish } = stage(fixture)
  const dome = fleetSky(scene)
  await shot('planet',dome,[0,0,0],[-.15,-1,-.35])
  await shot('shifted',dome,[48,32,-16],[47.85,31,-16.35])
  await shot('space',dome,[0,0,0],[0,1,.4])
  const frames = finish()
  return Object.fromEntries(Object.entries(frames).map(([name, row]) => {
    const bytes = Uint8Array.from(atob(row.data),c => c.charCodeAt(0))
    const pixels = new Float32Array(bytes.buffer)
    let sum = 0, peak = 0
    for (let i=0; i<pixels.length; i+=4) {
      sum += pixels[i+1]
      peak = Math.max(peak,pixels[i+1])
    }
    return [name, { sum, peak }]
  }))
}
