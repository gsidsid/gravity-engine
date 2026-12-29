// Hosted only, Node 24. Read the actual submitted floor, wheel groups,
// contact quad layout and both fragment paths, including the steering sign.
// The temporary control shader differs by the compact near branch alone.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {root,library,Works} from '../terrace/load.mjs'
const {salesLayout}=await library('garages/salesPlan.ts')
const {place}=await library('../urban/placements.ts')
const {fleet,axles,rolling,spec}=await library('../urban/fleet.ts')
const {chassis}=await library('mobility/workshop/identity.ts')
const {contactFragment}=await library('mobility/motor/contactShader.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
const load=p=>readFileSync(new URL(p+'.ts',root),'utf8')
const mobile=load('urban/carriageways'),code=load('citykit/mobility/motor/contact')
assert.match(mobile,/patch\.place\(matrix,k\*16,gauge,0,range,id\)/)
assert.match(mobile,/contact\.place\(matrix, 16 \* index, gauge, p\.bend, range, id\)/)
const start=code.indexOf('let capacity = 0'),end=code.indexOf('  return { place, commit,',start)
assert(start>0&&end>start)
const uploads={}
const mesh={subMeshes:[{}],setVerticesData(){},setIndices(){},updateVerticesData(k,v){uploads[k]=v}}
const src=stripTypeScriptTypes('function held(){'+code.slice(start,end)+'return {place,commit}}')
const quad=Function('mesh','coupeHalf','chassis','wheels','centers',src+';return held()')(mesh,coupeHalf,spec,rolling,axles)
const target=salesLayout(100,3).cars.find(a=>a.id===17)
assert(target&&Math.abs(target.y-.152)<1e-6)
let residual=0,contactPoints=0
for(const lod of [0,1,2]){
  const w=new Works()
  fleet(w,'ice',17,lod)
  const [r,track]=rolling[0],mask=w.uniforms.filter(([,,v,h])=>Math.abs(h-r*.25)<1e-7&&axles[0].some(z=>Math.abs(v+32+z)<1e-7))
  assert.equal(mask.length,4,'missing rolling group')
  for(const heading of [-31,0,22,87,-148]){
    const a=heading*Math.PI/180
    const mat=new Float32Array(16)
    place(mat,0,target.x,target.y,target.z,Math.cos(a),Math.sin(a))
    quad.place(mat,0,chassis(target.id),0,6**2,17)
    quad.commit()
    const {position:p,car,stations:s}=uploads
    const [x0,z0]=car
    assert(Math.abs(z0-coupeHalf)<1e-6&&Math.abs(car[2]-track)<1e-6)
    for(const [first,last,key] of mask){
      const xs=[],zs=[]
      let low=Infinity
      for(let i=first;i<last;i++){
        const y=w.g.pos[i*3+1]
        if(y>low+1e-5)continue
        if(y+1e-5<low){xs.length=0;zs.length=0;low=y}
        xs.push(w.g.pos[i*3]);zs.push(w.g.pos[i*3+2])
      }
      assert(low<.0001)
      const x=(Math.min(...xs)+Math.max(...xs))*.5,z=(Math.min(...zs)+Math.max(...zs))*.5
      const axis=-32-key
      assert(Math.abs(Math.abs(x)-track)<.012&&Math.abs(z-axis)<.003,'tyre base '+[x,z,axis])
      const u=.5+.5*Math.sign(x)*car[2]/(x0+.68),v=.5+.5*s[axis>0?1:0]/(z0+.68)
      const diff=[]
      for(let j=0;j<3;j++){
        const projected=p[j]*(1-u)*(1-v)+p[j+3]*u*(1-v)+p[j+6]*(1-u)*v+p[j+9]*u*v
        const tire=mat[j+12]+mat[j]*Math.sign(x)*track+mat[j+8]*axis+mat[j+4]*.008
        diff.push(projected-tire)
      }
      residual=Math.max(residual,Math.hypot(...diff))
      contactPoints++
    }
  }
}
assert(residual<.00015)
console.log('tyre axes',contactPoints,'max XZ and 8mm lifted Y residual',residual)
const actual=contactFragment(Math.tan(steerLock))
const a=actual.indexOf('      // Near the compact chassis'),c=actual.indexOf('      float fade=',a)
assert(a>0&&c>a)
const control=actual.slice(0,a)+actual.slice(c)
const state=[...spec.map(([l,w],i)=>[w*.5,l*.5,rolling[i][1],rolling[i][0]]),[.97,coupeHalf,...rolling[0].slice().reverse()]]
const hubs=[...axles,axles[0]].map(a=>[a[0],a[1],a[2]??a[1]])
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const result=await page.evaluate(run,{actual,control,state,hubs,sheet:process.env.SHEET==='1'})
  if(result.png)writeFileSync('sole.png',Buffer.from(result.png,'base64'))
  delete result.png
  console.log(result)
  assert.equal(result.changedControl,0,'noncompact or far changed')
  assert(result.minCore>.875&&result.maxCore<.965,'flat contact')
  assert(result.areaRatio<.48,'wide umbra')
  assert(result.edgeGain>.06&&result.rubberGain>.11,'sill connection or toe falloff')
  assert(result.gradual<.035,'visible level discontinuity')
}finally{await browser.close()}

function run({actual,control,state,hubs,sheet}){
  const size=257,mid=(size-1)/2,canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,premultipliedAlpha:false})
  if(!gl)throw Error('WebGL2 needed')
  gl.disable(gl.DITHER)
  const program=src=>{
    const v=['#version 300 es','precision highp float;',
      'uniform vec4 gauge,joints,frame; uniform float range;',
      'out vec2 localPoint;out vec4 body,steering;out float depth;',
      'void main(){vec2 corner=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);',
      'body=gauge;steering=joints;depth=range;',
      'localPoint=frame.xy+corner*frame.zw;',
      'gl_Position=vec4(corner,0.,1.);}'].join('\n')
    const f='#version 300 es\n'+src.replaceAll('varying ','in ').replace('void main(){','out vec4 result;void main(){').replace('gl_FragColor','result')
    const p=gl.createProgram()
    for(const [type,code] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,code);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const progs=[program(control),program(actual)]
  let images=0
  const sample=(i,frame,depth,turn=0)=>progs.map(p=>{
    gl.useProgram(p)
    gl.uniform4fv(gl.getUniformLocation(p,'gauge'),state[i])
    gl.uniform4fv(gl.getUniformLocation(p,'joints'),[...hubs[i],turn])
    gl.uniform4fv(gl.getUniformLocation(p,'frame'),frame)
    gl.uniform1f(gl.getUniformLocation(p,'range'),depth)
    gl.uniform1f(gl.getUniformLocation(p,'air'),0)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    const data=new Uint8Array(size*size*4)
    gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,data)
    if(gl.getError()!==0)throw Error('readback')
    images++
    return data
  })
  const result=document.createElement('canvas')
  result.width=size*3;result.height=size*2
  const ctx=result.getContext('2d')
  const show=(tiles,col)=>{
    if(!sheet)return
    for(const [row,tile] of tiles.entries()){
      const image=ctx.createImageData(size,size)
      for(let i=0;i<tile.length;i+=4){
        const shade=1-tile[i+3]/255
        image.data.set([216*shade+4,221*shade+4,219*shade+4,255],i)
      }
      ctx.putImageData(image,col*size,row*size)
    }
  }
  const read=(tile,x=0,y=0)=>tile[((mid+y)*size+mid+x)*4+3]/255
  const area=tile=>{let n=0;for(let i=3;i<tile.length;i+=4)n+=tile[i]>204;return n}
  let changedControl=0,minCore=1,maxCore=0,oldArea=0,newArea=0
  for(const [i,[w,l]] of state.entries())for(const depth of [5.6,51,132,226]){
    if(depth<36&&w<1.01)continue
    const [a,b]=sample(i,[0,0,w+.68,l+.68],depth,.24)
    for(let k=3;k<a.length;k+=4)changedControl+=a[k]!==b[k]
  }
  for(const view of [.387,.71,1.38])for(const q of [-1,1])for(const hub of hubs[6].slice(0,2))for(const bend of [-.41,0,.41]){
    const [a,b]=sample(6,[.714*q,hub,.381,view],6,bend)
    oldArea+=area(a);newArea+=area(b)
    minCore=Math.min(minCore,read(b));maxCore=Math.max(maxCore,read(b))
    if(q===1&&!bend&&hub>0&&view===.387)show([a,b],1)
    if(q===1&&bend>0&&hub>0&&view===.387)show([a,b],2)
  }
  show(sample(6,[0,0,2.62,2.62],6),0)
  const midSill=sample(6,[.714,0,.377,.894],6)
  const outward=sample(6,[.891,1.49,.377,.894],6)
  let gradual=0,prev
  for(let j=12;j<=37;j++){
    const [,p]=sample(6,[.862,1.49,.387,.387],j)
    const a=read(p)
    if(prev!==undefined)gradual=Math.max(gradual,Math.abs(a-prev))
    prev=a
  }
  return {images,changedControl,minCore,maxCore,areaRatio:newArea/Math.max(1,oldArea),
    edgeGain:read(midSill[1])-read(midSill[0]),rubberGain:read(outward[0])-read(outward[1]),gradual,
    png:sheet?result.toDataURL().split(',')[1]:null}
}
