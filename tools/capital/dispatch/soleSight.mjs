// WebGL2 fixture only. Compare the two production contact fields under
// the submitted mesh, preserving the physical camera and the actual
// compact wheel, liner and underside. A neutral floor isolates occlusion.
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {Works,library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {fleet,rolling,axles,spec}=await library('../urban/fleet.ts')
const {steerLock}=await library('../motorpool/chassis.ts')
const {coupeHalf}=await library('mobility/workshop/coupePlan.ts')
const {contactFragment}=await library('mobility/motor/contactShader.ts')
const w=new Works()
fleet(w,'ice',17,2)
const {pos,norm,tint,idx}=w.g
const body=[spec[0][1]/2,coupeHalf,rolling[0][1],rolling[0][0]]
const steering=[...axles[0],axles[0][1],0]
const tyres=[]
for(const [first,last,joint,radius] of w.uniforms){
  if(Math.abs(radius-body[3]*.25)>1e-7||!axles[0].some(a=>Math.abs(joint+32+a)<1e-6))continue
  const hand=Math.sign(pos[3*first])
  let tread=0,sidewall=0
  for(let i=first;i<last;i++){
    if(pos[3*i+1]<=.0001)tread=Math.max(tread,hand*pos[3*i])
    sidewall=Math.max(sidewall,hand*pos[3*i])
  }
  assert(tread>body[2]&&sidewall>=tread)
  tyres.push({hand,tread,sidewall,z:-32-joint})
}
assert.equal(tyres.length,4)
const shadow=contactFragment(Math.tan(steerLock))
const a=shadow.indexOf('      // Near the compact chassis'),b=shadow.indexOf('      float fade=',a)
assert(a>0&&b>a)
const controls=[shadow.slice(0,a)+shadow.slice(b),shadow]
const views=[
  [[2.346,1.277,4.049],[0,.613,.163],.831],
  [[2.081,.213,1.152],[.751,.332,1.435],.728],
  [[-3.918,.831,-.178],[0,.653,0],.902],
]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const {jpg,samples}=await page.evaluate(run,{pos,norm,tint,idx,body,steering,controls,views,tyres})
  writeFileSync('sole-sight.jpg',Buffer.from(jpg,'base64'))
  writeFileSync('sole-sight.json',JSON.stringify(samples,null,2))
  console.log(JSON.stringify({tyres,samples},null,2))
  for(const x of samples){
    assert(x.oldBlack>0&&x.newBlack<x.oldBlack,'visible detached umbra outside loaded tread')
    assert(x.oldOuter>0&&x.newOuter<x.oldOuter,'visible detached umbra beyond sidewall')
    assert.equal(x.otherBlack,0,'unclassified detached patch')
    assert(x.axles.every(a=>a.delta<9),'optical projection residual')
  }
}finally{await browser.close()}

function run({pos,norm,tint,idx,body,steering,controls,views,tyres}){
  const w=1360,h=765
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:true})
  if(!gl)throw Error('WebGL2 required')
  gl.disable(gl.DITHER)
  const output=document.createElement('canvas')
  const tw=860,th=484
  output.width=2*tw;output.height=views.length*th
  const ctx=output.getContext('2d')
  ctx.imageSmoothingQuality='high'
  const vhead=['#version 300 es','precision highp float;',
    'uniform vec3 eye,forward,right,up;uniform float zoom;',
    'vec4 clip(vec3 p){vec3 v=p-eye;float t=dot(forward,v);',
    'return vec4(.5625*zoom*dot(right,v),zoom*dot(up,v),1.01*t-.081,t);}'].join('\n')
  const compile=(vp,fp)=>{
    const p=gl.createProgram()
    for(const [code,type] of [[vp,gl.VERTEX_SHADER],[fp,gl.FRAGMENT_SHADER]]){
      const s=gl.createShader(type)
      gl.shaderSource(s,code)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const car=compile(vhead+[
    'layout(location=0) in vec3 point;layout(location=1) in vec3 norm;',
    'layout(location=2) in vec4 tint;out vec3 colour,N;',
    'void main(){gl_Position=clip(point);colour=tint.rgb;N=norm;}'].join('\n'),
    ['#version 300 es','precision highp float;in vec3 colour,N;out vec4 pixel;',
      'void main(){float level=.616+.536*dot(normalize(N),normalize(vec3(.52,1.,.61)));',
      'pixel=vec4(.008+colour*level,1.);}'].join('\n'))
  const under=controls.map(text=>compile(vhead+[
    'out vec2 localPoint;out vec4 body,steering;out float depth;',
    'uniform vec4 chassis,gear;',
    'void main(){vec2 corner=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);',
    'localPoint=corner*(chassis.xy+.68);body=chassis;steering=gear;',
    'vec3 p=vec3(localPoint.x,.008,localPoint.y);depth=length(p-eye);gl_Position=clip(p);}'].join('\n'),
    '#version 300 es\n'+text.replaceAll('varying ','in ').replace('void main(){','out vec4 pixelOut;void main(){').replace('gl_FragColor','pixelOut')))
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  for(const [id,source] of [pos,norm,tint].entries()){
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(source),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id,id===2?4:3,gl.FLOAT,false,0,0)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(idx),gl.STATIC_DRAW)
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0)
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const samples=[]
  for(const [row,[eye,target,fov]] of views.entries()){
    const zoom=1/Math.tan(fov*.5)
    const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    function project(pos){
      const v=sub(pos,eye)
      const t=dot(v,forward),f=h*.5*zoom/t
      return [w*.5+dot(v,right)*f,h*.5-dot(v,up)*f]
    }
    const axles=[]
    for(const s of [-1,1])for(const z of steering.slice(0,2)){
      const p=project([s*body[2],0,z]),q=project([s*body[2],.008,z])
      if(p[0]>=0&&p[0]<w&&p[1]>=0&&p[1]<h)
        axles.push({xy:p.map(Math.round),delta:+Math.hypot(...sub(p,q)).toFixed(4)})
    }
    function bind(p){
      gl.useProgram(p)
      for(const [k,v] of Object.entries({eye,forward,right,up}))gl.uniform3fv(gl.getUniformLocation(p,k),v)
      gl.uniform1f(gl.getUniformLocation(p,'zoom'),zoom)
    }
    const values=[]
    for(const [i,p] of under.entries()){
      gl.clearColor(.72,.75,.74,1)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.bindVertexArray(vao)
      gl.enable(gl.DEPTH_TEST)
      gl.disable(gl.BLEND)
      bind(car)
      gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0)
      const raw=new Uint8Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw)
      gl.bindVertexArray(null)
      bind(p)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform4fv(gl.getUniformLocation(p,'chassis'),body)
      gl.uniform4fv(gl.getUniformLocation(p,'gear'),steering)
      gl.uniform1f(gl.getUniformLocation(p,'air'),0)
      gl.depthMask(false)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      gl.depthMask(true)
      if(gl.getError()!==0)throw Error('draw error')
      const done=new Uint8Array(raw.length)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,done)
      // Preserve the threshold and the raw whole-frame count. The
      // centre of the tray projects to red 56 on this floor, so dark
      // pixels there cannot be evidence of a ring around the tyre.
      // Intersect each visible sample with the submitted 8 mm contact
      // plane. ReadPixels starts at the lower left, unlike project().
      let black=0,outer=0,total=0,rocker=0,other=0
      for(let k=0;k<raw.length;k+=4){
        if(raw[k]!==184||raw[k+1]!==191||done[k]>=57)continue
        total++
        const px=(k/4%w+.5-w*.5)/(h*.5*zoom)
        const py=(Math.floor(k/4/w)+.5-h*.5)/(h*.5*zoom)
        const ray=d=>forward[d]+right[d]*px+up[d]*py
        const f=(.008-eye[1])/ray(1)
        const x=eye[0]+ray(0)*f,z=eye[2]+ray(2)*f
        const tyre=tyres.find(a=>a.hand*x>=0&&Math.abs(a.z-z)<body[3])
        if(tyre&&tyre.hand*x>=tyre.tread){
          black++
          if(tyre.hand*x>=tyre.sidewall)outer++
        }else if(Math.abs(x)<=body[2]&&Math.abs(z)<=body[1])rocker++
        else if(!tyre)other++
      }
      values.push({black,outer,total,rocker,other})
      ctx.drawImage(canvas,i*tw,row*th,tw,th)
    }
    const [a,b]=values
    samples.push({row,allOld:a.total,allNew:b.total,oldBlack:a.black,newBlack:b.black,
      oldOuter:a.outer,newOuter:b.outer,rockerOld:a.rocker,rockerNew:b.rocker,
      otherBlack:b.other,axles})
  }
  return {jpg:output.toDataURL('image/jpeg',.97).split(',')[1],samples}
}
