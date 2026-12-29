import { Constants } from '@babylonjs/core/Engines/constants.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D.js'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { Scene } from '@babylonjs/core/scene'
import { device } from '../../gpu/device.ts'

/** The three fields sampled by both the planetary and low cloud passes. */
export type Cloudscape = { base: BaseTexture; fine: BaseTexture; map: BaseTexture; readonly ready: boolean }

// Periodic cell and gradient noise. The hash wraps in u32 arithmetic.
// Every invocation owns one texel at exactly the old slice centre.
const noise = `
fn mixed(seed: vec3u) -> vec3u {
  var v=seed*1664525u+vec3u(1013904223u);
  v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  v^=v>>vec3u(16u);
  v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
  return v;
}
fn chance(c: vec3f, n: f32) -> vec3f {
  let cell=vec3u(c-n*floor(c/n));
  return vec3f(mixed(cell+vec3u(u32(n)*7u,3u,11u))>>vec3u(8u))/16777216.;
}
fn cells(p: vec3f, n: f32) -> f32 {
  let c=floor(p*n); let f=fract(p*n);
  var nearest=9.;
  for(var z=-1;z<=1;z++){
    for(var y=-1;y<=1;y++){
      for(var x=-1;x<=1;x++){
        let o=vec3f(vec3i(x,y,z));
        let d=o+chance(c+o,n)-f;
        nearest=min(nearest,dot(d,d));
      }
    }
  }
  return 1.-min(1.,sqrt(nearest));
}
fn slope(c: vec3f, f: vec3f, o: vec3f, n: f32) -> f32 {
  return dot(chance(c+o,n)*2.-vec3f(1.),f-o);
}
fn waves(p: vec3f, n: f32) -> f32 {
  let c=floor(p*n); let f=fract(p*n);
  let u=f*f*f*(f*(f*6.-vec3f(15.))+vec3f(10.));
  let k=vec2f(0.,1.);
  return mix(mix(mix(slope(c,f,k.xxx,n),slope(c,f,k.yxx,n),u.x),mix(slope(c,f,k.xyx,n),slope(c,f,k.yyx,n),u.x),u.y),
             mix(mix(slope(c,f,k.xxy,n),slope(c,f,k.yxy,n),u.x),mix(slope(c,f,k.xyy,n),slope(c,f,k.yyy,n),u.x),u.y),u.z);
}
fn puffs(p: vec3f, n: f32) -> f32 {
  return .6*cells(p,n)+.27*cells(p+vec3f(.31),n*2.)+.13*cells(p+vec3f(.67),n*4.);
}
fn swirl(p: vec3f, start: f32) -> f32 {
  var n=start; var s=0.; var a=.55;
  for(var i=0;i<4;i++){
    s+=a*waves(p+vec3f(.17*f32(i)),n);
    n*=2.; a*=.5;
  }
  return clamp(.5+.72*s,0.,1.);
}

@group(0) @binding(0) var volume: texture_storage_3d<rgba8unorm,write>;
@group(0) @binding(1) var chart: texture_storage_2d<rgba8unorm,write>;

@compute @workgroup_size(4,4,4)
fn base(@builtin(global_invocation_id) at: vec3u) {
  let p=(vec3f(at)+vec3f(.5))/vec3f(textureDimensions(volume));
  let body=swirl(p,4.); let head=puffs(p,4.);
  textureStore(volume, at, vec4f(clamp(.62*head+.62*body-.02,0.,1.),
    puffs(p+vec3f(.2),9.),puffs(p+vec3f(.4),20.),swirl(p+vec3f(.6),8.)));
}
@compute @workgroup_size(4,4,4)
fn fine(@builtin(global_invocation_id) at: vec3u) {
  let p=(vec3f(at)+vec3f(.5))/vec3f(textureDimensions(volume));
  textureStore(volume, at, vec4f(puffs(p,5.),swirl(p,6.),puffs(p+vec3f(.5),12.),1.));
}
@compute @workgroup_size(8,8)
fn weather(@builtin(global_invocation_id) at: vec3u) {
  let p=vec3f((vec2f(at.xy)+vec2f(.5))/vec2f(textureDimensions(chart)),.37);
  let bend=vec3f(swirl(p+vec3f(.1),5.),swirl(p+vec3f(.7),5.),0.)*.09;
  textureStore(chart, at.xy, vec4f(puffs(p+bend,9.),swirl(p,3.),
    cells(p+bend+vec3f(.21),6.),puffs(p+bend*.4+vec3f(.5),23.)));
}
`

// Views of adjacent, disjoint mips are valid in the same compute dispatch.
// All sizes are powers of two. A filtered sample at the new centre averages
// exactly eight source voxels in a volume, four pixels for the weather map.
function reduction(volume: boolean) {
  const dim = volume ? '3d' : '2d'
  return `
@group(0) @binding(0) var prior: texture_${dim}<f32>;
@group(0) @binding(1) var average: sampler;
@group(0) @binding(2) var reduced: texture_storage_${dim}<rgba8unorm,write>;
@compute @workgroup_size(${volume ? '4,4,4' : '8,8'})
fn reduce(@builtin(global_invocation_id) index: vec3u) {
  let at=${volume ? 'index' : 'index.xy'};
  let extent=textureDimensions(reduced);
  if(any(at>=extent)){return;}
  let uv=(vec${dim[0]}f(at)+vec${dim[0]}f(.5))/vec${dim[0]}f(extent);
  textureStore(reduced,at,textureSampleLevel(prior,average,uv,0.));
}
`
}

async function programs(gpu: GPUDevice) {
  const module = gpu.createShaderModule({ label: 'Cloud fields', code: noise })
  function compile(entryPoint: string, source = module) {
    return gpu.createComputePipelineAsync({
      label: 'Cloud ' + entryPoint, layout: 'auto', compute: { module: source, entryPoint },
    })
  }
  return Promise.all([
    compile('base'), compile('fine'), compile('weather'),
    compile('reduce', gpu.createShaderModule({ label: 'Cloud volume mips', code: reduction(true) })),
    compile('reduce', gpu.createShaderModule({ label: 'Cloud map mips', code: reduction(false) })),
  ])
}

export function createCloudscape(scene: Scene): Cloudscape {
  const engine = scene.getEngine()
  const options = [Constants.TEXTUREFORMAT_RGBA, scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE, Constants.TEXTURE_CREATIONFLAG_STORAGE] as const
  const base = new RawTexture3D(null, 128, 128, 128, ...options)
  const fine = new RawTexture3D(null, 64, 64, 64, ...options)
  const map = new RawTexture(null, 512, 512, ...options)
  const fields = [base, fine, map]
  for (const t of fields) t.wrapU = t.wrapV = t.wrapR = Constants.TEXTURE_WRAP_ADDRESSMODE
  let revision = 0, ready = false
  let failure: Error | undefined
  const current = (gpu: GPUDevice, generation: number) =>
    generation === revision && !scene.isDisposed && !engine.isDisposed && gpu === device(engine)
  async function fill(gpu: GPUDevice, generation: number) {
    const passes = await programs(gpu)
    if (!current(gpu, generation)) return
    const sampler = gpu.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    const encoder = gpu.createCommandEncoder({ label: 'Cloud generation' })
    const pass = encoder.beginComputePass({ label: 'Cloud weather and volume pyramids' })
    fields.forEach((field, i) => {
      const texture = field.getInternalTexture()?._hardwareTexture?.underlyingResource as GPUTexture | undefined
      if (!texture) throw Error('Missing cloud storage texture')
      const volume = field.is3D, group = volume ? 4 : 8
      const dispatch = (pipeline: GPUComputePipeline, entries: GPUBindGroupEntry[], level: number) => {
        const n = Math.ceil((texture.width >> level) / group)
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, gpu.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }))
        pass.dispatchWorkgroups(n, n, volume ? n : 1)
      }
      const view = (baseMipLevel: number) => texture.createView({ baseMipLevel, mipLevelCount: 1 })
      let prior = view(0)
      dispatch(passes[i], [{ binding: volume ? 0 : 1, resource: prior }], 0)
      for (let level = 1; level < texture.mipLevelCount; ++level) {
        const next = view(level)
        dispatch(passes[volume ? 3 : 4], [
          { binding: 0, resource: prior }, { binding: 1, resource: sampler }, { binding: 2, resource: next },
        ], level)
        prior = next
      }
    })
    pass.end()
    gpu.queue.submit([encoder.finish()])
    // Queue ordering makes the whole chain visible to subsequent frames.
    ready = true
  }
  const build = () => {
    const gpu = device(engine), generation = ++revision
    ready = false
    failure = undefined
    void fill(gpu, generation).catch(error => {
      if (current(gpu, generation)) failure = new Error('Cloud field generation failed: ' + String(error))
    })
  }
  const restored = engine.onContextRestoredObservable.add(build)
  scene.onDisposeObservable.addOnce(() => { ++revision; restored.remove() })
  build()
  return {
    base, fine, map,
    // Surface asynchronous compilation failures inside the flight error boundary.
    get ready() {
      if (failure) throw failure
      return ready
    },
  }
}
