import assert from 'node:assert/strict'
import {test} from 'node:test'
import {runInNewContext} from 'node:vm'
import {createServer} from 'vite'
import {Process} from '@babylonjs/core/Engines/Processors/shaderProcessor.js'
import {WebGL2ShaderProcessor} from '@babylonjs/core/Engines/WebGL/webGL2ShaderProcessors.js'
import {raySource} from './ray-study-source.mjs'
import {rayResults} from './ray-study.mjs'
import {studyRays,rayDifference} from './ray-study-page.mjs'

test('every arm uses unique anchors in the real WebGL2 fragment',async()=>{
  const server=await createServer({configFile:false,appType:'custom',logLevel:'error',
    server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
  try {
    const {traceShader}=await server.ssrLoadModule('/src/sandbox/light/passes.ts')
    let fs
    Process(traceShader,{defines:['#define WEBGL2'],isFragment:true,shouldUseHighPrecisionShader:true,
      processor:new WebGL2ShaderProcessor(),version:'300',platformName:'WEBGL2',includesShadersStore:{}},s=>{fs=s})
    assert.ok(fs)
    const variant=runInNewContext('('+raySource+')')
    for(const original of [traceShader,fs,traceShader.replaceAll(';',';\n')]) {
      for(const mode of ['control','gate','reuse','open','no-bvh','no-screen','census','broken']){
        const changed=variant(original,mode)
        assert.notEqual(changed,original)
        assert.equal(changed.match(/void main\(\)\{/g)?.length,1)
        assert.equal(changed.match(/{/g).length,changed.match(/}/g).length)
        if(mode==='no-bvh')assert.ok(changed.indexOf('return hit.solid>=0;')<changed.indexOf('int stack[40]'))
        if(mode==='census')assert.ok(changed.indexOf('highp vec4 queries_')<changed.indexOf('queries_.x+=1.'))
        if(!['gate','reuse','open','census'].includes(mode))continue
        assert.ok(changed.indexOf('if(!(ta<FAR||tb<FAR))')<changed.indexOf('int stack[40]'))
        assert.ok(changed.includes('if(both_)stack[top++]=pending_;'))
        assert.ok(changed.includes('int guard=firstStep_;guard<420;guard++'))
        assert.ok(changed.includes('bool shaded=sun!=0.&&grounded>.5'))
        assert.equal(changed.includes('traceStatic=false;'),mode==='open')
        assert.equal(changed.includes('previous_,float seen_'),mode!=='gate')
        assert.equal(changed.match(/,q,depth\)/g)?.length??0,mode==='gate'?0:2)
        // The water walk must retain its own projection, distance and taps.
        const water=s=>s.slice(s.indexOf('vec4 mirrored_('),s.indexOf('return vec4(0.);',s.indexOf('return vec4(tone*tone')))
        assert.equal(water(changed),water(original))
      }
      assert.throws(()=>variant(original.replace('stack[40]','stack[36]'),'gate'),/stack/)
      assert.throws(()=>variant(original.replace('tb=slab','tb=changed'),'reuse'),/root/)
    }
    assert.equal(typeof runInNewContext('('+studyRays+')'),'function')
  } finally { await server.close() }
})

test('identity evidence retains signed zeros, ship membership and changed paths by channel',()=>{
  const ref=Array.from({length:3},()=>new Float32Array(8))
  ref[2][6]=-6
  const observed=ref.map(a=>a.slice())
  const details={}
  observed[0][2]=-0
  observed[2][7]=1
  assert.deepEqual(rayDifference(ref,observed,2,details),[1,0,1])
  assert.equal(details[0].zeroSign,1)
  assert.deepEqual(details[0].examples[0].bits,[0,2147483648])
  assert.equal(details[2].ship,1)
  assert.deepEqual(details[2].channels,[0,0,0,1])
  assert.equal(details[2].worst.x,1)
  assert.equal(details[2].worst.y,0)
})

test('root miss retains the current hit, ties visit left first, and a sibling consumes one stack entry',()=>{
  const far=1e6
  for(const a of [0,1,2,far,Infinity,NaN])for(const b of [0,1,2,far,Infinity,NaN])for(const hit of [false,true]){
    const old=a<far&&b<far?(b<a?['B','A']:['A','B']):a<far?['A']:b<far?['B']:hit
    const peeled=()=>{
      if(!(a<far||b<far))return hit
      const both=a<far&&b<far,swap=both?b<a:!(a<far)
      const work=[swap?'B':'A']
      if(both)work.push(swap?'A':'B')
      return work
    }
    assert.deepEqual(peeled(),old)
  }
})

test('same-pose validation rejects absent, stale, partial and disjoint samples',()=>{
  const input={modes:['timed'],at:[1],width:320,height:180,arms:['control','gate','open'],rounds:1}
  const make=()=>{
    const pose={whole:true,tiles:{covered:true},active:true,lighting:true,low:true,phase:18,render:[320,180],output:[320,180]}
    const logs=[{errors:[],mode:'timed',done:true,settle:true,gpu:'Apple',frames:[null,pose]}]
    const success=()=>({delta:[0,0,0],repeat:[0,0,0],exact:true,count:8,mismatches:[]})
    const controls={sameSources:true,uniforms:8,stock:success(),shared:success(),fresh:success()}
    const arms=['control','gate'].map(mode=>({mode,...success(),rounds:[[0,1,1,0].map(trial=>({trial,gpuMs:3-trial,wallMs:4-trial}))]}))
    const frame={mode:'timed',index:1,valid:100,roots:[1,0,3,1],size:[160,90],number:50,phase:2,restored:true,controls,arms}
    const data={timer:true,matched:1,frames:[frame],errors:[]}
    return {frame,data,measure:()=>rayResults(logs,data,input)}
  }
  const {measure}=make()
  assert.deepEqual(measure().errors,[])
  assert.deepEqual(measure().rows[0].results.gate.gpu,[{stock:3,trial:2,saved:1}])
  for(const breakIt of [o=>o.frame.number++,o=>o.frame.size[0]++,o=>o.frame.arms.pop(),
    o=>o.frame.roots[0]=-1,o=>o.frame.restored=false,o=>o.data.disjoint=true,
    o=>o.frame.controls.fresh.delta[1]++,o=>o.frame.controls.shared.repeat[2]++,
    o=>o.frame.controls.shared.mismatches.push({name:'roots'}),o=>o.frame.controls.sameSources=false,
    o=>o.frame.arms[1].delta[0]++,o=>o.frame.arms[1].repeat[1]++,
    o=>o.data.pending=1,o=>o.frame.arms[0].rounds[0][0].trial=1]){
    const state=make()
    breakIt(state)
    assert.ok(state.measure().errors.length)
  }
})
