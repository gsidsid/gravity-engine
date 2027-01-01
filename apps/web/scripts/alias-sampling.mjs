// Fixtures only. This module is read in Node by renderer-fixture.mjs.
// Replacing the reconstruction pass keeps the same weather, lighting,
// glow, exposure, display sharpening and cockpit canvases.
import { fxaaPixelShaderWGSL } from '@babylonjs/core/ShadersWGSL/fxaa.fragment.js'
import { fxaaVertexShaderWGSL } from '@babylonjs/core/ShadersWGSL/fxaa.vertex.js'
import assert from 'node:assert/strict'

const replace = (code, from, to) => {
  assert(code.includes(from) && code.indexOf(from)===code.lastIndexOf(from),'Missing or repeated sampling hook '+from.slice(0,65))
  return code.replace(from,()=>to)
}

// Use Babylon's WGSL and default (non-Mali) FXAA preset. Reconstruct the
// vertex shader's eight UV offsets directly at the output pixel centre.
function fxaa() {
  const directions = fxaaVertexShaderWGSL.shader.match(/vertexOutputs\.sampleCoordS=[^}]+?;(?=vertexOutputs\.position=)/)?.[0]
  assert.equal(directions?.match(/sampleCoord[A-Z]+=vertexOutputs\.vUV/g)?.length,8)
  const coords = directions.replaceAll('vertexOutputs.sampleCoord','let sampleCoord')
    .replaceAll('vertexOutputs.vUV','vUV')
  const shader = fxaaPixelShaderWGSL.shader
  const solve = shader.slice(shader.indexOf('const fxaaQualitySubpix:'))
    .replace(/#ifndef MALI([\s\S]*?)#endif/,'$1')
    .replace(/#ifdef MALI[\s\S]*?#else([\s\S]*?)#endif/,'$1')
    .replaceAll('textureSampler,textureSamplerSampler','lit,linearClamp')
    .replaceAll('input.','')
    .replaceAll('fragmentOutputs.color=','return ')
    .replaceAll('return fragmentOutputs;','')
  const kernel = replace(solve,'@fragment\nfn main(input: FragmentInputs)->FragmentOutputs {',
    'fn spatial_fxaa(vUV: vec2f) -> vec4f {let texelSize = vec2f(1.) / camera.full;'+coords)
    .replaceAll('uniforms.texelSize','texelSize')
  assert(!/#|@fragment|fragmentOutputs|textureSampler|vertexOutputs|uniforms\./.test(kernel))
  return kernel
}

function spatialKernel(method) {
  assert(['fxaa','linear','ssaa'].includes(method))
  // A two-by-two area sample in linear light. Only the rendering
  // attachments are larger. The view, detail rule and HUD are unchanged.
  return method === 'fxaa' ? fxaa() : method === 'linear' ?
    'fn spatial_linear(uv: vec2f) -> vec4f { return textureSampleLevel(lit, linearClamp, uv, 0.); }' : `
fn spatial_ssaa(id: vec2i) -> vec4f {
  var sum = vec3f(0.);
  for (var j = 0; j < 4; j++) {
    let c = textureLoad(lit, 2 * id + vec2i(j & 1, j >> 1u), 0).rgb;
    sum += pow(clamp(c, vec3f(0.), vec3f(64.)), vec3f(2.2));
  }
  return vec4f(pow(sum * .25, vec3f(1. / 2.2)), 1.);
}`
}

// Pre-RaySynapse checkouts used a separate compute pass.
export function spatialShader(method) {
  const point = method === 'ssaa' ? 'vec2i(id.xy)' : '(vec2f(id.xy) + .5) / camera.display'
  return spatialKernel(method) + `
@compute @workgroup_size(16, 8)
fn temporal(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(camera.display))) { return; }
  textureStore(outputImage, id.xy, spatial_${method}(${point}));
}`
}

// Flight materials occupy the first draw of the native camera. Keep its
// depth, velocity, HDR conversion and the entire downstream film pipeline.
// The UV is already flipped to the lower-left material texture convention.
function sampleSurface(method, code) {
  const entry = '@fragment fn surface('
  const original = '  var sample = textureLoad(lit, p, 0);'
  const fallback = `  if (any(camera.display != camera.full)) {
    sample = textureSampleLevel(lit, linearClamp, uv, 0.);
  }`
  assert(code.includes(entry) && code.includes(original) && code.includes(fallback))
  if (method === 'temporal') return code
  const point = method === 'ssaa' ? 'vec2i(uv * camera.display)' : 'uv'
  code = replace(code, fallback, '')
  code = replace(code, original, '  let sample = spatial_' + method + '(' + point + ');')
  return replace(code, entry, spatialKernel(method) + '\n' + entry)
}

export function aliasSampling(method, native) {
  assert(['temporal','fxaa','linear','ssaa'].includes(method),'Unknown AA experiment')
  return (name,code) => {
    if(name==='raysynapse/surface.wgsl.ts')return sampleSurface(method,code)
    if(name==='raysynapse/index.ts') {
      // Disable history and jitter at their source for the spatial arms.
      // Start the paired sequence on a fresh camera at a common clock.
      const temporal = method === 'temporal'
      code=replace(code,'    await renderer.ready',`    await renderer.ready
    renderer.view.sampling = '${temporal ? 'temporal' : 'single'}'
    renderer.view.jitter = ${temporal}
    this.canvas.dataset.aliasSample = '${method}'`)
      const lens = 'readLens(this.lens, bytes, offset, size)'
      code=replace(code,lens,lens+'\n    this.aliasWeight = new Float32Array(bytes.buffer, bytes.byteOffset + offset, 101)[100]')
      code=replace(code,'if (cut) r.camera.cut()', 'if (cut || globalThis.__flightPhase === 34) r.camera.cut()')
      return replace(code,'r.render(seconds)', 'r.render(globalThis.__flightPhase === undefined ? seconds : 1/60)')
    }
    if(name==='raysynapse.js') {
      const pass = 'b=Module.gravity && (b.label==='
      return replace(code,pass,'globalThis.__aliasNativePass?.(Module.gravity,b,'+JSON.stringify(method)+');'+pass)
    }
    if(name==='light/temporal.ts'){
      const label="label: 'Light • temporal resolve'"
      return replace(code,label,label+', timestampWrites: globalThis.__aliasTimestamp?.(engine._device,'+JSON.stringify(method)+',width,height,times)')
    }
    if(name==='light/pipeline.ts'){
      if(code.includes('this.ray.publish({')) {
        // Force one native input grid for every arm. Supersample only
        // the material targets. The RS view and display stay at 1:1.
        code=replace(code,'this.budget.update(width, height, engine.getDeltaTime(), true, stable)',
          'this.budget.update(width, height, engine.getDeltaTime(), false, false)')
        if(method==='ssaa')code=replace(code,'this.images.resize(width, height, this.ray.lens)',
          'this.images.resize(width, height, { width: 2 * width, height: 2 * height })')
        return code
      }
      // Never let timings or image readbacks change render dimensions
      // within a comparison. Native and SSAA have explicit source sizes.
      const useBudget = !native && method!=='ssaa'
      const dims = method==='ssaa'?'width * 2, height * 2':'width, height'
      return replace(code,'this.budget.update(width, height, engine.getDeltaTime(), true, stable)',
        'this.budget.update('+dims+', engine.getDeltaTime(), '+useBudget+', false)')
    }
    if(name==='light/temporal.wgsl.ts'){
      // Replace the whole kernel and retain exactly its resource layout.
      const start=code.indexOf('export const temporalShader =')
      assert(start>0 && code.includes('fn temporal(') && code.includes('fn neighbourhood('))
      if(method==='temporal')return code
      return code.slice(0,start)+'export const temporalShader = temporalBindings + '+JSON.stringify(spatialShader(method))+'\n'
    }
    if(method==='temporal')return code
    if(name==='light/pathGrid.ts'){
      // Spatial methods sample pixel centres, without projection jitter.
      // Keep all four path-tracing corners and correct their history too.
      code=replace(code,'halton(prev + 1, 2) - px','.5 - px')
      code=replace(code,'halton(prev + 1, 3) - py','.5 - py')
      return replace(code,'jx: halton(i + 1, 2) - .5, jy: halton(i + 1, 3) - .5','jx: 0, jy: 0')
    }
    return code
  }
}
