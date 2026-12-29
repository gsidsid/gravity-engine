// Hosted GL and profile checks for off-camera reflection on occupied city streets.
import { library } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { readFileSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const { StreetFaces,streetFacing }=await library('roadlights/streetscape.ts')
const { streetOutlook }=await library('tenants/returnsOutlook.ts')
const { streetPlan }=await library('projectors/plan.ts')
const raw=JSON.parse(readFileSync(process.argv[2],'utf8')), city=streetPlan(raw.capital??raw)
const theme=['alpine','badlands','ice'][city.gate[6]]
const survey=streetOutlook(city)
const sheet=new StreetFaces()
const sights={
 alpine:[[-3472,361.65,2583],[-3594.76,337.65,940.8],[-4631.36,361.72,-382.15]],
 ice:[[-1603.04,481.65,-3859.35],[-3699.38,361.65,2319.93]],
 badlands:[[8190.17578,361.32686,6690.95117],[8273.97833,361.53861,6634.9815],[8940.1768,361.09,6282.7951]]
}
const directions=Array.from({length:240},(_,j)=>{const t=j*Math.PI/24;return [Math.cos(t),.064+.16*Math.floor(j/48),Math.sin(t)]})
const sites=sights[theme].map(([x,y,z])=>{
 sheet.update({x,y,z},survey.nearby)
 assert(sheet.count<=14)
 return {x,y,z,n:sheet.count,field:Array.from(sheet.rows)}
})
assert(sites.some(q=>q.n>0))
const fixtures=[]
for(let a of [0,.64,Math.PI/2,-1.236]){
 const c=Math.cos(a),s=Math.sin(a),x=-4651.22,z=1593,y=360
 const m=new StreetFaces()
 const walls=[[x+18*s,z+18*c,7,4,355,24,c,s],[x,z,4,5,302,90,c,s]]
 for(let j=0;j<24;j++)walls.push([x+96*c+j*s,z-96*s+j*c,4,5,361,8,c,s])
 m.update({x,y,z},()=>walls.reverse())
 assert.equal(m.count,14)
 assert.equal(m.rows[6],302)
 const current=Array.from(m.rows)
 m.update({x:x+.1,y,z},()=>{throw Error('repacked from a sub-metre eye change')})
 assert.deepEqual(current,Array.from(m.rows))
 m.update({x,y,z})
 assert.equal(m.count,0)
 fixtures.push({x,y,z,c,s,n:14,field:current})
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const rows=await page.evaluate(({sites,fixtures,directions,code})=>{
  const e=document.createElement('canvas')
  e.width=48;e.height=5
  const g=e.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true})
  const p=g.createProgram()
  const v='void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,0.,1.);}'
  const f=`
  const float skyGain=2.9,skyMips=4.;
  const vec3 sunward=vec3(.1,.622,.776),sunLight=vec3(3.,2.915,2.7);
  vec3 skyward(vec3 axis,float res){return vec3(.179,.218,.293)*(.83+.17*axis.y);}
  uniform vec4 urbanNight;
  `+code+`
  uniform vec3 start,checkRay;
  uniform float stopAt;
  out vec4 pixel;
  void main(){
    float a=floor(gl_FragCoord.x)*3.14159265/24.;
    vec3 dir=length(checkRay)>.1?checkRay:vec3(cos(a),.064+.16*floor(gl_FragCoord.y),sin(a));
    vec3 q=start-vec3(0.,dot(start.xz,start.xz)*blockField.y,0.);
    pixel=streetElevation(q,normalize(dir),.151,stopAt);
  }`
  for(const [mode,s]of [[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){
    let m=g.createShader(mode);g.shaderSource(m,'#version 300 es\nprecision highp float;\n'+s);g.compileShader(m)
    if(!g.getShaderParameter(m,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(m))
    g.attachShader(p,m)
  }
  g.linkProgram(p)
  if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
  g.useProgram(p);g.disable(g.DITHER)
  const at=n=>g.getUniformLocation(p,n)
  function sample({x,y,z,n,field},limits=160,ray=[0,0,0],light=0){
    g.uniform3f(at('start'),x,y,z)
    g.uniform3fv(at('checkRay'),ray)
    g.uniformMatrix4fv(at('blockFrame'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    g.uniform3f(at('blockField'),n,.5/530000,.82)
    g.uniform4fv(at('blockRow'),field)
    g.uniform4f(at('urbanNight'),light,0,0,0)
    g.uniform1f(at('stopAt'),limits)
    g.drawArrays(g.TRIANGLES,0,3)
    const d=new Uint8Array(4*48*5)
    g.readPixels(0,0,48,5,g.RGBA,g.UNSIGNED_BYTE,d)
    if(g.getError()!==0)throw Error('GL error')
    return d
  }
  for(let m of fixtures){
    const {c,s}=m
    for(const [l,r,a]of [[16,[s,0,c],255],[12,[s,0,c],0],[79,[-s,0,-c],0],[82,[s,2,c],0],[19,[s,-.44,c],0]]){
      let d=sample(m,l,r);if(d[3]!==a)throw Error('azimuth '+JSON.stringify([m.c,m.s,l,r,d.slice(0,4),a]))
    }
    if(sample({...m,n:0},38,[s,0,c])[3])throw Error('stale rows')
  }
  return sites.map(m=>{
    let day=sample(m),night=sample(m,160,[0,0,0],1)
    const gains=directions.map((_,i)=>day[4*i+3])
    const hits=gains.filter(x=>x>10).length
    let energy=0,detail=new Set()
    for(let i=0;i<day.length;i+=4){
      if(day[i+3]<10)continue
      energy+=night[i]-day[i]
      detail.add(day[i]+256*day[i+2])
    }
    return {x:m.x,z:m.z,faces:m.n,hits,tones:detail.size,light:energy}
  })
 },{code:streetFacing,sites,directions,fixtures})
 console.log(theme,rows,'rotated gate, occluder, inside, below-deck, empty, sky passed')
 assert(rows.some(q=>q.hits>4&&q.tones>2&&q.light>0))
 writeFileSync('facing-'+theme+'.json',JSON.stringify({sites,rows},null,1))
}finally{await browser.close()}
