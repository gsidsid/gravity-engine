// Node 24 + Playwright. Compare the two actual city reflection branches
// on the SEN Mica laminate under its installed gallery light box. A single
// flat ceiling isolates distance/phase error from post and distant light.
// A separate field measurement checks the complete room and scene.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,root,library} from '../terrace/load.mjs'
import {reflectionPath as original} from './aislePath.ts'
const {reflectionPath:modified}=await library('roadlights/radiance.ts')
const {camera,response,sampling}=await library('../light/glsl.ts')
const {salesLayout}=await library('garages/salesPlan.ts')
const {yard}=await library('garages/yard.ts')
const {gallery}=await library('garages/salesKit.ts')
const {presentation}=await library('garages/salesDais.ts')
const {micaRails}=await library('mobility/workshop/micaPlan.ts')
const w=new Works(),a=gallery(yard(w,'ice',100,2),3)
presentation(a)
const car=salesLayout(100,3).cars.find(q=>q.id===14)
const {pos,idx,norm,finish}=w.g
const panes=[]
for(let i=0;i<idx.length;i+=3){
  const k=idx[i]
  if(finish[k*2+1]!==70||norm[k*3+1]>-.99||pos[k*3+1]<3)continue
  const [p,q,r]=Array.from(idx.slice(i,i+3),k=>[pos[3*k]-car.x,pos[3*k+1],pos[3*k+2]-car.z])
  if(Math.max(...[p,q,r].map(v=>Math.abs(v[0])))>car.u)continue
  panes.push([p,q,r])
}
assert.ok(panes.length>=4)
const height=Math.min(...panes.flat().map(v=>v[1]))
assert.ok(height>3&&height<3.3)
const file=readFileSync(new URL('light/passes.ts',root),'utf8')
const start=file.indexOf('vec4 mirrored_('),end=file.indexOf('void main()',start)
assert.ok(start>0&&end>start)
const aboard=file.match(/^bool aboard\(int code\)\{[^\n]+\}$/m)
assert.ok(aboard,'trace classifier missing')
const header=aboard[0]+'\n'+file.slice(start,end)
const [x,y,h,X,Y,H]=micaRails.at(-1)
const plate=[h,H,x,X,y+car.y,Y+car.y]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const data=await page.evaluate(run,{camera,response,sampling,original,modified,header,panes,plate,height})
  console.log(JSON.stringify(data,null,2))
  assert.ok(data.frames===32&&data.pixels>150000)
  assert.ok(data.exact>.04&&data.exact<.58,'missing lamp footprint')
  assert.ok(data.controls===0,'unrelated surface changed')
  assert.ok(data.stdev1<data.stdev0*.4,'reflection still phases with the coarse march')
  assert.ok(data.error1<data.error0*.58&&data.error1<.065,'incorrect optical footprint')
  assert.ok(data.covered>.7&&data.covered<1.15,'dulled or oversized highlight')
}finally{await browser.close()}

function run({camera,response,sampling,original,modified,header,panes,plate,height}){
  const canvas=document.createElement('canvas')
  const W=canvas.width=160,H=canvas.height=80
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
  gl.disable(gl.DITHER)
  const program=gl.createProgram()
  function stage(type,source){
    const s=gl.createShader(type)
    gl.shaderSource(s,source);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s)
  }
  stage(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(v,0.,1.);}')
  stage(gl.FRAGMENT_SHADER,['#version 300 es','precision highp float;precision highp int;',
    'uniform highp sampler2D depthMap,emission,surfaceNormal,surfaceBase,surfaceMeta;',
    'uniform vec2 full;uniform vec4 rail;uniform vec3 levels;uniform int control;',
    'out vec4 report;const float skyGain=0.,skyMips=0.,kindled=1.,sparing=0.;',
    'const vec3 sunward=vec3(0.,1.,0.),sunLight=vec3(0.);',
    'vec3 skyward(vec3 d,float k){return vec3(0.);}',
    camera,response,sampling,header,
    'void main(){',
    '  vec2 u=gl_FragCoord.xy/vec2(160.,80.);vec3 eye=observer[3].xyz;',
    '  vec3 P=vec3((u.x-.5)*1.84*mix(rail.x,rail.y,u.y),mix(levels.x,levels.y,u.y),mix(rail.z,rail.w,u.y));',
    '  vec3 V=normalize(eye-P), N=normalize(vec3(.041*(u.x-.5),rail.z-rail.w,levels.y-levels.x));',
    '  if(control==7)N=normalize(vec3(.6,.02,.8));',
    '  float depth=control==6?26.:eye.z-P.z,lift=.006+.0009*depth;',
    '  float rough=control==4?.22:18./255.;',
    '  int code=control==1?250:control==2?7:control==8?5:255,kind=code&7;',
    '  vec4 meta=vec4(control==3?.65:0.,1.,1.,float(code)/255.);',
    '  vec4 urbanNight=vec4(control==5?0.:1.);vec3 seen=vec3(0.);',
    '  vec3 r=glossLobe(V,N,rough,stratum(gl_FragCoord.xy,3.));',
    '  if(dot(r,N)<=0.)r=reflect(-V,N);',original,
    '  report.r=seen.r;seen=vec3(0.);',modified,
    '  report.g=seen.r;',
    '  vec3 E=reflect(-V,N),A=P+N*lift;float t=(levels.z-A.y)/max(.0001,E.y);',
    '  vec3 v=A+t*E-eye;vec2 at=(v.xy/(-v.z)/lens.xy)*.5+.5;',
    '  report.b=texture(emission,at).r;report.a=1.;',
    '}'].join('\n'))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const loc=k=>gl.getUniformLocation(program,k)
  const w=608,h=384,dx=1.064,dy=.672,pitch=1.358,walk=5.67
  gl.uniform4f(loc('lens'),dx,dy,0,0);gl.uniform2f(loc('clip'),.1,100)
  gl.uniform2f(loc('full'),w,h);gl.uniform4f(loc('rail'),...plate.slice(0,4))
  gl.uniform3f(loc('levels'),plate[4],plate[5],height)
  function texture(unit,key,w,h,data,scalar=false){
    gl.activeTexture(gl.TEXTURE0+unit)
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,scalar?gl.R32F:gl.RGBA8,w,h,0,scalar?gl.RED:gl.RGBA,scalar?gl.FLOAT:gl.UNSIGNED_BYTE,data)
    gl.uniform1i(loc(key),unit)
  }
  const count=w*h,depths=new Float32Array(count),lights=new Uint8Array(count*4)
  const flat=rgba=>{const v=new Uint8Array(4*count);for(let j=0;j<count;j++)v.set(rgba,4*j);return v}
  texture(0,'surfaceNormal',w,h,flat([128,0,0,0]))
  texture(1,'surfaceBase',w,h,flat([0,0,0,0]))
  texture(2,'surfaceMeta',w,h,flat([0,255,255,7]))
  for(let j=0;j<h;j++){
    const d=(height-pitch)/((2*(j+.5)/h-1)*dy)
    depths.fill(d<=0?1:Math.min(1,(1-.1/d)/.999),j*w,(j+1)*w)
  }
  texture(3,'depthMap',w,h,depths,true)
  const edge=(a,b,x,z)=>(x-a[0])*(b[2]-a[2])-(z-a[2])*(b[0]-a[0])
  function inside([a,b,c],x,z){
    const p=edge(a,b,x,z),q=edge(b,c,x,z),r=edge(c,a,x,z)
    return (p>=0&&q>=0&&r>=0)||(p<=0&&q<=0&&r<=0)
  }
  let error0=0,error1=0,exact=0,pixels=0,controls=0,stdev0=0,stdev1=0,frames=0,covered=0
  const data=new Uint8Array(W*H*4)
  for(const x of [-.27,-.039,.111,.32]){
    gl.uniformMatrix4fv(loc('observer'),false,Float32Array.of(1,0,0,0,0,1,0,0,0,0,1,0,x,pitch,walk,1))
    lights.fill(0)
    for(let j=h/2;j<h;j++){
      const d=(height-pitch)/((2*(j+.5)/h-1)*dy),z=walk-d
      if(Math.abs(z)>3)continue
      for(let i=0;i<w;i++){
        const u=x+d*(2*(i+.5)/w-1)*dx
        if(panes.some(p=>inside(p,u,z)))lights[(i+j*w)*4]=255
      }
    }
    texture(4,'emission',w,h,lights)
    const totals=new Float32Array(W*H*4)
    for(let i=0;i<16;i++){
      const control=i<8?0:i-7
      gl.uniform1f(loc('frame'),i);gl.uniform1i(loc('control'),control)
      gl.drawArrays(gl.TRIANGLES,0,3)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(gl.getError()!==gl.NO_ERROR)throw Error('Optical readback failed')
      if(!control)frames++
      for(let k=0;k<data.length;k+=4){
        if(control){controls+=Number(data[k]!==data[k+1]);continue}
        const a=data[k]/255,b=data[k+1]/255,m=data[k+2]>126
        totals[k]+=a;totals[k+1]+=b;totals[k+2]+=a*a;totals[k+3]+=b*b
        error0+=Number((a>.22)!==m);error1+=Number((b>.22)!==m)
        covered+=Number(b>.22);exact+=Number(m);pixels++
      }
    }
    for(let k=0;k<totals.length;k+=4){
      stdev0+=Math.max(0,totals[k+2]-totals[k]**2/8)
      stdev1+=Math.max(0,totals[k+3]-totals[k+1]**2/8)
    }
  }
  return {frames,pixels,exact:exact/pixels,error0:error0/pixels,error1:error1/pixels,covered:covered/exact,
    stdev0:Math.sqrt(stdev0/pixels),stdev1:Math.sqrt(stdev1/pixels),controls}
}
