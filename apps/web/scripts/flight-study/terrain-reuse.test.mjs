import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { Process } from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import { WebGL2ShaderProcessor } from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import { createServer } from 'vite'
import { terrainReuse, reuseCounts } from './terrain-reuse.mjs'

// Independent integer arithmetic for the exact four corners, including
// first and last cells, slab boundaries and negative world coordinates.
function expected(x, y, seed) {
  const uint = n => BigInt.asUintN(32, n)
  const a = uint(BigInt(x) * 1597334673n), b = uint(BigInt(y) * 3812015801n)
  let h = uint((a ^ b ^ BigInt(seed)) * 1597334673n)
  h = uint((h ^ (h >> 15n)) * 2246822519n)
  return Number(h ^ (h >> 13n))
}

function harness(seed = 7384723) {
  const original = {}, program = {}, state = new Map(), gl = {}
  for (const k of ('ACTIVE_TEXTURE CURRENT_PROGRAM PIXEL_UNPACK_BUFFER_BINDING PIXEL_UNPACK_BUFFER ' +
    'UNPACK_ALIGNMENT UNPACK_FLIP_Y_WEBGL UNPACK_PREMULTIPLY_ALPHA_WEBGL UNPACK_ROW_LENGTH UNPACK_IMAGE_HEIGHT ' +
    'UNPACK_SKIP_ROWS UNPACK_SKIP_PIXELS UNPACK_SKIP_IMAGES TEXTURE_BINDING_2D_ARRAY SAMPLER_BINDING ' +
    'TEXTURE_2D_ARRAY RGBA32UI RGBA_INTEGER UNSIGNED_INT MAX_COMBINED_TEXTURE_IMAGE_UNITS').split(' ')) gl[k] = k
  for (const k in gl) if (k.startsWith('UNPACK_')) state.set(k, k.endsWith('WEBGL') ? true : 8)
  state.set(gl.ACTIVE_TEXTURE, 1003)
  state.set(gl.CURRENT_PROGRAM, original)
  state.set(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS, 32)
  state.set(gl.PIXEL_UNPACK_BUFFER_BINDING, {})
  state.set(gl.TEXTURE_BINDING_2D_ARRAY, null)
  let deleted = 0, next = 0
  const initial = new Map(state)
  Object.assign(gl, {
    TEXTURE0:1000, getParameter:key=>state.get(key), activeTexture:t=>state.set(gl.ACTIVE_TEXTURE,t),
    createTexture:()=>({}), deleteTexture(){deleted++}, texParameteri(){},
    useProgram:p=>state.set(gl.CURRENT_PROGRAM,p),
    getUniformLocation(p,n){assert.equal(p,program);assert.equal(n,'terrainLattice_');return {}},
    uniform1i(_,unit){assert.equal(state.get(gl.CURRENT_PROGRAM),program);assert.equal(unit,31)},
    bindTexture(_,value){assert.equal(state.get(gl.ACTIVE_TEXTURE),1031);state.set(gl.TEXTURE_BINDING_2D_ARRAY,value)},
    bindBuffer(_,value){state.set(gl.PIXEL_UNPACK_BUFFER_BINDING,value)},
    pixelStorei(key,value){state.set(key,value)},
    texStorage3D(...a){assert.deepEqual(a,[gl.TEXTURE_2D_ARRAY,1,gl.RGBA32UI,1024,1024,seed?2:1])},
    texSubImage3D(target,level,x,y,layer,w,h,d,format,type,data){
      assert.deepEqual([target,level,x,w,d,format,type],[gl.TEXTURE_2D_ARRAY,0,0,1024,1,gl.RGBA_INTEGER,gl.UNSIGNED_INT])
      assert.equal(state.get(gl.PIXEL_UNPACK_BUFFER_BINDING),null)
      assert.equal(state.get(gl.UNPACK_FLIP_Y_WEBGL),0)
      assert.equal(state.get(gl.UNPACK_SKIP_IMAGES),0)
      assert.equal(data.length,w*h*4)
      assert.equal(next,layer*1024+y)
      next+=h
      for(const row of [0,h-1])for(const col of [0,1,511,512,987,1023])for(let k=0;k<4;k++){
        const value=expected(col-512+(k&1),y+row-512+(k>>1),layer?seed:0)
        assert.equal(data[4*(w*row+col)+k],value)
      }
    },
  })
  const snapshots = [, {pair:{bindings:[{n:'skin',sampler:true},{n:'landed'}]},values:[2,seed]}]
  const factory = runInNewContext('('+terrainReuse+')',{performance})
  return { gl, api:factory(gl), snapshots, program, check(){
    assert.deepEqual(state,initial)
    assert.equal(deleted,1)
    assert.equal(next,seed?2048:1024)
  }}
}

test('trial owns one temporary unit, mirrors the live seed and releases everything',()=>{
  for(const seed of [0,7384723]){
    const {api,snapshots,program,check}=harness(seed)
    api.begin({mode:'control'},snapshots)
    api.bind(program)
    assert.equal(api.active(),false)
    api.end()
    const log={mode:'reuse'}
    api.begin(log,snapshots)
    assert.equal(api.active(),true)
    assert.equal(api.allow('terrainLattice_'),true)
    assert.equal(api.allow('landed'),false)
    api.bind(program)
    assert.equal(log.reuse.bound,1)
    assert.equal(log.reuse.bytes,(seed?32:16)*1024*1024)
    assert.equal(log.reuse.scratchBytes,1024*1024)
    api.end()
    assert.equal(log.reuse.verifiedBinding,true)
    assert.equal(api.allow('terrainLattice_'),false)
    check()
  }
})

test('a changed chart, alias or bad shader interrupts the comparison',()=>{
  const {api,snapshots,check}=harness()
  const log={mode:'reuse'}
  assert.throws(()=>api.begin(log,[]),/one terrain chart/)
  assert.throws(()=>api.begin(log,[...snapshots,{...snapshots[1],values:[2,1]}]),/one terrain chart/)
  assert.throws(()=>api.begin(log,[{...snapshots[1],values:[31,1]}]),/Reserved/)
  api.begin(log,snapshots)
  assert.throws(()=>api.source('void main(){}',[]),/Changed terrain lattice/)
  api.end()
  check()
})

test('all processed contact, tile and street fragments retain original interpolation and fallback',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try {
    const load=name=>server.ssrLoadModule('/src/sandbox/'+name+'.ts')
    const input=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    const {climateDefines}=await load('land/climate')
    const fragments=[]
    for(const contact of [false,true])for(const variant of [undefined,'NO_DESERT_TILE','ALPINE_TILE','WARM_TILE','DUNE_TILE']){
      const defs=['#define GLOBE','#define SHORE 0.','#define WEBGL2',contact?'#define CONTACT_GROUND':'#define TILED',
        ...(variant==='DUNE_TILE'?['#define DESERT']:['#define WOODLAND','#define FOREST_FLOOR','#define CHARTED']),
        ...(contact&&variant==='ALPINE_TILE'?['#define PRIME_CONTACT']:[]),
        ...(variant==='WARM_TILE'?['#define GRADED_SITE','#define STREETS']:[]),
        ...climateDefines(variant)]
      Process(input,{defines:defs,isFragment:true,shouldUseHighPrecisionShader:true,
        processor:new WebGL2ShaderProcessor(),version:'300',platformName:'WEBGL2',includesShadersStore:{}},
      fs=>fragments.push(['#version 300 es',...defs,fs].join('\n')))
    }
    assert.equal(fragments.length,10)
    for(const mode of ['reuse','reuse-swell','reuse-census']){
      const {api,snapshots,check}=harness()
      api.begin({mode},snapshots)
      for(const stock of fragments){
        const flags=[],trial=api.source(stock,flags)
        assert.ok(trial.includes('uniform highp usampler2DArray terrainLattice_;'))
        assert.ok(trial.includes('sown==0u||sown==uint(landed)'))
        assert.ok(trial.includes('greaterThanEqual(c,ivec2(-512))')&&trial.includes('lessThan(c,ivec2(512))'))
        assert.equal(trial.includes('gradientOf_(latticeRead_(c).x)'),mode!=='reuse-swell')
        assert.ok(trial.includes('a=fallbackLots_(c);b=fallbackLots_(c+ivec2(1,0));g=fallbackLots_(c+ivec2(0,1));h=fallbackLots_(c+1);'))
        assert.ok(trial.includes('return vec2(h&65535u,h>>16)/65535.-.5;'))
        assert.equal(trial.match(/void main\(\)\{/g)?.length,1)
        assert.equal(trial.match(/\{/g).length,trial.match(/\}/g).length)
        const start='vec4 x=vec4(f.x,f.x-1.'
        assert.ok(stock.includes(start))
        if(mode!=='reuse-census'){
          assert.equal(trial.slice(trial.indexOf(start)),stock.slice(stock.indexOf(start)))
          assert.equal(flags.length,0)
        }else{
          assert.equal(flags.length,31)
          assert.ok(trial.includes('bits_|=1073741824u'))
          const counts=Object.fromEntries(flags.map((label,i)=>[label,[0,6,7,15,22,29].includes(i)?3:0]))
          const log={mode,counts,reuse:{verifiedBinding:true}}
          const result=reuseCounts(log)
          assert.equal(result.active,true)
          assert.deepEqual(result.swell,{hits:195,misses:3})
          assert.deepEqual(result.singles,{hits:6,misses:387})
          assert.equal(result.cornerHitFraction,786/(786+399))
          counts['lattice overflow']=1
          assert.equal(reuseCounts(log).cornerHitFraction,null)
        }
        assert.throws(()=>api.source(stock.replaceAll('2246822519u','2246822518u'),[]),/Changed terrain lattice/)
      }
      api.end()
      check()
    }
  } finally { await server.close() }
})
