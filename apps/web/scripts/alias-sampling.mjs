// Fixtures only. This module is read in Node by renderer-fixture.mjs.
// Replacing the reconstruction pass keeps the same weather, lighting,
// glow, exposure, display sharpening and cockpit canvases.
import { fxaaPixelShader } from '@babylonjs/core/Shaders/fxaa.fragment.js'
import { fxaaVertexShader } from '@babylonjs/core/Shaders/fxaa.vertex.js'
import assert from 'node:assert/strict'

const replace = (code, from, to) => {
  assert(code.includes(from),'Unrecognised fixture source '+from.slice(0,65))
  return code.replace(from,()=>to)
}

// Use the shipped Babylon FXAA algorithm with the original preset. The
// lighting target is bilinear and gamma encoded. Reconstruct the eight
// interpolated offsets in compute, preserving the same
// dispatch size, uniforms, targets and filtering as temporal.
function fxaa() {
  const directions = fxaaVertexShader.shader.match(/sampleCoordS=[^}]+?;(?=gl_Position=)/)?.[0]
  assert.equal(directions?.match(/sampleCoord[A-Z]+=vUV/g)?.length,8)
  const coords = directions.replace(/sampleCoord/g,'vec2 sampleCoord')
  const shader = fxaaPixelShader.shader
  assert(shader.includes('const float fxaaQualitySubpix') && shader.includes('gl_FragColor='))
  const solve = shader.slice(shader.indexOf('const float fxaaQualitySubpix'))
    .replaceAll('gl_FragColor','outColor')
    .replaceAll('textureSampler','lit')
  return '#define TEXTUREFUNC(s,c,l) textureLod(s,c,l)\n' +
    replace(solve,'void main(){','void main(){\nvec2 texelSize=1./full;\n'+coords+'\n')
}

export function spatialShader(method) {
  const header = 'vec2 vUV;\nvec4 outColor;\n'
  if (method==='fxaa') return header+fxaa()
  if (method==='linear') return header+'void main(){outColor=textureLod(lit,vUV,0.);}'
  assert.equal(method,'ssaa')
  // A two-by-two area sample in linear light. Only the rendering
  // attachments are larger. The view, detail rule and HUD are unchanged.
  return header+`
void main(){
  ivec2 p=2*ivec2(gl_GlobalInvocationID.xy);
  vec3 sum=vec3(0.);
  for(int j=0;j<4;j++){
    vec3 c=texelFetch(lit,p+ivec2(j&1,j>>1),0).rgb;
    sum+=pow(clamp(c,vec3(0.),vec3(64.)),vec3(2.2));
  }
  outColor=vec4(pow(sum*.25,vec3(1./2.2)),1.);
}`
}

export function aliasSampling(method, native) {
  assert(['temporal','fxaa','linear','ssaa'].includes(method),'Unknown AA experiment')
  return (name,code) => {
    if(name==='light/temporal.ts'){
      const label="label: 'Light • temporal resolve'"
      return replace(code,label,label+', timestampWrites: globalThis.__aliasTimestamp?.(engine._device,'+JSON.stringify(method)+',width,height,times)')
    }
    if(name==='light/pipeline.ts'){
      // Never let timings or image readbacks change render dimensions
      // within a comparison. Native and SSAA have explicit source sizes.
      const useBudget = !native && method!=='ssaa'
      const dims = method==='ssaa'?'width * 2, height * 2':'width, height'
      return replace(code,'this.budget.update(width, height, engine.getDeltaTime(), true, stable)',
        'this.budget.update('+dims+', engine.getDeltaTime(), '+useBudget+', false)')
    }
    if(method==='temporal')return code
    if(name==='light/pathGrid.ts'){
      // Spatial methods sample pixel centres, without projection jitter.
      // Keep all four path-tracing corners and correct their history too.
      code=replace(code,'halton(prev + 1, 2) - px','.5 - px')
      code=replace(code,'halton(prev + 1, 3) - py','.5 - py')
      return replace(code,'jx: halton(i + 1, 2) - .5, jy: halton(i + 1, 3) - .5','jx: 0, jy: 0')
    }
    if(name==='light/passes.ts'){
      // Retain the compute interface so a timed sample always consists
      // of one dispatch to the same full-resolution rgba16float target.
      const start=code.indexOf('export function resolveCompute()')
      const body=code.indexOf('#define lit sampler2D(',start)
      const end=code.indexOf('`\n}',body)
      assert(start>0 && body>start && end>body)
      const solve=replace(spatialShader(method),'void main(){','void spatial(){')
      return code.slice(0,body)+'#define lit sampler2D(litMap,linearSampler)\n'+solve+
        '\nvoid main(){ivec2 p=ivec2(gl_GlobalInvocationID.xy);if(any(greaterThanEqual(p,ivec2(target))))return;'+
        'vUV=(vec2(p)+.5)/target;spatial();imageStore(outputImage,p,outColor);}\n'+code.slice(end)
    }
    return code
  }
}
