import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compareHistory} from './pixel-history.mjs'

const compare=Function('return ('+compareHistory.toString()+')')()
function frame(w=4,h=4,near=1,far=9){
  const n=w*h
  const original=[new Float32Array(4*n),...Array.from({length:4},()=>new Uint8Array(4*n))]
  const projection=[1,0,0,0,0,1,0,0,0,0,-(near+far)/(far-near),-1,0,0,-2*near*far/(far-near),0]
  const depth=new Float32Array(original[4].buffer)
  for(let i=0;i<n;i++){
    original[2][i*4]=i+1
    original[3][i*4+3]=1
  }
  // Project a front-facing plane z = -4 through the perspective matrix.
  depth.fill(.5+.5*(-4*projection[10]+projection[14])/4)
  return {w,h,near,far,original,depth,eye:[0,0,0],sight:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],
    projection,toOld:projection.slice()}
}

test('identity, real perspective, complete 2×2 groups only',()=>{
  const f=frame(5,3)
  const {total,classes,quads}=compare(f,f)
  assert.equal(total.pixels,15)
  assert.equal(total.depthExact,15)
  assert.equal(total.all,15)
  assert.deepEqual(classes.opaque,total)
  assert.deepEqual(quads,{groups:2,eligible:2,overlap:2,base:2,material:2,all:2,loose1:2,loose4:2})
  const far=frame(5,3,.025,14000)
  assert.equal(compare(far,far).total.depthExact,15)
})

test('current view inverse, translated eye and old projection, bottom-left orientation',()=>{
  const a=frame(),b=frame()
  // +90° current camera roll. New sensor (x,y) is old (y,3-x).
  a.eye=b.eye=[5,3,0]
  a.sight=[0,1,0,0,-1,0,0,0,0,0,1,0,3,-5,0,1]
  b.sight[12]=-5
  b.sight[13]=-3
  a.toOld[12]=-5
  a.toOld[13]=-3
  for(let i=0;i<16;i++)a.original[2][4*i]=1+Math.floor(i/4)+4*(3-i%4)
  assert.equal(compare(a,b).total.all,16)
  a.toOld[12]+=2
  assert.equal(compare(a,b).total.all,0)
})

test('old camera translates right by one pixel at four metres and changes clipping planes',()=>{
  const a=frame(),b=frame(4,4,2,18)
  b.eye[0]=2
  b.sight[12]=-2
  a.toOld=b.projection.slice()
  a.toOld[12]=-2
  for(let i=0;i<16;i++)a.original[2][4*i]=i
  const {total,quads}=compare(a,b)
  assert.equal(total.outside,4)
  assert.equal(total.depthExact,12)
  assert.equal(total.all,12)
  assert.equal(quads.all,2)
})

test('old axial w changes on a backward dolly, even with framing held fixed',()=>{
  const a=frame(),b=frame()
  b.eye[2]=4
  b.sight[14]=-4
  b.projection[0]=b.projection[5]=2
  a.toOld=b.projection.slice()
  a.toOld[14]-=4*b.projection[10]
  a.toOld[15]=4
  b.depth.fill(.984375)
  assert.equal(compare(a,b).total.depthExact,16)
  b.depth.fill(.84375)
  assert.equal(compare(a,b).total.occluded,16)
})

test('different jitter on both cameras, no search for a more convenient neighbour',()=>{
  const a=frame(),b=frame()
  a.projection[8]=.5
  a.toOld[9]=b.projection[9]=-.5
  for(let i=0;i<16;i++)a.original[2][4*i]+=5
  const {total}=compare(a,b)
  assert.equal(total.all,9)
  assert.equal(total.outside,7)
  b.original[2][4*4]=b.original[2][4*5]
  b.original[2][4*5]=200
  assert.equal(compare(a,b).total.all,8)
})

test('different raster sizes and a source depth outside the old frustum',()=>{
  const a=frame(2,2),b=frame(4,4)
  for(const [i,j] of [5,7,13,15].entries())a.original[2][4*i]=j+1
  assert.equal(compare(a,b).total.all,4)
  a.toOld[15]=-5
  assert.equal(compare(a,b).total.outside,4)
})

test('motion flags, prelit overlays, sky and noncandidate materials cannot inflate coverage',()=>{
  const a=frame(),b=frame()
  const ids=[0,0,1,2,3,4,5,6,7,9,17,249,1,1,1,1]
  for(const f of [a,b]){
    ids.forEach((id,i)=>{f.original[3][i*4+3]=id})
    f.depth[0]=1
    f.original[0][4*12+3]=1
    f.depth[13]=.9999998
  }
  const {total,classes,quads}=compare(a,b)
  assert.equal(total.excluded,10)
  assert.equal(total.far,1)
  assert.equal(total.all,5)
  for(const name of ['sky','glazing','foliage','liquid','froth','ship','moving','restless'])
    assert.equal(classes[name].excluded,1)
  assert.equal(classes.legacy.excluded,2)
  assert.equal(classes.snow.all,1)
  assert.equal(classes.heated.all,1)
  assert.equal(quads.eligible,0)
})

test('single rejection reason per pixel and independent depth agreement counts',()=>{
  const a=frame(),b=frame()
  b.depth[0]=1
  b.depth[1]=.5625
  b.depth[2]=.984375
  b.original[3][4*3+3]=2
  b.original[0][4*4+3]=1
  b.depth[5]=.5+.5*(1.25-2.25/4.05)
  const {total,quads}=compare(a,b)
  assert.equal(total.oldSky,1)
  assert.equal(total.occluded,1)
  assert.equal(total.behind,1)
  assert.equal(total.otherClass,2)
  assert.equal(total.overlap,11)
  assert.equal(total.depthTight,10)
  assert.equal(total.depthExact,10)
  assert.equal(quads.overlap,2)
})

test('exact emission bits, split octahedral bytes, roughness and metadata',()=>{
  const a=frame(),b=frame()
  b.original[1][0]+=1
  b.original[2][4*2+3]+=4
  b.original[2][4*8]+=5
  b.original[0][4*10]=-0
  const {total,quads}=compare(a,b)
  assert.equal(total.normal,15)
  assert.equal(total.rgb,15)
  assert.equal(total.rough,15)
  assert.equal(total.base,14)
  assert.equal(total.material,13)
  assert.equal(total.emission,15)
  assert.equal(total.all,12)
  assert.equal(total.loose1,13)
  assert.equal(total.loose4,14)
  assert.deepEqual(quads,{groups:4,eligible:4,overlap:4,base:2,material:1,all:0,loose1:1,loose4:2})
  b.original[3][0]++
  b.original[3][5]++
  b.original[3][10]++
  const again=compare(a,b)
  assert.equal(again.total.meta,13)
  for(const name of ['metal','sun','ao'])assert.equal(again.total[name],15)
  assert.equal(again.quads.loose4,0)
})

test('reject malformed buffers, unsupported projections and nonfinite data',()=>{
  const a=frame(),b=frame()
  for(const patch of [{near:0},{far:0},{near:.5},{projection:a.sight},{logDepth:true},
    {toOld:null},{sight:a.projection},{eye:[NaN,0,0]},{w:3},{original:a.original.slice(1)}])
    assert.throws(()=>compare({...a,...patch},b),/Invalid history/)
  b.depth[10]=NaN
  assert.throws(()=>compare(a,b),/depth/)
  b.depth[10]=0
  b.original[0][11]=Infinity
  assert.throws(()=>compare(a,b),/emission/)
})
