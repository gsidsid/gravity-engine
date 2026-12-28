import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {installCityDepth,verifyCityDepth} from './city-depth.mjs'

const header=kind=>'#version 300 es\n'+['LUMEN','CITY_COVER','CITY_OPAQUE','THIN_INSTANCES',kind].filter(Boolean)
  .map(k=>'#define '+k+'\n').join('')
const material='void main(){applyMaterial();}'
const vertex='void main(){worldPos.y-=fall(worldPos.xyz);gl_Position=viewProjection*worldPos;}'
const pair=kind=>[header(kind)+vertex,header(kind)+material]

test('depth selection is restricted to explicitly requested opaque city shader families',()=>{
  const {select,blank,eligible}=installCityDepth('walls')
  const [vs,fs]=pair('WALL_PANES')
  assert.equal(select(vs,fs),'WALL_PANES')
  for(const key of ['LUMEN','CITY_COVER','CITY_OPAQUE','THIN_INSTANCES','WALL_PANES']){
    assert.equal(select(vs,fs.replace(key,key+'_VARIANT')),undefined)
    assert.equal(select(vs.replace(key,key+' 0'),fs),undefined)
  }
  for(const unsafe of ['discard;','gl_FragDepth=0.;','gl_SampleMask[0]=0;','#define ALPHATEST','#define MOTOR_TRACTION'])
    assert.equal(select(vs,fs+'\n'+unsafe),undefined)
  assert.throws(()=>select(vs.replace('fall','unknown'),fs),/projection/)
  assert.throws(()=>installCityDepth('all'))
  assert.equal(select(...pair('PROFILE_PANES')),undefined)
  assert.equal(installCityDepth('profiles').select(...pair('WALL_PANES')),'WALL_PANES')
  assert.equal(installCityDepth('profiles').select(...pair('PROFILE_PANES')),'PROFILE_PANES')
  assert.equal(installCityDepth('profiles').select(...pair('CITY_SHAPES')),undefined)
  assert.equal(installCityDepth('opaqueCity').select(...pair('CITY_SHAPES')),undefined)
  assert.equal(installCityDepth('opaqueCity').select(...pair()),'other')
  assert.equal(installCityDepth('skyline').select(...pair('CITY_SHAPES')),'CITY_SHAPES')
  assert.equal(blank.match(/out vec4 target/g).length,4)
  assert.doesNotMatch(blank,/texture|discard|gl_FragDepth|applyMaterial/)
  const mesh={visibility:1,isVisible:true,isEnabled:()=>true,hasThinInstances:true,
    metadata:{daylight:{},city:true,streetWall:true,streetInstances:true}}
  assert.ok(eligible(mesh,'WALL_PANES'))
  for(const wrong of [{visibility:0},{isVisible:false},{isEnabled:()=>false},{hasThinInstances:false}])
    assert.equal(eligible({...mesh,...wrong},'WALL_PANES'),false)
  for(const wrong of [{city:false},{daylight:null},{streetWall:false},{cityShapes:{}},{cityEntry:{share:1}}])
    assert.equal(eligible({...mesh,metadata:{...mesh.metadata,...wrong}},'WALL_PANES'),false)
})

test('depth proof rejects a one-bit change, even behind a later opaque surface',()=>{
  const {compare}=installCityDepth('walls')
  const original=new Float32Array([.5,.25,1]),other=original.slice()
  assert.deepEqual(compare(original,other),{covered:2,changed:0})
  new Uint32Array(other.buffer)[1]++
  assert.deepEqual(compare(original,other),{covered:2,changed:1})
  assert.throws(()=>compare(original,other.subarray(1)),/dimensions/)
  assert.throws(()=>compare(new Float32Array([NaN]),other.subarray(0,1)),/Invalid city depth/)
})

// Same shader program, different per-part ordinary uniforms. The stock
// program stays bound to Babylon even when the actual draw uses its twin.
function replay({corrupt=false,expose=false}={}){
  const window={},main={},stock={},live={},target={},traces=[],mask=[]
  let depth=1,current=stock,enabled=true
  const metadata={city:true,streetInstances:true,streetWall:true,daylight:{}}
  class GL{
    VERTEX_SHADER=1;FRAGMENT_SHADER=2;ACTIVE_UNIFORMS=3;ACTIVE_ATTRIBUTES=4;ACTIVE_UNIFORM_BLOCKS=5
    FLOAT=6;TRIANGLES=7;COMPILE_STATUS=8;LINK_STATUS=9
    createShader(type){return {type}}
    shaderSource(s,code){s.text=code}
    compileShader(){} deleteShader(){} getShaderParameter(){return true} getShaderInfoLog(){return ''}
    createProgram(){return {}}
    attachShader(p,s){p[s.type]=s.text}
    linkProgram(){} getProgramInfoLog(){return ''}
    getProgramParameter(_,k){return k===this.ACTIVE_UNIFORMS?1:k===this.LINK_STATUS?true:0}
    getActiveUniform(){return {name:'portTime',size:1,type:this.FLOAT}}
    getUniformLocation(p){return p===stock?live:target}
    getUniform(){return 0}
    uniform1f(loc,value){
      assert.equal(loc,current===stock?live:target)
      current.value=value
    }
    getParameter(){return current}
    useProgram(p){current=p}
    depthMask(){} clearBufferfv(){depth=1}
    colorMask(...values){enabled=values.some(Boolean);mask.push(enabled)}
    isContextLost(){return false}
    getError(){return 0}
    drawElementsInstanced(){
      assert.equal(enabled,false)
      traces.push([current===stock,current.value])
      if(current!==stock){
        assert.equal(current[1],stock[1])
        assert.doesNotMatch(current[2],/applyMaterial/)
      }
      depth=Math.min(depth,current.value+(corrupt&&current!==stock ? .125 : 0))
    }
  }
  const reader=()=>out=>new Float32Array(out.buffer).set([depth,1])
  runInNewContext('('+installCityDepth.toString()+')("walls",reader)',{window,reader,WebGL2RenderingContext:GL,performance})
  const gl=new GL()
  for(const [i,text] of pair('WALL_PANES').entries()){
    const s=gl.createShader(i+1)
    gl.shaderSource(s,text)
    gl.attachShader(stock,s)
  }
  const data=[.5,.25].map((value,i)=>{
    const mesh={metadata,uniqueId:i,thinInstanceCount:i+1,hasThinInstances:true,visibility:1,isVisible:true,isEnabled:()=>true}
    return {indexCount:12,effect:{getUniform:()=>live,getPipelineContext:()=>({program:stock})},
      getMesh:()=>mesh,getRenderingMesh:()=>mesh,getMaterial:()=>({needAlphaBlendingForMesh:()=>false}),
      render(){
        gl.useProgram(stock)
        gl.uniform1f(live,value)
        if(expose)gl.colorMask(true,true,true,true)
        gl.drawElementsInstanced(7,12,5123,0,i+1)
      }}
  })
  const report={rounds:1,samples:Array(3).fill({arm:'primed'})}
  const group={_opaqueSubMeshes:{length:data.length,data}}
  const engine={_currentRenderTarget:main,getColorWrite:()=>true,applyStates(){},wipeCaches(){}}
  const lumen={drawing:true,wide:true,targets:{main,w:2,h:1}}
  try{
    const draw=window.__terrainDepth({scene:{resetCachedMaterial(){}},group,engine,gl,report,lumen})
    for(let i=0;i<3;i++)draw()
  }finally{
    assert.equal(enabled,true)
    assert.equal(current,stock)
  }
  return {report,traces,mask}
}
test('seed uses exactly the selected draws and mirrors changing production uniforms under a physical mask',()=>{
  const {report,traces,mask}=replay()
  assert.deepEqual(mask,Array(5).fill([false,true]).flat())
  assert.deepEqual(traces,[[true,.5],[true,.25],...Array(4).fill([[false,.5],[false,.25]]).flat()])
  verifyCityDepth(report,'walls')
  assert.equal(report.prepass.reference.indices,36)
  assert.equal(report.prepass.depth.covered,1)
  assert.throws(()=>replay({corrupt:true}),/different isolated city depth/)
  assert.throws(()=>replay({expose:true}),/Unexpected city seed/)
  assert.throws(()=>verifyCityDepth(report,'profiles'),/Unverified/)
  for(const tamper of [p=>p.depth.changed++,p=>p.depth.covered=0,p=>p.samples.shift(),
    p=>p.seed.sequence[1][2]++,p=>p.samples[1].families.WALL_PANES.indices++,
    p=>p.samples[0].copies++,p=>p.samples[1].indices++]){
    const changed=structuredClone(report)
    tamper(changed.prepass)
    assert.throws(()=>verifyCityDepth(changed,'walls'),/Unverified/)
  }
})
