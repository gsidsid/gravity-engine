import test from 'node:test'
import assert from 'node:assert/strict'
import { terminalOpaque,terminalEvidence } from './terminal-opaque.mjs'
import { cityBound } from './city-bound-page.mjs'

const header='#define LUMEN\n#define PORT_FINISH 3\n#define THIN_INSTANCES\n'
const gate='if(portShare<1.&&fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>=portShare)discard;'
const body=header+'void main(){\n'+gate+'\nshade();}'
function sample(){
  const result=()=>({changed:[0,0,0,0],covered:22,missing:0,added:0,depth:0})
  return {calls:5,indices:300,depth:'clear',hitDepth:22,relinked:result(),opaque:result()}
}

test('the sole accepted fragment edit is removal of the terminal arrival gate',()=>{
  const tool=terminalOpaque('opaque',8),bound=cityBound({},tool)
  assert.ok(bound.selected(header))
  assert.equal(tool.fragment(body),body.replace(gate,''))
  for(const key of ['CITY_COVER','CITY_SHAPES','CITY_OPAQUE','WALL_PANES','PROFILE_PANES','CLIPPLANE2','ALPHATEST']){
    assert.ok(!bound.selected(header+'#define '+key+'\n'))
  }
  assert.ok(!bound.selected(header.replace('3','2')))
  assert.ok(!bound.selected(header.replace('THIN_INSTANCES','INSTANCES')))
  for(const altered of [body.replace('.0671','.0672'),body.replace(gate,''),body+gate,body+'discard;',body+'gl_FragDepth=1.;'])
    assert.throws(()=>tool.fragment(altered))
})

test('no replacement until after launch and a valid same-pose paused proof',()=>{
  assert.throws(()=>terminalOpaque('opaque',5))
  assert.throws(()=>terminalOpaque('blank',8))
  for(const arm of ['stock','opaque']){
    const t=terminalOpaque(arm,8)
    assert.equal(t.begin({ready:0}),undefined)
    assert.equal(t.begin({ready:1}),undefined)
    const row=t.begin({ready:2,frames:[]})
    assert.equal(row.arm,'proof')
    assert.equal(row.proof,'clear')
    assert.equal(t.begin({ready:3}),undefined)
    const bad=sample()
    bad.opaque.changed[3]++
    assert.throws(()=>t.verify(bad))
    assert.equal(t.begin({ready:7}),undefined)
    t.verify(sample())
    const live=t.begin({ready:8,start:987,frames:[]})
    assert.equal(live.arm,arm==='stock'?'general':'candidate')
    assert.equal(t.begin({ready:8,start:987,done:true}),undefined)
  }
})

test('guard uses the live mesh and physical uniform value, and leaves unverified late programs alone',()=>{
  const t=terminalOpaque('opaque',8),lumen={portShare:1},set={},info={}
  class Mesh{
    getClassName(){return 'Mesh'}
    _draw(action){return action()}
  }
  const m=new Mesh()
  m.material={name:'Terminal • shell and glazing'}
  const gl={getUniformLocation:()=>({}),getUniform:()=>1}
  t.install({meshes:[m]},lumen,gl)
  t.read(set,{},info)
  assert.equal(info.shareKind,'uniform')
  assert.equal(info.share,1)
  const row={emptyCalls:0,unprovedCalls:0,unprovedIndices:0}
  m._draw(()=>{
    assert.ok(t.accept(row,set))
    assert.equal(t.accept(row,set,[4,0,0,0,90]),false)
    assert.equal(row.emptyCalls,1)
    t.guard(set)
    assert.equal(t.accept(row,undefined,[4,213,0,0,2]),false)
    assert.equal(row.unprovedCalls,1)
    assert.equal(row.unprovedIndices,426)
    for(const k of ['cityEntry','cityShapes','daylight']){
      m.metadata={[k]:{}}
      assert.throws(()=>t.guard(set))
    }
    m.metadata={}
    lumen.portShare=.99
    assert.throws(()=>t.guard(set))
    lumen.portShare=1
    t.write(set,'uniform1f',[.5])
    assert.throws(()=>t.guard(set))
    t.write(set,'uniform1fv',[[.3,1],1])
    t.guard(set)
    t.write(set,'unexpected',[1])
    assert.throws(()=>t.guard(set))
  })
  assert.equal(t.accept(row,set),false)
})

test('UBO proof checks actual bytes and verifies subsequent CPU slot and sync on draws',()=>{
  const t=terminalOpaque('opaque',8),lumen={portShare:1},set={},info={}
  class Mesh{
    getClassName(){return 'Mesh'}
    _draw(action){return action()}
  }
  const m=new Mesh(),prior={},buffer={},data=new Float32Array([0,0,0,1])
  const ubo={useUbo:true,isSync:true,getData:()=>data,_uniformLocations:{portShare:3}}
  m.material={name:'Terminal • shell and glazing',_uniformBuffer:ubo}
  let bound
  const gl={UNIFORM_BLOCK_INDEX:1,UNIFORM_BUFFER_BINDING:3,
    getUniformLocation:()=>null,getProgramParameter:()=>1,getActiveUniform:()=>({name:'Material.portShare'}),
    getActiveUniforms:(_p,_i,k)=>[k===1?0:12],getActiveUniformBlockParameter:()=>2,
    getIndexedParameter:k=>k===3?buffer:64,getParameter:()=>prior,
    bindBuffer:(_target,x)=>{bound=x},getBufferSubData:(_target,offset,out)=>{
      assert.equal(bound,buffer);assert.equal(offset,76);out[0]=1
    }}
  t.install({meshes:[m]},lumen,gl)
  t.read(set,{},info)
  assert.equal(info.shareKind,'block')
  assert.equal(bound,prior)
  m._draw(()=>{
    t.guard(set)
    ubo.isSync=false
    assert.throws(()=>t.guard(set))
    ubo.isSync=true
    data[3]=0
    assert.throws(()=>t.guard(set))
  })
})

test('one missed switch or any raw color or depth mismatch invalidates evidence',()=>{
  function input(){
    const frame={portShare:1,bound:{index:0,arm:'candidate',switched:5,calls:5,copies:10,indices:300,unprovedCalls:2,unprovedIndices:100}}
    return [{frames:[frame],errors:[]},{family:'TERMINAL_OPAQUE',arms:['opaque'],errors:[],proof:[sample()],
      proofRow:{calls:5,indices:300},programs:[{shareKind:'uniform',share:1}],warmed:4},'opaque']
  }
  assert.equal(terminalEvidence(...input()).matched,5)
  for(const perturb of [
    (l,t)=>t.proof[0].relinked.changed[0]++,
    (l,t)=>t.proof[0].opaque.depth++,
    (l,t)=>t.proof[0].opaque.changed[1]++,
    (l,t)=>t.programs[0].share=.8,
    l=>l.frames[0].bound.switched--,
    l=>l.frames[0].portShare=.7,
  ]){
    const args=input()
    perturb(...args)
    terminalEvidence(...args)
    assert.ok(args[0].errors.length)
  }
})
