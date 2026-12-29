import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { grid } from '../src/sandbox/land/field.ts'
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
    vertexSource: `precision highp float;
      attribute vec3 position,normal;
      attribute vec2 uv;
      attribute vec4 climate,pasture,arid,earth,state,burnt;
      varying vec4 tone;
      void main(){
        gl_Position=vec4(position.xz/130.,.5,1.);
        tone=vec4(.125*normal+.17+uv.x*.03+uv.y*.02+.12*pasture.xyz+.13*arid.xyz+
          .1*earth.xyz+.2*state.xyz+.1*burnt.xyz+.01*climate.x,1.);
      }`,
    fragmentSource: `precision highp float; varying vec4 tone; void main(){gl_FragColor=tone;}`,
  }, { attributes: ['position','normal','uv','climate','pasture','arid','earth','state','burnt'], uniforms: [] })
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
    let last
    for (const mode of cuts ? ['cuts'] : ['nested', 'ridge', 'restore', 'offset', 'bare', 'small']) {
      const detail = packet(mode === 'small' ? 33 : 257, mode === 'offset' ? 16 : 0, mode === 'offset' ? 1 : 0)
      if (mode === 'bare') delete detail.biomes, delete detail.soils
      const patch = mode === 'restore' ? last : refine(data, detail, () => 92, last, true)
      const changed = mode === 'restore' ? faces.restore(patch) : faces.write(patch,mode === 'ridge' ? 0 : undefined)
      last = patch
      const seams = faces.splits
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
