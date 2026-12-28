import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import {createServer} from 'vite'
import {markTerrain,reconstruct} from './terrain-reconstruct-filter.mjs'
import {totals} from './terrain-reconstruct.mjs'
import {compareSurfaces} from './hidden-page.mjs'

test('the ownership tag targets only the final release terrain path',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try{
    const load=name=>server.ssrLoadModule('/src/sandbox/'+name+'.ts')
    const src=(await load('light/ground')).ground(await load('land/ground')).fragmentSource
    const {climateDefines}=await load('land/climate')
    for(const contact of [false,true])for(const climate of [undefined,'DUNE_TILE','ALPINE_TILE']){
      const defines=['#define GLOBE','#define SHORE 0.','#define WEBGL2',
        contact?'#define CONTACT_GROUND':'#define TILED',...climateDefines(climate),
        ...(climate==='DUNE_TILE'?['#define DESERT']:['#define FOREST_FLOOR','#define WOODLAND','#define CHARTED']),
        ...(contact?['#define PRIME_CONTACT']:[]),...(!climate?['#define STREETS']:[])]
      let code
      Process(src,{defines,isFragment:true,shouldUseHighPrecisionShader:true,processor:new WebGL2ShaderProcessor(),
        version:'300',platformName:'WEBGL2',includesShadersStore:{}},s=>code=s)
      const input=[...defines,code].join('\n'),variant=markTerrain(input)
      assert.match(variant,/studyLandOwner!=0/)
      assert.ok(variant.includes('glFragColor.a=-512.'))
      assert.equal(variant.match(/studyLandOwner/g).length,2)
      assert.ok(variant.lastIndexOf('grow();')<variant.indexOf('studyLandOwner!=0'))
      assert.throws(()=>markTerrain(variant),/epilogue/)
    }
    assert.equal(markTerrain('void main(){}'),undefined)
  }finally{await server.close()}
})

const w=24,h=24,hidden=4*(11*w+11)
function flat(){
  const n=w*h,src=[new Float32Array(n*4),...Array.from({length:4},()=>new Uint8Array(n*4))]
  for(let i=0;i<n;i++){
    src[0][4*i+3]=-512
    src[1].set([128,128,0,0],4*i)
    src[2].set([81,101,123,157],4*i)
    src[3].set([0,210,120,1],4*i)
  }
  new Float32Array(src[4].buffer).fill(.75)
  return src
}
const run=(src,k)=>reconstruct(w,h,src,.25,5000,k)
test('flat terrain preserves every byte and counts only unshaded pixels',()=>{
  for(const step of [2,4]){
    const src=flat(),ref=run(src,1),a=run(src,step)
    assert.equal(a.counts.replaced,(w/step-2)*(h/step-2)*(step*step-1))
    assert.equal(a.error.exact,a.counts.replaced)
    assert.deepEqual(compareSurfaces(ref.result,a.result),[0,0,0,0,0])
    const frame={sequence:0,index:0,step,...a,delta:compareSurfaces(src,a.result),mismatch:[0,0,0,0,0]}
    const data={frames:[frame],programs:1,errors:[]},options={width:w,height:h,steps:0,arms:[step]}
    assert.equal(totals(data,options,0).material.linearBias,0)
    frame.delta[4]=1
    assert.throws(()=>totals(data,options,0),/accounting/)
  }
})

test('an unseen detail cannot leak into a prediction or become a hidden fallback',()=>{
  for(const step of [2,4]){
    const src=flat(),old=run(src,step)
    src[1].set([0,0,0,0],hidden)
    src[2].set([255,10,200,232],hidden)
    src[3].set([0,28,7,1],hidden)
    const altered=run(src,step)
    assert.deepEqual(altered.counts,old.counts)
    assert.deepEqual(altered.result,old.result)
    assert.equal(altered.error.over15Deg,1)
    assert.equal(altered.error.maxBase,174)
    assert.equal(altered.error.exact,old.counts.replaced-1)
  }
})

test('sky, foreign opaque winners, cutouts, wet surfaces, depth edges and sharp neighbours stay native',()=>{
  for(const step of [2,4])for(const mutate of [
    a=>{a[0][hidden+3]=0},
    a=>{a[0][hidden+3]=1},
    a=>{a[0][hidden+3]=-514},
    a=>{a[3][hidden+3]=5},
    a=>{a[3][hidden+3]=9},
    a=>{new Float32Array(a[4].buffer)[hidden/4]=.2},
    a=>{const p=step===2?10:9;a[2][4*(p*w+p)]=240},
  ]){
    const src=flat(),old=run(src,step)
    src[2][hidden]=179
    mutate(src)
    const trial=run(src,step)
    assert.ok(trial.counts.replaced<old.counts.replaced)
    assert.equal(trial.result[2][hidden],179)
    assert.equal(trial.result[3][hidden+3],src[3][hidden+3])
    assert.deepEqual(trial.result[4],src[4])
  }
})
