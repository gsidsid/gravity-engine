// Hosted proof. Compare the previous close skirt against the relieved
// shape on precisely the same tread. Use with sole.mjs and soleSight.mjs
// to preserve the independent full-mesh and steering checks.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {library} from '../terrace/load.mjs'
const {axles,rolling,spec}=await library('../urban/fleet.ts')
const {contactFragment}=await library('mobility/motor/contactShader.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
const actual=contactFragment(Math.tan(steerLock))
const a=actual.indexOf('        // The rocker'),c=actual.indexOf('        skirt*=',a)
assert(a>0&&c>a)
const control=actual.slice(0,a)+'        float skirt=.706*(1.-smoothstep(-.105,.563,outside));\n'+actual.slice(c)
const state=[...spec.map(([l,w],i)=>[w*.5,l*.5,rolling[i][1],rolling[i][0]]),[.97,coupeHalf,...rolling[0].slice().reverse()]]
const hubs=[...axles,axles[0]].map(a=>[a[0],a[1],a[2]??a[1]])
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const result=await page.evaluate(run,{actual,control,state,hubs,sheet:process.env.SHEET==='1'})
  if(result.png)writeFileSync('keel.png',Buffer.from(result.png,'base64'))
  delete result.png
  console.log(result)
  assert.equal(result.changedControl,0,'noncompact or far changed')
  assert(result.core>.88&&result.drift<.025,'axle contact weakened')
  assert(result.relief>.048&&result.rocker>.042,'wheel cutout or sill not resolved')
  assert(result.flare<.002,'exterior contact leaked')
  assert(result.step<.039,'visible distance discontinuity')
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
  let changedControl=0,core=1,drift=0,relief=1,rocker=1,flare=0,step=0
  for(const [i,[w,l]] of state.entries())for(const depth of [5.6,36,70,164,231]){
    if(depth<36&&w<1.01)continue
    const [a,b]=sample(i,[0,0,w+.68,l+.68],depth,.24)
    for(let j=3;j<a.length;j+=4)if(a[j]!==b[j])changedControl++
  }
  for(const i of [0,4,6])for(const hand of [-1,1]){
    const at=(x,z,bend=0,d=6)=>sample(i,[hand*x,z,.405,.422],d,bend).map(p=>read(p))
    const [a,b]=at(.839,0)
    rocker=Math.min(rocker,b-a)
    for(const axle of hubs[i].slice(0,2)){
      for(const t of [-.38,0,.38]){
        const [u,v]=at(.714,axle,t)
        core=Math.min(core,v)
        drift=Math.max(drift,Math.abs(v-u))
      }
      const [x,y]=at(.839,axle)
      relief=Math.min(relief,x-y)
      for(const z of [0,axle,2.1])flare=Math.max(flare,at(1.56,z)[1])
    }
  }
  for(const z of [0,1.49]){
    let last
    for(let d=12;d<=37;d++){
      const val=read(sample(0,[.839,z,.405,.422],d)[1])
      if(last!==undefined)step=Math.max(step,Math.abs(last-val))
      last=val
    }
  }
  show(sample(4,[0,0,2.617,2.617],6),0)
  show(sample(0,[.714,1.49,.617,.778],6),1)
  show(sample(6,[.714,1.49,.417,.518],6,.38),2)
  return {images,changedControl,core,drift,relief,rocker,flare,step,
    png:sheet?result.toDataURL().split(',')[1]:null}
}
