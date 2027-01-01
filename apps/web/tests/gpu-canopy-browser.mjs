import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { afterDraws } from '../src/gpu/commands.ts'
import { canopyGPU, canopyReady } from '../src/sandbox/genesis/canopyGPU.ts'
import { canopyOf } from '../src/sandbox/light/canopy.ts'
import { closedCrown, reedSpan, shrubSpan } from '../src/sandbox/genesis/order.ts'

// One submission holds a turn, a zoom, an empty view and a return. Inspect
// both the real indexed draw and every selected source ID in stable order.
export async function exercise({ scene, engine, device, RawTexture, Constants, ShaderLanguage, Vector3, FreeCamera, read }, split=false) {
  const camera = scene.activeCamera = new FreeCamera('turn',Vector3.Zero(),scene)
  const quad = () => {
    const mesh = new Mesh('Canopy',scene)
    mesh.setVerticesData('position', [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0])
    mesh.setIndices([0,1,2,2,3,0])
    return mesh
  }
  const mesh = quad()
  const material = mesh.material = new ShaderMaterial('test visible IDs',scene,{
    vertexSource: `
      attribute position: vec3f;
      attribute pick: f32;
      @vertex fn main(input: VertexInputs) -> FragmentInputs {
        // Only the very last tree in the first partial page paints the target.
        let shown = vertexInputs.pick == 32768.;
        vertexOutputs.position = select(vec4f(2.,2.,2.,1.),vec4f(vertexInputs.position,1.),shown);
      }`,
    fragmentSource: `
      @fragment fn main(input: FragmentInputs) -> FragmentOutputs {
        fragmentOutputs.color = vec4f(1.,.5,.25,1.);
      }`,
  }, { shaderLanguage: ShaderLanguage.WGSL, attributes: ['position','pick'] })
  material.backFaceCulling = false
  const stands = [
    { x:0, z:650, start:0, end:32769, yMin:0, yMax:17 },
    { x:0, z:-650, start:32769, end:33027, yMin:0, yMax:17 },
    { x:0, z:1200, start:33027, end:34625, yMin:0, yMax:17 },
    { x:0, z:2300, start:34625, end:34882, yMin:0, yMax:20 },
  ]
  const count = stands.at(-1).end
  const rows = Math.ceil(count / 1024)
  const info = new Float32Array(rows * 1024 * 8), ranges = new Uint8Array(count)
  for (const s of stands) {
    for (let i = s.start; i < s.end; i++) {
      if (s.z === 1200 && i%8 < 4) {
        // A distant reed group, its fading neighbour, a neighbour just
        // inside the travel/zoom guard and one still fully resolved.
        const height = [1,1,1.66,3.5][i%8]
        info.set([i%10,0,s.z,height,.5,252.5,i%8 === 0 ? .01 : .1,7],8*i)
        ranges[i] = reedSpan(126)
        continue
      }
      if (s.z === 2300) {
        // At this lens only the small closed trees have already given
        // way to the terrain. Keep open trees even at the same height.
        info.set([i % 10,0,s.z,i % 3 === 0 ? 18 : 5.5],8*i)
        ranges[i] = i % 3 === 2 ? 0 : closedCrown
        continue
      }
      info.set([i % 10,0,s.z,i % 4 === 0 ? .42 : 12],8*i)
      ranges[i] = i % 4 === 0 ? shrubSpan(.42,.4) : i % 4 === 1 ? reedSpan(16) : 0
    }
  }
  const records = new RawTexture(info,2048,rows,Constants.TEXTUREFORMAT_RGBA,scene,false,false,1,Constants.TEXTURETYPE_FLOAT)
  // The mixed test covers an unpartitioned survey. In the paired test
  // the *only* ID that can paint is in the second stream and command.
  // Use starts that cross word and page boundaries and all three tree tags.
  const kind = Uint8Array.from(ranges,(_,i) => !split ? 1 : i%5===0 || i%32===31 || i===32768 ? 0 : 1+i%3)
  const trees = kind.reduce((n,id)=>n+Number(id!==0),0)
  const low = split ? quad() : undefined
  const cards = canopyGPU(mesh,records,ranges,stands, low && {undergrowth:low,kind:kind.slice()})
  // A sparse survey can fit its only stand in one partial page. The
  // shader still requires a full, aligned View when looking away.
  const small = quad(), bare = quad()
  const sparseLow = split ? quad() : undefined
  // A single-tree stand must still leave the zero-length second list a
  // valid vertex binding. No spare pick is reserved for an absent layer.
  const one = canopyGPU(small,records,new Uint8Array(1),[{ ...stands[0], end:1 }],
    sparseLow && {undergrowth:sparseLow,kind:Uint8Array.of(1)})
  const empty = canopyGPU(bare,records,new Uint8Array(),[])
  const sub = mesh.subMeshes[0]
  engine.currentRenderPassId = camera.renderPassId
  // Request a camera twice before the asynchronous kernels can resolve,
  // then publish the latest one with no intervening camera update.
  const pending = { x:0,y:0,z:10000,gaze:{ x:0,y:0,z:1 },cone:.8,pixel:.001,
    edges:Float64Array.from(Array(4).fill([0,0,1]).flat()) }
  one.update(pending)
  pending.z = 0
  one.update(pending)
  pending.edges.fill(-1)
  small.material = material
  material.isReadyForSubMesh(mesh,sub,true)
  material.isReadyForSubMesh(small,small.subMeshes[0],true)
  if (low) {
    low.material=material
    material.isReadyForSubMesh(low,low.subMeshes[0],true)
    sparseLow.material=material
    material.isReadyForSubMesh(sparseLow,sparseLow.subMeshes[0],true)
  }
  await Promise.all([cards.prepared,sub.effect.whenCompiledAsync(),small.subMeshes[0].effect.whenCompiledAsync()])
  if (!canopyReady(engine)) throw Error('Canopy kernel not published')
  const views = [[1,.001],[-1,.001],[1,.00001],[1,.00001,10000],[1,.00001],
    [1,.001],[1,.001,0,.08,.85],[1,.001,0,.08,.33],[1,.001,0,.006,.85],[1,.001]]
  const stride = (15 + count) * 4
  const cold = stride * views.length
  const staging = device.createBuffer({ size: cold+40, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST })
  const target = engine.createRenderTargetTexture({ width:4,height:4 }, { generateDepthBuffer:false,generateMipMaps:false })
  engine.beginFrame()
  engine.bindFramebuffer(target)
  mesh.render(sub,false)
  const initial = sub._indirectDrawBuffers?.get(camera.renderPassId)
  if (!initial) throw Error('Cold draw used an unclassified ID')
  afterDraws(engine).copyBufferToBuffer(initial.buffer.underlyingResource,0,staging,cold,40)
  small.render(small.subMeshes[0],false)
  if (sparseLow) sparseLow.render(sparseLow.subMeshes[0],false)
  const expected = []
  for (const [k,[sign,pixel,z=0,depth=0,tone=.85]] of views.entries()) {
    const coat = canopyOf(scene)
    coat.laden.w = depth
    coat.tone.y = tone
    const gaze = { x:0,y:0,z:sign }, edges = Float64Array.from(Array(4).fill([0,0,sign]).flat())
    const eye = { x:0,y:0,z, gaze, cone:.8, edges, pixel }
    empty.update(eye)
    if (bare.isEnabled()) throw Error('Enabled a survey without any crowns')
    if (k > 0) one.update(eye)
    cards.update(eye)
    mesh.render(sub,false)
    const args = sub._indirectDrawBuffers?.get(camera.renderPassId)
    if (!args) throw Error('Missing indirect command')
    if (low) {
      const lower=low.subMeshes[0]
      low.render(lower,false)
      const second=lower._indirectDrawBuffers?.get(camera.renderPassId)
      if (second?.buffer!==args.buffer || second.byteOffset!==20 || args.byteOffset!==0)
        throw Error('Wrong layered indirect binding')
    }
    if (k === 0) {
      const forced = mesh.forcedInstanceCount
      sub.indexCount = 3
      mesh.render(sub,false)
      if (sub._indirectDrawBuffers?.size || mesh.forcedInstanceCount !== 1) throw Error('Rehearsed a full forest')
      sub.indexCount = 6
      mesh.forcedInstanceCount = forced
      mesh.render(sub,false)
      if (sub._indirectDrawBuffers?.get(camera.renderPassId)?.buffer !== args.buffer) throw Error('Lost indirect list')
    }
    const encoder = afterDraws(engine)
    encoder.copyBufferToBuffer(args.buffer.underlyingResource,0,staging,k*stride,40)
    encoder.copyBufferToBuffer(cards.picks.underlyingResource,0,staging,k*stride+40,count*4)
    encoder.copyBufferToBuffer(one.args.underlyingResource,0,staging,(k+1)*stride-20,20)
    const ids = []
    for (const s of stands) {
      if (z || s.z * sign < 0) continue
      for (let i=s.start; i<s.end; i++) {
        if (s.z === 1200 && i%8 < 4) {
          if (i%8 !== 1 || pixel < .001) ids.push(i)
          continue
        }
        if (s.z === 2300 ? i%3 !== 1 || pixel < .001 || depth > 0 && tone > .47 :
          i%4 >= 2 || i%4 === 0 && pixel < .001) ids.push(i)
      }
    }
    expected.push(ids)
  }
  engine.unBindFramebuffer(target)
  engine.endFrame()
  await staging.mapAsync(GPUMapMode.READ)
  const bytes = staging.getMappedRange()
  if (new Uint32Array(bytes,cold,10).some(value => value !== 0)) throw Error('Nonempty cold draw')
  const sparse = views.map((_,k) => [...new Uint32Array(bytes,(k+1)*stride-20,5)])
  const counts = expected.map((ids,k) => {
    for (const lane of [0,1]) {
      const group=ids.filter(id=>Number(!kind[id])===lane)
      const command = [...new Uint32Array(bytes,k*stride+lane*20,5)]
      if (command.join() !== [6,group.length,0,0,0].join())
        throw Error('View '+k+' layer '+lane+' expected '+group.length+', got '+command)
      const selected = new Float32Array(bytes,k*stride+40+lane*trees*4,group.length)
      const bad = group.findIndex((id,i) => id !== selected[i])
      if (bad >= 0) throw Error('View '+k+' layer '+lane+' expected ID '+group[bad]+' at '+bad+', got '+selected[bad])
    }
    return ids.length
  })
  const pixel = [...await read(target.texture, {x:2,y:2,width:1,height:1})]
  cards.dispose()
  one.dispose()
  empty.dispose()
  small.dispose()
  sparseLow?.dispose()
  bare.dispose()
  if (sub._indirectDrawBuffers?.size||low?.subMeshes[0]._indirectDrawBuffers?.size) throw Error('Leaked indirect command')
  low?.dispose()
  staging.destroy()
  target.dispose()
  records.dispose()
  mesh.dispose()
  return { counts, pixel, sparse }
}
