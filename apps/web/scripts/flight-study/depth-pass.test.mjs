import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {installPrepass,verifyDepth} from './depth-pass.mjs'

const source='#define TILED\nvec2 lots(ivec2 c){return vec2(0.);}\n'+
  'void main(){vec3 p=landPoint;if(p.y<1.)discard;sown=uint(landed);lumenNormal=vec4(1.);image=glimpse.a>0.?seenAround():vec4(0.);}'
test('depth branch follows the original aperture and uses the same position source',()=>{
  const patch=installPrepass('tiles')
  assert.equal(patch('#define TILED\nvoid main(){gl_Position=vec4(0.);}'),undefined)
  const s=patch(source)
  assert.equal(s.indexOf('discard;')<s.indexOf('if(prefillStudy'),true)
  assert.match(s,/image=vec4\(0\.\);return;/)
  assert.throws(()=>patch(source+'discard;'))
  assert.throws(()=>patch(source.replace('sown=uint(landed);','sown=1u;')))
  assert.throws(()=>installPrepass('canopy'))
})

test('the extra depth draws keep their own counts and reset the phase',()=>{
  const switches=[],colors=[]
  class Context{
    TRIANGLES=4
    shaderSource(){} attachShader(){} useProgram(){} drawElements(){}
    getUniformLocation(p,key){return key}
    uniform1i(loc,v){switches.push(v)}
  }
  const window={}
  runInNewContext('('+installPrepass.toString()+')("tiles")',{window,WebGL2RenderingContext:Context,performance})
  const report={},shader={},program={},gl=new Context()
  gl.shaderSource(shader,source)
  gl.attachShader(program,shader)
  const data=['Ground -1:0:2','Contact surface','Sky','Ground 4:2:3'].map(name=>({
    getMesh:()=>({name}),getMaterial:()=>({}),
    render(){gl.useProgram(program);gl.drawElements(4,36,0,0)}
  }))
  const group={_opaqueSubMeshes:{data,length:data.length}}
  const engine={applyStates(){},wipeCaches(){},setColorWrite:v=>colors.push(v)}
  const test=window.__terrainDepth({report,gl,group,engine,scene:{resetCachedMaterial(){}}})
  for(let i=0;i<3;i++)test()
  assert.deepEqual(colors,[false,true,false,true,false,true])
  assert.deepEqual(switches,[1,0,1,0,1,0])
  assert.equal(report.prepass.samples[0].calls,2)
  assert.equal(report.prepass.samples[0].indices,72)
  const counts={...report,rounds:1,samples:Array(3).fill({arm:'primed'})}
  verifyDepth(counts,'tiles')
  assert.throws(()=>verifyDepth(counts,'ground'))
  counts.prepass.samples[1].indices++
  assert.throws(()=>verifyDepth(counts,'tiles'))
})
