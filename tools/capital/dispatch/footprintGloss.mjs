// Hosted. This compiles the real wheel material on WebGL2, without
// starting the game. One cross section for every axle, road ID, paint
// depot, brake state, service number, distance and display profile.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {library,root} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
const {roadLot,roadDemand,trafficPaint}=await library('mobility/trafficPaint.ts')
const port=readFileSync(new URL('light/port.ts',root),'utf8')
const between=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)))
const base=between(port,'float lumenHash(','void lumenTap(')
const rule=between(trafficPaint,'float roadRule(','// Two stamped')
const hub=between(trafficPaint,'void roadHub(','// Mark the actual side hatch')
const branch=between(hub,'    // Only the 343','  }else{\n    // Oxidised bell')
assert.ok(branch.includes('float cured=')&&port.includes('minimumPaint=.0082'))
const before=hub.replace(branch,'').replace('void roadHub(','void beforeHub(')
const axes=[[.343,-1.51],[.343,1.49],[.343,.81],[.417,-1.51],[.343,1.49]]
const names=['inner wall','groove','heel','lug','sidewall','witness','bead']
const input=[]
const info=[]
for(const city of ['alpine','ice','badlands']){
  for(let id=0;id<=17;id++)for(const number of [0,12,20])for(const brake of [0,.5,1])
    for(const [i,[r,z]] of axes.entries())for(const px of [.0032,.023,.048])for(const showroom of [0,1]){
      const raw=roadDemand(roadLot(city,id),number,brake)
      const k=Math.floor(Math.fround(raw)*.5+.25)
      assert.equal(Math.floor((-k-1)/64),id)
      const optical=i<4
      const active=(id===10||id===17)&&i<2&&px<.045
      input.push([raw,r*.25,-32-z,px],[showroom,i,0,0])
      info.push({city,id,number,brake,i,r,z,px,showroom,active,curve:optical})
    }
}
// Use material addresses that occur on the physical casing. The same
// piece moves through two runs with a 1/24 pitch difference.
const probes=[
  [8,11,12,.334], [17,19,20,.319], [34,32,29,.321],
  [52,49,43,.31], [23,25,26,.286], [45,48,48,.289], [29,33,35,.273],
]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const result=await page.evaluate(({input,probes,base,rule,before,hub})=>{
    const w=64,h=Math.ceil(input.length/2/w)
    const canvas=document.createElement('canvas')
    canvas.width=w*probes.length;canvas.height=h
    const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false})
    if(!gl)throw Error('No WebGL2')
    const program=gl.createProgram()
    const compile=(type,body)=>{
      const sh=gl.createShader(type)
      gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+body)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
      gl.attachShader(program,sh)
    }
    compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
    const pigments=probes.map(([r,g,b,rho])=>'vec4('+r+'.,'+g+'.,'+b+'.,'+rho+')').join(',')
    const uniforms='uniform highp sampler2D atlas;vec4 motorLights,fitted;out vec4 outColour;\n#define DEALER_FLOOR\n'
    compile(gl.FRAGMENT_SHADER,uniforms+base+rule+before+hub+
      'const vec4 swatches['+probes.length+']=vec4['+probes.length+']('+pigments+');\n'+
      `void main(){
        ivec2 ij=ivec2(gl_FragCoord.xy);
        int len=swatches.length();
        ivec2 tc=ivec2(2*(ij.x/len),ij.y);
        vec4 g=texelFetch(atlas,tc,0),h=texelFetch(atlas,tc+ivec2(1,0),0);
        motorLights=vec4(h.x*4.,g.x,0.,0.);
        fitted=vec4(0.,0.,h.y<3.5?67.:65.,.826);
        vec4 pigment=swatches[ij.x%len];
        float lot=floor(g.x*.5+.25);
        float phase=.48+mod(float(ij.y),6.)*.087;
        vec3 p=vec3(.829,g.y*4.,-32.-g.z)+pigment.w*vec3(0.,cos(phase),sin(phase));
        vec3 c=pow(pigment.rgb/255.,vec3(2.2)),prev=c;
        bool rubber=h.y<3.5;
        float m=rubber?0.:.92,r=.783,a=1.,m0=m,r0=r,a0=a;
        beforeHub(lot,g.yz,p,g.w,rubber,prev,r0,m0,a0);
        roadHub(lot,g.yz,p,g.w,rubber,c,r,m,a);
        float dif=length(c-prev)+abs(m-m0)+abs(r-r0)+abs(a-a0);
        float e=max(.0082,dot(c,vec3(.3,.6,.1)));
        outColour=vec4(e*23.,r,a,step(.00002,dif));
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.disable(gl.DITHER)
    const atlas=gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D,atlas)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    const data=new Float32Array(w*h*8)
    data.set(input.flat())
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w*2,h,0,gl.RGBA,gl.FLOAT,data)
    gl.useProgram(program)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const pixels=new Uint8Array(canvas.width*canvas.height*4)
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    if(gl.getError())throw Error('probe GL error')
    return Array.from(pixels.slice(0,probes.length*2*input.length))
  },{input,probes,base,rule,before,hub})
  const reports={},issues=[]
  let changed=0,rest=0
  const fail=(...details)=>{if(issues.length<10)issues.push(details)}
  for(let i=0;i<info.length;i++){
    const {active,id,city,px,showroom}=info[i]
    const swatches=names.map((_,j)=>{
      const k=4*(i*names.length+j)
      const [x,y,z,w]=result.slice(k,k+4)
      if(!Number.isFinite(x)||x<=0)fail('black',info[i],j)
      if(w>0)changed++
      else rest++
      if(active!==(w>0))fail('isolation',info[i],j,w)
      return {energy:x/(255*23)*z/255,rough:y/255,ao:z/255}
    })
    if(!active||px>.004||showroom)continue
    const key=city+'/'+id
    const a=reports[key]??={n:0,floor:1,ceiling:0,contrast:99,print:99,grooveRough:1,lugRough:1}
    const [floor,kerf,heel,land,cheek,print]=swatches
    a.n++;a.floor=Math.min(a.floor,floor.energy);a.ceiling=Math.max(a.ceiling,land.energy)
    a.contrast=Math.min(a.contrast,heel.energy/kerf.energy)
    a.print=Math.min(a.print,print.energy/cheek.energy)
    a.grooveRough=Math.min(a.grooveRough,floor.rough)
    a.lugRough=Math.min(a.lugRough,land.rough)
    if(land.energy>.038||floor.energy<.004||heel.energy<1.62*kerf.energy||
      print.energy<1.38*cheek.energy||floor.rough<.72||land.rough<.51)
      fail('street response',info[i],swatches)
  }
  console.log(JSON.stringify({reports,changed,rest,issues},null,2))
  assert.equal(changed,3024)
  assert.equal(rest,99036)
  assert.equal(Object.keys(reports).length,6)
  assert.equal(issues.length,0)
} finally {await browser.close()}
