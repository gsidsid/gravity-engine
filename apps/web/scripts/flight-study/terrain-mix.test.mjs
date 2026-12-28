import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Script} from 'node:vm'
import {acceptContactDepth,mixSource} from './terrain-mix.mjs'
import {packetRange,decodeMix,mixCoverage,terrainMix,contactQuads} from './terrain-mix-page.mjs'
import {compareSurfaces} from './hidden-page.mjs'

test('release camera probe and original packet inspection serialize together',()=>{
  const source=mixSource({site:'forest',steps:120},60,['terrain'],1)
  assert.match(source,/function inspect\(mesh,contact\)/)
  assert.match(source,/function terrainMix\(/)
  new Script(source)
})

test('accept a live contact seed without clearing its depth or changing earlier draws',()=>{
  const camera={},main={},drawBuffers=[]
  const gl={DRAW_BUFFER0:101,COLOR_ATTACHMENT0:201,NONE:0,getParameter:i=>i+100,
    drawBuffers:value=>drawBuffers.push(Array.from(value))}
  const engine={_gl:gl,_currentRenderTarget:main,getColorWrite:()=>true}
  const scene={getEngine:()=>engine,activeCamera:camera}
  const window={__afterFlightFrame(){},__routeLog:{frames:[]},__hidden:{}}
  const lumen={drawing:true,targets:{main},wide:true,contactDepth:{
    draws:0,seed(count){this.draws+=count;return count},
  }}
  new Script(`(${acceptContactDepth})(1)`).runInNewContext({window})
  window.__afterFlightFrame({camera,lumen,scene})
  assert.equal(lumen.contactDepth.seed(1),1)
  window.__routeLog.frames.push({})
  lumen.contactDepth.seed(0)
  assert.ok(lumen.wide)
  assert.deepEqual(drawBuffers,[])
  lumen.contactDepth.seed(2)
  assert.equal(lumen.wide,false)
  assert.equal(window.__hidden.seeded,2)
  assert.deepEqual(drawBuffers,[[201,0,0,0]])
})

test('recover unique final packet or flag depth ties, including material ties',()=>{
  const labels=[[],[0],[1],[2],[3],[4],[0,4],[3,4],[0,-1]]
  const read=(k,b)=>labels.map(a=>a.some(id=>k==='other'?id<0:id>=0&&
    (k==='terrain'||!!(id&b)===(k==='one'))))
  assert.deepEqual([...decodeMix(labels.length,5,read)],[0,1,2,3,4,5,-1,-1,-1])
  assert.throws(()=>decodeMix(labels.length,5,(k,b)=>k==='zero'?[]:read(k,b)),/Inconsistent/)
})

test('whole extents include tile skirt, moving contact heights and curvature',()=>{
  const m=[1,0,0,0,0,1,0,0,0,0,1,0,10,-2,-10,1],indices=[],position=[]
  const grid={east:[-10],south:[10],indices,position,range:()=>({low:-50,high:30})}
  grid.east[256]=10
  grid.south[256]=40
  const mesh={metadata:{contactRows:grid},getIndices:()=>indices,getVertexBuffer:()=>({getData:()=>position}),
    getWorldMatrix:()=>({m}),getBoundingInfo:()=>({terrainFloor:-36,boundingBox:{
      minimumWorld:{x:0,y:-300,z:0},maximumWorld:{x:20,y:10,z:30},minimum:{y:-8},maximum:{y:12}}})}
  const eye={x:24,y:13,z:30}
  const tile=packetRange(mesh,eye,false)
  assert.equal(tile.nearest,5)
  assert.equal(tile.farthest,Math.hypot(24,49,30))
  const contact=packetRange(mesh,eye,true,'#define BEND 5e-7')
  assert.equal(contact.nearest,4)
  assert.ok(contact.farthest>Math.hypot(24,66,30))
  grid.range=()=>undefined
  assert.deepEqual(packetRange(mesh,eye,true,'#define BEND 5e-7'),{})
  m[3]=1;m[4]=1
  assert.deepEqual(packetRange(mesh,eye,false),{})
})

test('histograms use jittered rays while exclusions require whole-packet bounds',()=>{
  const p=[{calls:1,variant:'general',band:'unknown',contact:true,charted:true,pool:null},
    {calls:2,variant:'ALPINE_TILE',band:'far',charted:true,nearest:480,lowK:277.5,pool:5,woods:.9}]
  const a=mixCoverage([1,0,2,-1],[0,1,.999,.4],p,4,1,[1,1,.75,0],[50,10000])
  assert.equal(a.terrain,2)
  assert.equal(a.ambiguous,1)
  assert.equal(a.groups.contact.histogram[0],1)
  assert.equal(a.groups.tile.histogram.at(-1),1)
  assert.equal(a.groups['tile/without-chart'].winners,1)
  assert.equal(a.groups['tile/without-ponds'].winners,1)
  assert.equal(a.groups['contact/without-roof'],undefined)
  assert.equal(a.groups['contact/without-ponds'],undefined)
})

test('contact model distinguishes a shared derivative group, a primitive boundary, and invisible terrain',()=>{
  const eye=[1,0,0,0,0,0,1,0,0,1,0,0,10.15,1,8,1]
  const mesh=[1,0,0,0,0,1,0,0,0,0,1,0,10,0,8,1]
  const model=mask=>contactQuads(mask,1,[0,0,0,0],2,2,[1,1,0,0],[1,100],eye,mesh,[-2,2],[-2,2])
  assert.deepEqual(model([1,1,1,1]),{total:4,outside:0,edges:0,pixelQuads:1,quads:2,stableQuads:2,
    histogram:[0,0,1,0,0],lanesPerSample:2,lanesPerSampleWithoutEdges:2})
  assert.equal(model([0,1,1,1]).quads,1)
  assert.equal(model([-1,0,2,0]).total,0)
  eye[12]+=10
  assert.equal(model([1,1,1,1]).outside,4)
})

// Four indistinguishable GL calls, a tied pixel, a foreground object, a
// controller touching the contact prepass and one fully hidden submesh.
function fixture(change){
  const w=4,h=1
  const frame=()=>[new Float32Array(16),...Array.from({length:4},()=>new Uint8Array(16))]
  const original=frame(),next=frame(),colour=new Uint8Array(16),depth=new Float32Array([.1,.3,.5,.7])
  new Float32Array(original[4].buffer).set(depth)
  const labels=['TILED','CONTACT_GROUND','TILED','other'],writes=[[0,2],[1,2],[],[3]]
  const gl={LEQUAL:3,drawElements(){for(const i of writes[index])colour[4*i+3]=1},
    readBuffer(){},readPixels(...args){if(args[2]===4)args.at(-1).set(colour)}}
  let index=0
  const engine={_currentEffect:{}},scene={activeCamera:{minZ:.1,maxZ:100,globalPosition:{x:2,y:1,z:0}}}
  const data=labels.map((name,id)=>{
    const m={id}
    return {getMesh:()=>m,render(){engine._currentEffect.defines='#define '+name
      index=id;gl.drawElements(4,6,2,0)}}
  })
  const group={_opaqueSubMeshes:{data,length:data.length},_alphaTestSubMeshes:{data:[],length:0}}
  const draw=()=>data.forEach(p=>p.render())
  draw()
  original[3].set(colour)
  const report={}
  const config={w,h,gl,engine,scene,group,report,draw,original,next,compareSurfaces,
    lumen:{wide:true,lens:[1,1,0,0]},all:[1,2,3,4],clear(){colour.fill(0)},healthy(){},
    read(into){into[3].set(colour);into[4].set(original[4]);if(change==='material')into[3][3]=0},
    pack(out){out.set(original[4]);if(change==='depth')out[0]^=1},
    state:()=>({program:{id:index,label:labels[index]},depth:3,write:true,enabled:true}),
    signature:labels.map((_,i)=>['drawElements',i,3,true,true,true,4,6,2,0])}
  terrainMix(config,()=>({}),decodeMix,mixCoverage,(mesh,contact)=>({id:mesh.id,contact}),['tiles'],1)
  return report.mix
}
test('omissions retain depth oracle and full controls on held geometry',()=>{
  const stats=fixture()
  assert.equal(stats.ambiguous,1)
  assert.equal(stats.terrain,2)
  assert.deepEqual(stats.packets.map(p=>p.winners),[1,1,0])
  assert.deepEqual(stats.ablations[0].samples[0].map(s=>s.calls),[4,2,2,4])
  assert.throws(()=>fixture('depth'),/Final depth/)
  assert.throws(()=>fixture('material'),/Primed stock/)
})

test('a bad candidate is reported separately and later arms require a fresh stock control',()=>{
  let active=0
  const trials=['invalid','control','repeat'].map(mode=>({mode,samples:[],packets:[0],calls:1,strict:true}))
  const before=globalThis.__terrainSwap
  globalThis.__terrainSwap=gl=>({
    trials,scan(){},draw(_k,_arm,send,args){return send.apply(gl,args)},
    begin(log){assert.equal(active,0);active=1;if(log.mode==='invalid')throw Error('candidate rejected')},
    end(){active=0},
  })
  try{
    fixture()
    assert.match(trials[0].error,/candidate rejected/)
    assert.ok(trials.every(t=>t.restored))
    assert.deepEqual(trials.slice(1).map(t=>t.samples[1].map(s=>s.arm)),[
      ['trial','clone','clone','trial'],['clone','trial','trial','clone'],
    ])
    assert.equal(active,0)
  }finally{
    if(before)globalThis.__terrainSwap=before
    else delete globalThis.__terrainSwap
  }
})

test('noise trials require a visible negative control and restore stock before the exact candidate',()=>{
  const before=globalThis.__terrainSwap
  const trials=['no-hash','noise-packed'].map(mode=>({mode,samples:[],packets:[0,1],calls:2,strict:mode==='noise-packed'}))
  globalThis.__terrainSwap=gl=>({
    trials,scan(){},draw(_k,_arm,send,args){return send.apply(gl,args)},begin(){},end(){},
  })
  try{
    fixture()
    assert.match(trials[0].error,/Zeroed terrain hash/)
    assert.equal(trials[1].error,undefined)
    assert.equal(trials[1].exact,true)
    assert.equal(trials[1].winners,2)
    assert.ok(trials.every(t=>t.restored))
  }finally{
    if(before)globalThis.__terrainSwap=before
    else delete globalThis.__terrainSwap
  }
})
