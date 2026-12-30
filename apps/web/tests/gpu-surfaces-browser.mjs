import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { surfaceMaterial, surfaceTarget } from '../src/gpu/surfaces.ts'

export async function exercise({ engine, scene, FreeCamera, Vector3, read }) {
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, -2), scene)
  const target = engine.createMultipleRenderTarget({ width: 4, height: 4 }, {
    textureCount: 4, types: [0, 0, 0, 0], formats: [5, 5, 5, 5],
    samplingModes: [1, 1, 1, 1], generateDepthBuffer: true, generateMipMaps: false,
  }, true)
  const masks = surfaceTarget(engine, target)
  async function prepare(writer) {
    const mesh = new Mesh('test triangle', scene)
    mesh.setVerticesData('position', [-1,-1,0, 3,-1,0, -1,3,0])
    mesh.setIndices([0,1,2])
    mesh.isUnIndexed = !writer
    const material = mesh.material = new ShaderMaterial('same label', scene, {
      vertexSource: `
        attribute position: vec3f;
        @vertex
        fn main(input: VertexInputs) -> FragmentInputs {
          vertexOutputs.position = vec4f(input.position.xy, .5, 1.);
        }`,
      fragmentSource: writer ? `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          fragmentOutputs.fragData0 = vec4f(1.,0.,0.,1.);
          fragmentOutputs.fragData1 = vec4f(0.,1.,0.,1.);
          fragmentOutputs.fragData2 = vec4f(0.,0.,1.,1.);
          fragmentOutputs.fragData3 = vec4f(1.,1.,0.,1.);
        }` : `
        @fragment
        fn main(input: FragmentInputs) -> FragmentOutputs {
          fragmentOutputs.color = vec4f(1.,0.,1.,1.);
        }`,
    }, { shaderLanguage: ShaderLanguage.WGSL, attributes: ['position'], uniforms: [] })
    if (writer) surfaceMaterial(material, 'solid')
    material.backFaceCulling = false
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, false)
    await part.effect.whenCompiledAsync()
    return () => mesh.render(part, false)
  }
  const [paint, sign] = await Promise.all([prepare(true), prepare(false)])
  engine.beginFrame()
  engine.bindFramebuffer(target)
  engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
  engine.setDepthFunctionToLessOrEqual()
  const { finishCamera } = await import('/src/gpu/warmup.ts')
  engine.asynchronousPipelineCreation = true
  sign()
  paint()
  if (!finishCamera(engine)) throw Error('Unexpected skipped rehearsal')
  engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.colour, true, true)
  paint()
  sign()
  engine.unBindFramebuffer(target)
  engine.endFrame()
  const colours = []
  for (const image of target.textures.slice(0, 4))
    colours.push([...await read(image, { width: 1, height: 1 })])
  target.dispose()
  return colours
}
