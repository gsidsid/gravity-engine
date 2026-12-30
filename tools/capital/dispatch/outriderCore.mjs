// Hosted under Node 24. Check the actual 12-float ember records and wet
// road emitters. Only replace the scene-to-pipeline lookup, never serviceLight().
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root} from '../terrace/load.mjs'
const page=new URL('urban/fleet/serviceLight.ts',root)
const lookup=registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===page.href&&spec==='../../light/pipeline')
      return {url:'data:text/javascript,export%20const%20pipelineOf%3Ds%3D%3Es',shortCircuit:true}
    return next(spec,ctx)
  }
})
const {serviceLight}=await import(page)
lookup.deregister()
const {EMBER}=await library('../light/embers.ts')

const {Matrix}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const {lamps}=await library('../urban/fleet/schedule.ts')
const {campLamps}=await library('../urban/fleet/bodyworkCampFrame.ts')
const baseline=[...lamps,...campLamps]
const {camera}=await library('../light/glsl.ts')
const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:.6},air:{sight_m:19000,precipitation:0}}}
const matrix=Matrix.Identity()
const lights=serviceLight({getScene:()=>scene,getWorldMatrix:()=>matrix,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local
const rows={}
for(const slot of [0,1,2,3,4,5,6,7]){
  rows[slot]=[]
  for(const day of [0,1])for(const brake of [0,1]){
    scene.frame.sunward.y=day?.648:-.237
    const p={x:0,y:0,z:0,slope:0,facing:1,brake,model:slot,number:3}
    lights.submit({x:0,z:0,dx:0,dz:1,length:480},p,9)
    lights.finish()
    assert.equal(haze.count,4)
    rows[slot].push(Array.from(haze.data.slice(2*EMBER,4*EMBER)))
  }
}
lights.dispose()
const s=readFileSync(new URL('light/haze.ts',root),'utf8')
function block(start,end){
  const i=s.indexOf(start),j=s.indexOf(end,i+start.length)
  assert(i>=0&&j>i,start)
  return s.slice(i,j)
}
const {coreVertex,coreFragment}=Function('camera',
  block('const sources = String.raw','/** Render pixels')+
  block('const vertexHead =','/** Light that the air')+
  block('const coreVertex =','/** Adds both')+
  '\nreturn {coreVertex,coreFragment}')(camera)
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const report=await page.evaluate(evaluateCores,{rows,baseline,coreVertex,coreFragment})
  console.log(JSON.stringify(report,null,2))
  writeFileSync('outriderCore.json',JSON.stringify(report,null,2))
  assert.deepEqual(report.errors,[])
}finally{await browser.close()}

// Measure only the production light cores before tonemapping, bloom
// and atmospheric transport. A zero here means the guide's material
// owns its own resolved light. The rear lamp and wet paired beams
// are checked independently by outriderAim.
async function evaluateCores({rows,baseline,coreVertex,coreFragment}){
  const {abs,hypot,floor,min,max}=Math
  const unit=v=>{const k=1/hypot(...v);return v.map(x=>x*k)}
  const sub=(a,b)=>a.map((x,j)=>x-b[j]),dot=(a,b)=>a.reduce((c,x,j)=>c+x*b[j],0)
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const w=128,h=96,full=[1456,819],aspect=full[0]/full[1],scene=document.createElement('canvas')
  scene.width=w;scene.height=h
  const gl=scene.getContext('webgl2',{antialias:false,depth:false,preserveDrawingBuffer:true})
  if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('floating targets required')
  const prog=gl.createProgram()
  for(const [kind,body] of [[gl.VERTEX_SHADER,coreVertex],[gl.FRAGMENT_SHADER,coreFragment]]){
    const sh=gl.createShader(kind)
    gl.shaderSource(sh,'#version 300 es\n'+body)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(prog,sh)
  }
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  const loc=k=>gl.getUniformLocation(prog,k)
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  function texture(n,w,h,red,data=null) {
    gl.activeTexture(gl.TEXTURE0+n)
    const t=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,t)
    for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D,0,red?gl.R32F:gl.RGBA32F,w,h,0,red?gl.RED:gl.RGBA,gl.FLOAT,data)
    return t
  }
  const out=texture(4,w,h,false)
  gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out,0)
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer')
  gl.disable(gl.DITHER)
  texture(0,...full,true,new Float32Array(full[0]*full[1]).fill(1))
  texture(1,...full,true,new Float32Array(full[0]*full[1]))
  texture(2,3,1,false)
  gl.uniform2fv(loc('full'),full)
  gl.uniform2f(loc('clip'),.1,10000)
  gl.uniformMatrix4fv(loc('siteToWorld'),false,identity)
  gl.uniform1i(loc('embers'),2)
  const errors=[],close=[],far=[],pixels=new Float32Array(w*h*4)
  const check=(ok,...msg)=>{if(!ok)errors.push(msg)}
  let draws=0
  function draw(row,eye,at,box,day,blocked=false){
    const forward=unit(sub(at,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward)
    const view=[...right,0,...up,0,...forward.map(x=>-x),0,...eye,1]
    // Preserve the full-size field's pixel pitch. Read a small crop
    // centred on the physical lamp, including its off-axis parallax.
    let f=.748
    if(box){
      let mx=0,my=0
      for(const x of box[0])for(const y of box[1])for(const z of box[2]){
        const q=sub([x,y,z],eye)
        const t=dot(q,forward)
        mx=max(mx,abs(dot(q,right))/t)
        my=max(my,abs(dot(q,up))/t)
      }
      f=min(Math.tan(.5515),max(Math.tan(.1175),mx/(aspect*.829),my/.795))
    }
    const q=sub(row.slice(0,3),eye)
    const k=full[1]/(2*f*dot(q,forward))
    const x=floor(.5*(full[0]-w)+k*dot(q,right))
    const y=floor(.5*(full[1]-h)+k*dot(q,up))
    gl.viewport(-x,-y,...full)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,1,gl.RGBA,gl.FLOAT,Float32Array.from(row))
    gl.uniform4f(loc('lens'),aspect*f,f,0,0)
    gl.uniformMatrix4fv(loc('observer'),false,view)
    gl.uniform1i(loc('depthMap'),blocked?1:0)
    gl.uniform4f(loc('beam'),3.912/4100,.73,(day?1:24)/17900,.0001)
    gl.uniform1f(loc('glare'),day?1:1/24)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,pixels)
    if(gl.getError()!==gl.NO_ERROR)throw Error('GL read')
    draws++
    let peak=0,sum=0
    for(let j=0;j<pixels.length;j+=4){
      peak=max(peak,pixels[j]);sum+=pixels[j]
    }
    check(Number.isFinite(sum)&&sum>=0,'invalid core',row)
    return {peak:+peak.toFixed(7),sum:+sum.toFixed(7)}
  }

  const eyes=[
    ['signals',2,1,[1.414,.797,-4.483],[.716,.641,-3.151],[[.416,1.092],[.292,.931],[-3.222,-3.085]]],
    ['workshop',7,-1,[-2.049,1.319,-5.221],[-.929,.984,-3.62],[[-1.215,-.465],[.533,1.258],[-3.667,-3.387]]],
    ['tail',2,1,[4.53,1.486,-6.625],[0,1.025,-.305],[[-1.192,1.164],[0,2.13],[-3.226,3.226]]],
    ['reefer',5,-1,[-1.983,.853,-5.146],[-.646,.684,-3.093]],
    ['pickup',6,1,[2.355,1.287,-4.733],[.763,.805,-2.804]],
    ['estate',4,-1,[-2.15,.865,-4.254],[-.552,.615,-2.42]],
    ['hire',0,1,[2.22,.836,-4.411],[.545,.618,-2.4]],
    ['shuttle',3,-1,[-2.423,1.243,-4.967],[-.688,.734,-2.832]],
    ['sweeper',1,1,[1.934,.86,-4.03],[.649,.629,-2.051]]
  ]
  const side=(slot,hand,day,brake)=>rows[slot][2*day+brake].slice(hand>0?12:0,hand>0?24:12)
  for(const [label,slot,hand,eye,target,box] of eyes)for(const day of [0,1]){
    const row=side(slot,hand,day,1)
    const [x,y,,z]=baseline[slot]
    const old=[x*hand,y,z-.085,96,...row.slice(4,7),.113,0,-.117,-.704,0]
    const previous=draw(old,eye,target,box,day)
    const after=draw(row,eye,target,box,day)
    check(previous.peak>.001,'unregistered comparison',label,day,previous)
    check(after.sum===0,'bright point remains',label,day,after)
    close.push({label,day,previous,after})
  }
  for(const slot of [0,1,2,3,4,5,6,7]){
    const pilot=side(slot,1,0,0),stop=side(slot,1,0,1)
    const at=stop.slice(0,3),eye=at.slice()
    eye[2]-=149
    const running=draw(pilot,eye,at)
    const braking=draw(stop,eye,at)
    const blocked=draw(stop,eye,at,null,false,true)
    check(running.sum>.001&&abs(braking.sum/running.sum-8)<.01,'distant pilot / brake ratio',slot,running,braking)
    check(blocked.sum===0,'near blocker leaked',slot,blocked)
    for(const z of [-149,149])for(const v of [[z,0,0],[0,0,abs(z)]]){
      const sideEye=at.map((x,i)=>x+v[i])
      const loss=draw(stop,sideEye,at)
      check(loss.sum===0,'side or forward core leaked',slot,v,loss)
    }
    for(const d of [4,14,40,73]){
      const pos=at.map((x,i)=>i===2?x-d:x)
      const cover=draw(stop,pos,at)
      check(cover.sum===0,'near pinpoint',slot,d,cover)
    }
    far.push({slot,running,braking,blocked})
  }
  return {draws,close,far,errors}
}
