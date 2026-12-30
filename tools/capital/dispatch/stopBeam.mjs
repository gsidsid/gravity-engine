// Node 24. Same lookup substitute as jambLight, with the actual emitter
// writer, vehicle schedule, thermal power, direction and float upload.
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root,Works} from '../terrace/load.mjs'
const page=new URL('urban/carriageways/lighting.ts',root)
const lookup=registerHooks({
  resolve(spec,ctx,next){
    if(ctx.parentURL===page.href&&spec==='../../light/pipeline')
      return {url:'data:text/javascript,export%20const%20pipelineOf%3Ds%3D%3Es',shortCircuit:true}
    return next(spec,ctx)
  }
})
const {spill}=await import(page)
lookup.deregister()
const {EMBER}=await library('../light/embers.ts')
const {Matrix}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const {lowBeam,rearLamp}=await library('mobility/motor/contactLight.ts')
const {coachSlot}=await library('mobility/workshop/identity.ts')
const {abs,max,min,hypot,cos,sin,PI}=Math
const issues=new Set(),check=(ok,...msg)=>{if(!ok&&issues.size<32)issues.add(msg.join(' '))}
const hazeSource=readFileSync(new URL('light/haze.ts',root),'utf8').replace(/\s/g,'')
check(hazeSource.includes('lobe=max(0.,-dot(e.axis,to/d))+.25*(1.-share)'), 'updated light law, revisit fixture')
const scene={lamps:new Set(),haze:{local:new Set()},frame:{sunward:{y:0},air:{sight_m:3000,precipitation:0}}}
const m=Matrix.Identity()
const effects=spill({getScene:()=>scene,getWorldMatrix:()=>m,onDisposeObservable:{addOnce(){}}})
const [haze]=scene.haze.local,beams=[...scene.lamps],{data}=haze

// Use the production surface-light writer across the entire pool and
// reuse both slots. Aperture, overlap and energy are independent tests.
const {lamps:seats}=await library('../urban/fleet/schedule.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {surfaceLamp}=await library('mobility/motor/contactLight.ts')
const {lampsGLSL,light}=await library('../light/lamps.ts')
const {fleet}=await library('../urban/fleet.ts')
const {Vector3}=await import(new URL('../../node_modules/@babylonjs/core/Maths/math.vector.js',root))
const sharp=process.env.SHEET==='1'&&createRequire(new URL('station.ts',root))('sharp')
const coord=(v,p)=>v.asArray().map((u,i)=>u-p.asArray()[i])
const row=new Float64Array(6)
let points=0,shifts=0,seen=new Set(),dev=0
const road=[.87,1.02,1.19],stop=[3.96,.181,.042]
for(const [sun,sight_m,precipitation] of [[-.26891,580.645,.2214],[.8,2e4,.02],[.055,687,.49]]){
  Object.assign(scene.frame,{sunward:{y:sun},air:{sight_m,precipitation}})
  const dip=lowBeam(sun,scene.frame.air)
  for(const yaw of [0,1.56,2.873,-1.067])for(const [grade,bank] of [[0,0],[.158,.066],[-.148,-.069]]){
    const p={x:47,y:19,z:93,grade,bank,dx:sin(yaw),dz:cos(yaw),brake:.328}
    const pitch=1/hypot(1,p.grade)
    for(const id of [0,4,1,3,5,2,0])for(let n=0;n<32;n++){
      const cars=[{id,number:n,range:24,p,local:true},{id,number:31-n,range:58,p,local:false}]
      effects.update(cars)
      check(haze.count===8,'emitter count')
      for(let j=0;j<2;j++)for(let e=0;e<2;e++){
        const c=cars[j],slot=(id===0||id===4)?coachSlot(id,c.number,!c.local):id
        seen.add(slot)
        const [gap,h,front,back]=slot===17?coupeLamps:seats[id],s=e?-1:1
        lampPair(row,p,gap,h,(e?back:front)+s*.085,pitch)
        const sample=a=>{
          const out=new Vector3(),t=a*pitch
          surfaceLamp(out,m,row[0]+t*p.dx*s,row[1]+t*(s*grade-.08),row[2]+t*p.dz*s)
          return out
        }
        const beam=beams[j*2+e],a=sample(0),b=sample(e?.43:3.56)
        const split=slot===0&&!e
        const short=split?gap:0
        if(split)shifts++
        const diff=hypot(...coord(beam.from,sample(short)))+hypot(...coord(beam.to,b))
        dev=max(dev,diff)
        const half=beam.opticalPair
        check(abs(half[0]-row[3])+abs(half[1]-row[4])+abs(half[2]-row[5])<1e-6 &&
          abs(half[3]-(e?-1:1+short))<1e-6,'camber',id,slot,e)
        check(diff<.00002,'datum',id,j,e,slot,diff)
        check(beam.reach===(e?2.97:7.42),'reach',slot)
        check(abs(beam.radius**2-.32**2)<1.e-6,'footprint',slot)
        const amount=e?rearLamp(p.brake,dip):630*dip
        for(let i=0;i<3;i++)check(abs(beam.color[i]-(e?stop:road)[i]*amount*.000057)<1.e-8,'changed power',slot)
        points++
      }
    }
  }
}
check(seen.has(10)&&seen.has(17)&&shifts>500,'missing control')
console.log({points,shifts,seen:[...seen],dev})
// The actual recorded night pass in frost, with both ends of the old
// centre-line strip for registration. Derive the observer in local metres.
const survey={front:[7257.507070568,-2044.024308983,736.348481639],rear:[7256.167653971,-2044.018193975,741.227986038],
    observer:[7253.81542969,-2043.23071289,733.37817383]}
const dx=(survey.front[0]-survey.rear[0])/5.06,dz=(survey.front[2]-survey.rear[2])/5.06
const ex=survey.observer[0]-survey.front[0],ez=survey.observer[2]-survey.front[2]
const view=[ex*dz-ez*dx,survey.observer[1]-survey.front[1]+.594,2.53+ex*dx+ez*dz]
check(abs(hypot(dx,dz)-1)<.0001,'datum rotation')
const number=Array.from({length:32},(_,k)=>k).find(n=>coachSlot(0,n,false)===0)
Object.assign(scene.frame,{sunward:{y:-.26891},air:{sight_m:580.645,precipitation:.2214}})
effects.update([{id:0,number,range:36,local:true,p:{x:0,y:0,z:0,dx:0,dz:1,grade:0,bank:0,brake:0}}])
const [active]=beams
const holder=new Map(),sink={
  setFloat(k,v){holder.set(k,v);return this},
  setFloatArray3(k,v){holder.set(k,Array.from(v));return this},
  setFloatArray4(k,v){holder.set(k,Array.from(v));return this}
}
const eye=new Vector3(1,1,1)
const pole=(i)=>({from:new Vector3(i+15,11,5),to:new Vector3(i+16,11,5),color:[78,68,71],radius:.73,reach:40,shielded:true,splitMedian:true})
const poles=Array.from({length:9},(_,i)=>pole(i))
light(sink,[...poles,...beams],eye)
const aliased=holder.get('lampPair')
check(holder.get('lamps')===8 && aliased.filter((x,j)=>j%4===3&&x!==0).length===2,'crowded head/stop allocation')
light(sink,poles,eye)
check(holder.get('lampPair').every(v=>v===0),'pair attribute leaked to a mast')
light(sink,beams,eye)
const touch=holder.get('lampPair')
check(holder.get('lamps')===2&&touch[3]>1&&touch[7]===-1,'head stop selection')

const occupied=Array.from({length:8},(_,i)=>({...pole(i),shielded:false,splitMedian:false}))
for (const [test,sources,wanted] of [
 ['protected',occupied,0],
 ['mixed',occupied.slice(0,7).concat(poles[0]),1],
 ['near',poles.map((v,j)=>({...v,from:new Vector3(.64+j*.02,1,1)})),0],
]){
  light(sink,[...sources,...beams],eye)
  const rated=holder.get('lampPair').filter((v,j)=>j%4===3&&v!==0)
  check(rated.length===wanted,test,'bad selection',rated.length)
}
const off={...beams[0],from:new Vector3(23.001,1,1)}
light(sink,[...poles.map((p,i)=>({...p,from:new Vector3(27+i,1,1)})),off],eye)
check(holder.get('lampPair').every(x=>x===0),'displaced street lights beyond reach')
function mount(brake){
  effects.update([{id:0,number,range:36,local:true,p:{x:0,y:0,z:0,dx:0,dz:1,grade:0,bank:0,brake}}])
  light(sink,beams,eye)
  const trim=(name,len)=>holder.get(name).slice(len,2*len)
  const r={from:trim('lampFrom',4),to:trim('lampTo',4),colour:trim('lampColor',3),optics:trim('lampPair',4)}
  check(r.optics[3]===-1&&r.colour[0]>r.colour[1]*20,'brake pair register',brake)
  return r
}
const before=mount(0),after=mount(1)
console.log({before,after})
effects.update([])
check(beams.every(l=>l.reach===0),'lingering beam')
effects.dispose()
const W=252,H=124,cells=W*H
// Sample the actual nearest triangle over the central plate, both
// lamp surrounds, upper radiator, pressing and camera. Exclude the
// projecting car's own LEDs: the fixture was captured in clear air.
const theme=(process.env.THEMES??'ice').split(',')[0]
const kit=new Works()
fleet(kit,theme,0,2)
const P=new Float32Array(cells*4),N=new Float32Array(cells*4)
const {pos,idx,norm,uv}=kit.g
const sx=x=>(x+1.008)*125, sy=y=>(y-.021)*125
const at=(v,i)=>v.slice(i*3,i*3+3)
for(let j=0;j<idx.length;j+=3){
  const ids=idx.slice(j,j+3)
  const [p,q,u]=ids.map(i=>at(pos,i))
  if(min(p[2],q[2],u[2])> -2.28)continue
  const a=q[0]-p[0],b=q[1]-p[1],c=u[0]-p[0],d=u[1]-p[1],det=a*d-b*c
  if(abs(det)<1.e-10)continue
  const band=Math.floor((-4-uv[2*ids[0]+1])*.5)
  const off=band!==5&&band!==9
  for(let y=max(0,Math.floor(sy(min(p[1],q[1],u[1]))));y<min(H,Math.ceil(sy(max(p[1],q[1],u[1]))));y++)
    for(let x=max(0,Math.floor(sx(min(p[0],q[0],u[0]))));x<min(W,Math.ceil(sx(max(p[0],q[0],u[0]))));x++){
      const px=(x+.5)/125-1.008,py=.021+(y+.5)/125,rx=px-p[0],ry=py-p[1]
      const v=(rx*d-ry*c)/det,w=(ry*a-rx*b)/det,l=1-v-w
      if(min(l,v,w)<-1.e-7)continue
      const z=p[2]*l+q[2]*v+u[2]*w,k=4*(x+y*W)
      if(z>=P[k+2])continue
      P.set([px,py,z,off?1:0],k)
      for(let r=0;r<3;r++)N[k+r]=l*norm[3*ids[0]+r]+v*norm[3*ids[1]+r]+w*norm[3*ids[2]+r]
    }
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const tab=await browser.newPage()

 const compare=[]
 const samples=await tab.evaluate(({W,H,lampsGLSL,fixtures,eye,positions,normals})=>{
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H*6
  const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false})
  const prog=gl.createProgram()
  function compile(type,s){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,'#version 300 es\nprecision highp float;precision highp int;\n'+s)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(prog,sh)
  }
  compile(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}')
  compile(gl.FRAGMENT_SHADER,lampsGLSL+`
    uniform highp sampler2D location,shading;
    uniform vec3 camera;
    out vec4 colour;
    void main(){
      ivec2 dim=textureSize(location,0),i=ivec2(gl_FragCoord.xy);
      int mode=i.y/dim.y;
      i.y%=dim.y;
      vec4 q=texelFetch(location,i,0);
      vec3 P=q.xyz,N=texelFetch(shading,i,0).xyz;
      vec3 eye=mode==1?vec3(0.,1.21,-7.4):mode==2?vec3(-camera.x,camera.y,camera.z):camera;
      bool road=mode>=4;
      if(road){
        vec2 uv=(vec2(i)+.5)/vec2(dim);
        P=vec3(4.*(uv.x-.5),0.,-2.45-4.*uv.y);
        N=vec3(0.,1.,0.);
        if(mode==5)eye=vec3(.8,1.31,-6.7);
      }else if(q.w<.5||dot(N,N)<.12){colour=vec4(0.);return;}
      // Isolate the direct contribution. Same neutral iron at all body
      // locations. Include wet film and diffuse asphalt separately.
      vec3 albedo=vec3(mode==4?1.:road?.018:.091),f0=vec3(mode==4?0.:.04);
      float rough=mode==3?.091:mode==5?.14:mode==4?.98:.235;
      vec3 a=lampsAt(P,normalize(N),normalize(eye-P),albedo,f0,rough,false);
      float power=clamp(a.r,0.,1.);
      vec2 code=vec2(floor(power*255.),fract(power*255.)*255.);
      colour=vec4(code/255.,0.,1.);
    }`)
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
  gl.useProgram(prog);gl.disable(gl.DITHER)
  const at=n=>gl.getUniformLocation(prog,n)
  const bind=(u,k,p)=>{
    const t=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D,t)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,W,H,0,gl.RGBA,gl.FLOAT,new Float32Array(p))
    gl.uniform1i(at(u),k)
  }
  bind('location',0,positions);bind('shading',1,normals)
  gl.uniform3fv(at('camera'),eye)
  gl.uniform1f(at('lamps'),1)
  return fixtures.map(({from,to,colour,optics},j)=>{
    gl.uniform4fv(at('lampPair[0]'),optics??[0,0,0,0])
    gl.uniform4fv(at('lampFrom[0]'),from)
    gl.uniform4fv(at('lampTo[0]'),to)
    gl.uniform3fv(at('lampColor[0]'),colour)
    gl.drawArrays(gl.TRIANGLES,0,3)
    const p=new Uint8Array(W*H*6*4)
    gl.readPixels(0,0,W,H*6,gl.RGBA,gl.UNSIGNED_BYTE,p)
    if(gl.getError())throw Error('fixture GL error')
    const row=Array.from({length:p.length/4},(_,j)=>p[4*j]*255+p[4*j+1])
    if(j<=1)return row
    const sum=[0,0,0,0],peak=[0,0,0,0,0,0],hot=[0,0,0,0],wet=[0,0],road=[0,0,0]
    for(let k=0;k<row.length;k++){
      const m=Math.floor(k/(W*H)),i=k%(W*H),t=(Math.floor(i/W)+.5)*7/H
      const e=row[k]/65025
      peak[m]=Math.max(peak[m],e)
      if(m<4&&positions[4*i+3]&&Math.abs(positions[4*i])<=.251&&positions[4*i+1]>.445&&positions[4*i+1]<.765)sum[m]+=e
      if(m<4&&e>.025)hot[m]++
      if(m===4){road[0]+=e;if(t>.81&&t<4.4)road[1]+=e;if(t>4.4)road[2]+=e}
      if(m===5){wet[0]+=e;if(t>4.4)wet[1]+=e}
    }
    return {advance:from[2]-2.53,sum,peak,hot,wet,road}
  })
 },{W,H,lampsGLSL,fixtures:[before,after,...compare],eye:[view[0],view[1],-view[2]],positions:Array.from(P),normals:Array.from(N)})
 console.log('comparison only',JSON.stringify(samples.slice(2)))
 const stats=(set,mode,keep)=>{
   let n=0,hot=0,sum=0,peak=0
   for(let i=0;i<cells;i++)if(keep(i%W,Math.floor(i/W),i)){
     const value=samples[set][mode*cells+i]/65025
     n++;sum+=value;peak=max(peak,value);if(value>.025)hot++
   }
   return {average:sum/n,peak,n,hot}
 }
 const badge=(x,y,i)=>P[4*i+3]&&abs(P[4*i])<=.251&&P[4*i+1]>.445&&P[4*i+1]<.765
 const all=(x,y,i)=>P[4*i+3]&&P[4*i+1]>.25
 for(let mode=0;mode<4;mode++){
   const a=stats(0,mode,badge),b=stats(1,mode,badge)
   const side=stats(1,mode,all)
   console.log(['3/4 rear','head-on','opposite','wet film'][mode],a,b,'rear panel',side)
   check(a.n>900,'registration',mode)
   check(b.average<1e-6&&b.peak<1e-5,'self-illumination at boot',mode)
   check(side.hot===0,'no near plate glare',mode)
 }

 const plane=(x,z,set=1,mode=4)=>samples[set][mode*cells+
    W*Math.floor(z*H/4)+Math.floor((x*.25+.5)*W)]/65025
 for(const d of [.05,.2,.415,.62,.9,1.4,2.1,2.9,3.9]){
   const row=[0,.28,.55,.82,1.2,1.7].map(x=>Math.round(plane(x,d)*1e6))
   console.log('brake',d,row.join('/'))
 }
 for(let mode of [4,5]){
   const held=(x,y)=>y/H<.71
   const pilot=stats(0,mode,held),brake=stats(1,mode,held)
   console.log(mode,'red',pilot,brake,'ratio',brake.average/pilot.average)
   check(pilot.average>0 && brake.average/pilot.average>7.1&&brake.average/pilot.average<9.1,'output ratio',mode,brake.average/pilot.average)
   check(brake.peak<.68,'brake lamp clips',mode,brake.peak)
   check(plane(.55,3.82,1,mode)===0 && plane(.55,.05,1,mode)===0,'stray flux',mode)
 }
 check(plane(.55,.48)>plane(0,.48),'separated stop pools')
 check(plane(0,1.4)>0,'merged return')
 check(plane(.55,.8)>plane(1.7,.8),'stop taper')
 if(sharp){
   const width=2*W,height=6*H,bytes=Buffer.alloc(3*width*height)
   for(let i=0;i<2;i++)for(let j=0;j<6*cells;j++){
     const y=Math.floor(j/cells),v=samples[i][j]/65025
     const f=1-Math.exp(-v*(y===4?68:y===5?220:108))
     const idx=(i*W+j%W+width*(y*H+H-1-Math.floor(j%cells/W)))*3
     const support=y<4&&P[4*(j%cells)+3]===1?.052:0
     bytes[idx]=min(255,255*(support+1.*f))
     bytes[idx+1]=min(255,255*(support+.18*f))
     bytes[idx+2]=min(255,255*(support+.04*f))
   }
   await sharp(bytes,{raw:{width,height,channels:3}}).resize(3*width,3*height).jpeg({quality:96}).toFile('stopBeam-'+theme+'.jpg')
 }
}finally{await browser.close()}
console.log([...issues],{flags:issues.size})
if(issues.size)process.exitCode=1
