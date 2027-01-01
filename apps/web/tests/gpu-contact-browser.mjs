import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { grid } from '../src/sandbox/land/field.ts'
import { prepareContact } from '../src/sandbox/land/contactPacket.ts'
import { refine } from '../src/sandbox/land/detail.ts'
import { contactFaces } from '../src/sandbox/land/contactFaces.ts'
import { contactFeed } from '../src/sandbox/land/contactGPU.ts'
import { bed, contactCut } from '../src/sandbox/berths/foundations.ts'
import { contactAttributes } from '../src/sandbox/renderer/contactStreams.ts'
import { chart, packet, contactReference } from './contact-reference.mjs'

export async function exercise({ engine, device, scene, read, FreeCamera, Vector3 }) {
  const data = chart(), base = grid(data)
  scene.activeCamera = new FreeCamera('contact', new Vector3(0,200,0), scene)
  const material = new ShaderMaterial('Contact readback', scene, {
    vertexSource: `
      attribute position: vec3f;
      attribute normal: vec3f;
      attribute uv: vec2f;
      attribute climate: vec4f;
      attribute pasture: vec4f;
      attribute arid: vec4f;
      attribute earth: vec4f;
      attribute state: vec4f;
      attribute burnt: vec4f;
      varying tone: vec4f;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        vertexOutputs.position = vec4f(input.position.xz/130.,.5,1.);
        vertexOutputs.tone = vec4f(.125*input.normal+.17+input.uv.x*.03+input.uv.y*.02+
          .12*input.pasture.xyz+.13*input.arid.xyz+.1*input.earth.xyz+.2*input.state.xyz+
          .1*input.burnt.xyz+.01*input.climate.x,1.);
      }`,
    fragmentSource: `
      varying tone: vec4f;
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs { fragmentOutputs.color = input.tone; }`,
  }, { shaderLanguage: ShaderLanguage.WGSL, attributes: ['position','normal','uv','climate','pasture','arid','earth','state','burnt'], uniforms: [] })
  material.backFaceCulling = false
  const size = { width: 128, height: 128 }
  const target = engine.createRenderTargetTexture(size, { generateDepthBuffer: false, generateMipMaps: false })
  async function picture(mesh) {
    mesh.material = material
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, false)
    await part.effect.whenCompiledAsync()
    engine.bindFramebuffer(target)
    engine.clear({ r:0,g:0,b:0,a:0 }, true, false, false)
    mesh.render(part, false)
    engine.unBindFramebuffer(target)
    return read(target.texture)
  }
  const tests = []
  for (const cuts of [undefined, [bed(0,0,7.67,4.125), bed(2.25,-1,4.4,5.75,.8)]]) {
    const mesh = new Mesh('Contact surface', scene)
    const feed = contactFeed(mesh, base, cuts)
    const faces = contactFaces()
    while (!feed.ready()) await new Promise(resolve => setTimeout(resolve, 1))
    let last, previous
    const modes = cuts ? ['cuts', 'packed-cuts', 'packed-moving'] :
      ['nested', 'ridge', 'restore', 'packed-ridge', 'packed-restore', 'offset', 'bare', 'small']
    for (const mode of modes) {
      const restoring = mode.endsWith('restore')
      const move = mode === 'offset' ? 16 : mode === 'packed-moving' ? 12 : 0
      const detail = packet(mode === 'small' ? 33 : 257, move, mode === 'offset' ? 1 : 0)
      if (mode === 'bare') delete detail.biomes, delete detail.soils
      if (mode.startsWith('packed-') && !restoring) {
        for (let i = 0; i < 257*257; i++) {
          detail.biomes[8*i + 1] = 0
          detail.biomes[8*i + 2] = .5
          detail.biomes[8*i + 3] = 0
          detail.biomes[8*i + 5] = .125
          detail.biomes[8*i + 6] = .25
          detail.vertices[4*i + 3] = 272
          detail.soils.fill(19, 12*i+8, 12*i+12)
        }
        if (!prepareContact(detail)) throw Error('Missing prepared contact')
      }
      const patch = restoring ? last : refine(data, detail, () => 92, last, true)
      const changed = restoring ? faces.restore(patch) : faces.write(patch,mode.endsWith('ridge') ? 0 : undefined)
      last = patch
      const seams = faces.splits
      if (mode.startsWith('packed-') && !restoring && !patch.material) throw Error('Missing packed material')
      feed.upload(patch, changed, seams)
      const cut = contactCut(patch.position, patch.indices, cuts)
      const count = mesh.getTotalVertices()
      const oracle = contactReference(data,base,patch,count,cut,seams)
      const ref = new Mesh('Scalar reference', scene)
      ref.setVerticesData('position',cut?.columns.position ?? patch.position,true,3)
      contactAttributes(ref,oracle,count)
      ref.setIndices(cut?.indices ?? patch.indices)
      engine.flushFramebuffer()
      const gpu = mesh.getVertexBuffer('normal').getBuffer().underlyingResource
      if (cuts && previous && previous !== gpu) throw Error('Discarded cut allocation')
      previous = gpu
      const output = device.createBuffer({ size: oracle.byteLength, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
      const commands = device.createCommandEncoder()
      commands.copyBufferToBuffer(gpu,0,output,0,oracle.byteLength)
      device.queue.submit([commands.finish()])
      await output.mapAsync(GPUMapMode.READ)
      let peak = 0, kelvin = 0, invalid = 0
      const got = new Float32Array(output.getMappedRange())
      for (let i = 0; i < got.length; i++) {
        const d = Math.abs(got[i] - oracle[i])
        if (!Number.isFinite(d)) invalid++
        else if (i%32 === 10) kelvin = Math.max(kelvin,d)
        else peak = Math.max(peak,d)
      }
      output.unmap()
      output.destroy()
      const a = await picture(mesh), b = await picture(ref)
      let pixels = 0, mismatch = 0, alpha = 0
      for (let k = 0; k < a.length; k++) {
        mismatch = Math.max(mismatch, Math.abs(a[k]-b[k]))
        if (k % 4 === 3) { if (a[k]) pixels++; if (a[k] !== b[k]) alpha++ }
      }
      tests.push({ mode,count, peak,kelvin,invalid,pixels,mismatch,alpha,
        splits: (seams?.length ?? 0)/4, cuts: cut?.cutsAt.length ?? 0 })
      ref.dispose()
    }
    feed.dispose()
    mesh.dispose()
  }
  material.dispose()
  target.dispose()
  return tests
}
