// Hosted WebGL2. #341 Frost driver geometry reconstructed in vehicle metres.
// THEMES=ice PLATES=1 node tools/capital/dispatch/guidePane.mjs
// The two columns are incident light at the glass before/after. Bottom
// row is physically sampled running and brake guide energy at 39.4 m.
// Local term only. No sky, scene reflections, fog, automatic meter or bloom.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root,Works} from '../terrace/load.mjs'
const read=path=>readFileSync(new URL(path+'.ts',root),'utf8')
function section(s,a,b){
  const i=s.indexOf(a),j=b?s.indexOf(b,i+a.length):s.length
  assert(i>=0&&j>i,'production seam '+a+' → '+b)
  return s.slice(i,j)
}
const {camera,response}=await library('../light/glsl.ts')
const {lampsGLSL,light}=await library('../light/lamps.ts')
const {fleet}=await library('../urban/fleet.ts')
const {lanePools}=await library('roadlights/spill.ts')
const {spanLight}=await library('roadlights/mast.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')
const {appendSignLights}=await library('companies/spectrum.ts')
const {Vector3}=await import('../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js')
const {coachSlot}=await library('mobility/workshop/identity.ts')
const {lamps}=await library('../urban/fleet/schedule.ts')
const {coupeLamps}=await library('mobility/workshop/coupePlan.ts')
const {lampPair}=await library('../urban/fleet/rampLamp.ts')
const {fall}=await library('../land/curve.ts')
const compile=(s,deps,result)=>Function(...Object.keys(deps),stripTypeScriptTypes(s.replace(/^export /gm,''))+'\nreturn '+result)(...Object.values(deps))
const sources=compile(section(read('urban/illuminance'),'export function sources'),{appendSignLights,Kindling,placeEmbers,candelaOf,Vector3,EMBER,fall,lanePools},'sources')
const pipe={frame:{sunward:{y:-.269},air:{sight_m:4100,precipitation:.38}},lamps:new Set(),haze:{local:new Set()}}
const rootNode={getScene:()=>({}),getWorldMatrix:()=>({m:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]}),onDisposeObservable:{addOnce(){}}}
const observer=compile(section(read('citykit/mobility/motor/contactLight'),'function rise(')+
  section(read('urban/carriageways/lighting'),'export function spill('),
  {Vector3,fall,lamps,EMBER,coachSlot,coupeLamps,lampPair,pipelineOf:()=>pipe},'spill')(rootNode)
const halo=[...pipe.haze.local][0],slots={}
let records=0,tagged=0
for(const local of [true,false])for(let id=0;id<6;id++)for(let number=0;number<230;number++)for(const brake of [0,1]){
  const p={x:0,y:0,z:0,dx:0,dz:-1,grade:0,brake,signal:0}
  const slot=coachSlot(id,number,!local)
  observer.update([{p,id,number,range:42**2,local}])
  assert.equal(halo.count,4)
  const mark=!local&&[0,4,10,11,17].includes(slot)
  for(let i=0;i<4;i++){
    const row=Array.from(halo.data.slice(i*EMBER,(i+1)*EMBER)),rear=i>=2
    assert.equal(row[11],rear&&mark?.25:0)
    assert(Math.abs(row[3]-(rear?.794*(brake?96:12):630))<.001,'power')
    if(row[11]){
      assert(row[7]>.15&&row[7]<.178)
      tagged++
    }
    if(!local&&i===2)(slots[slot]??=[])[brake]=row
    records++
  }
}
console.log({records,tagged})
const haze=read('light/haze'),port=read('light/port')
const {coreVertex,coreFragment}=Function('camera',
  section(haze,'const sources = String.raw','/** Render pixels')+
  section(haze,'const vertexHead =','/** Light that the air')+
  section(haze,'const coreVertex =','/** Adds both')+
  '\nreturn {coreVertex,coreFragment}')(camera)
const beforeLamp=lampsGLSL.replace(section(lampsGLSL,'    // A dark heated road laminate','    float sd=max('),'')
const beforeCore=coreVertex.replace(section(coreVertex,'  // Motorway tail guides','  if(small<=0.)'),'')
assert.equal(beforeCore.includes('e.beat==.25'),false)
assert.equal(beforeLamp.includes('halfLens'),false)
const frame=section(port,'void lumenFrame','\n}\n')+'\n}\n'
const optical=section(port,'            float key=(abs(vDiffuseUV.x)','            // .069 is also')
const bend=section(port,'    vec3 r1=cross(a2,wn)','  }\n  #endif')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const shot={rear:[-7665.16393777,-1699.68094367,1331.22092663],front:[-7664.59347665,-1699.66989076,1326.19318617],
  eye:[-7669.60644531,-1698.87036133,1370.37304688],from:[-7661.63384101,-1683.96639083,1337.9581274]}
const dx=(shot.front[0]-shot.rear[0])/5.06,dz=(shot.front[2]-shot.rear[2])/5.06
const toBody=([x,y,z])=>[(x-shot.rear[0])*dz-(z-shot.rear[2])*dx,y-shot.rear[1]+.594,(x-shot.rear[0])*dx+(z-shot.rear[2])*dz-2.53]
const eye=toBody(shot.eye),anchor=toBody(shot.from)
const f=Math.tan(.709/2)
console.log('registered metres',{eye,anchor,metresPerPixel:(-eye[2]-2.445)*2*f/720})
function lampRows(theme,stretch){
  const w=new Works()
  spanLight(w,theme,1,false)
  const task=prepareWorks(w,false,true)
  let out
  do{out=task.next()}while(!out.done)
  const {position,normal,color,indices}=out.value.data
  const mesh={name:'Urban • Expressway street lantern span/1',getVerticesData:k=>({position,normal,color,portFace:out.value.panel})[k],getIndices:()=>indices}
  const data=sources(mesh,out.value.lamps)
  assert.equal(data.length,6*EMBER)
  for(let i=0;i<data.length;i+=EMBER){data[i+2]*=stretch;data[i+7]*=Math.sqrt(stretch)}
  const pool=lanePools()
  pool.survey(data,6,{x:0,y:1,z:-32})
  const bank={from:new Vector3(),to:new Vector3(),radius:0,reach:0,color:[0,0,0]}
  assert.equal(pool.light([bank],rootNode.getWorldMatrix().m,0,-.269,true),1)
  const rows={}
  const bind={setFloat(k,v){rows[k]=v;return this},
    setFloatArray4(k,v){rows[k]=Array.from(v.slice(0,4));return this},
    setFloatArray3(k,v){rows[k]=Array.from(v.slice(0,3));return this}}
  light(bind,[bank],new Vector3())
  assert(rows.lampFrom[3]<0&&rows.lampTo[3]<0)
  const span=Vector3.Distance(bank.from,bank.to)
  if(theme==='ice'&&stretch===1){
    assert(Math.abs(bank.radius-.7456205)<.001,'capture radius')
    assert(Math.abs(bank.color[0]-856.67852)<.35,'capture power')
  }
  // In the survey the nearest lamp is the right shoulder end of the
  // beam. Car +X points towards the median (world X decreases). Keep
  // the real post in the same place when shortening the crosshead.
  const mid=anchor[0]+9.987+.45*(.7456205022335052/.73)
  const height=x=>{
    const [u,,v]=shot.from,t=x-anchor[0]
    return anchor[1]+fall(Math.hypot(u,v))-fall(Math.hypot(u+dz*t,v-dx*t))
  }
  const start=mid-.5*span,end=mid+.5*span
  assert(start<0&&end>0&&Math.abs(mid-6.18)<.02,'actual Ordo lane under crosshead')
  if(theme==='ice'&&stretch===1)assert(Math.abs(start-anchor[0])<.001,'actual outer shoulder')
  rows.lampFrom=[start,height(start),anchor[2],rows.lampFrom[3]]
  rows.lampTo=[end,height(end),anchor[2],rows.lampTo[3]]
  return rows
}
function backlight(theme,lod){
  const w=new Works()
  fleet(w,theme,4,lod)
  const {pos,idx,norm,uv}=w.g
  const rear=i=>uv[2*i]>.25&&uv[2*i]<.5&&uv[2*i+1]<=-10&&uv[2*i+1]>=-11&&pos[3*i+2]<-1
  const packed=[]
  for(let k=0;k<idx.length;k+=3){
    if(!rear(idx[k])||!rear(idx[k+1])||!rear(idx[k+2]))continue
    for(let j=k;j<k+3;j++){
      const i=idx[j]
      packed.push(...pos.slice(3*i,3*i+3),...norm.slice(3*i,3*i+3),...uv.slice(2*i,2*i+2))
    }
  }
  assert(packed.length>=96,'no Ordo window')
  return packed
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const report=[],errors=[]
try{
 const page=await browser.newPage()
 for(const theme of themes){
  const rows=[lampRows(theme,1),lampRows(theme,.69)]
  const meshes=[0,1,2].map(i=>backlight(theme,i))
  const result=await page.evaluate(({meshes,rows,slots,lampsGLSL,beforeLamp,coreVertex,beforeCore,coreFragment,eye,f,frame,optical,bend,plates})=>{
    const root=document.createElement('canvas')
    const w=320,h=144,scale=8
    root.width=w;root.height=h
    const gl=root.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl||!gl.getExtension('EXT_color_buffer_float'))throw Error('WebGL2 RGBA32F required')
    const faults=[],insist=(v,...message)=>{if(!v)faults.push(message)}
    const shader=(v,p)=>{
      const program=gl.createProgram()
      for(const [k,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,p]]){
        const q=gl.createShader(k)
        gl.shaderSource(q,'#version 300 es\n'+s)
        gl.compileShader(q)
        if(!gl.getShaderParameter(q,gl.COMPILE_STATUS)){
          const log=gl.getShaderInfoLog(q),line=+(log.match(/0:(\d+):/)?.[1]??1)
          throw Error(log+'\n'+s.split('\n').slice(Math.max(0,line-8),line+8).join('\n'))
        }
        gl.attachShader(program,q)
      }
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      return program
    }
    const texture=(unit,width,height,data,red=false)=>{
      gl.activeTexture(gl.TEXTURE0+unit)
      const t=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,t)
      for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)
      gl.texImage2D(gl.TEXTURE_2D,0,red?gl.R32F:gl.RGBA32F,width,height,0,red?gl.RED:gl.RGBA,gl.FLOAT,data)
      return t
    }
    const loc=(p,k)=>gl.getUniformLocation(p,k)
    const target=texture(4,w,h,null)
    gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer')
    gl.disable(gl.DITHER)
    function sample(){
      const data=new Float32Array(w*h*4)
      gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data)
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL read')
      return data
    }
    const meter=data=>{
      let peak=0,sum=0,n=0,hot=0,wide=0,hi=0,odd=0
      for(let i=0;i<data.length;i+=4){
        let r=data[i],g=data[i+1],b=data[i+2],a=data[i+3]
        if(!Number.isFinite(r+g+b+a)||Math.min(r,g,b)<0)odd++
        if(a===0)continue
        n++;peak=Math.max(peak,r);sum+=r
        if(g>.79)hot++
        const dx=(i/4)%w+.5-w/2,dy=Math.floor(i/4/w)+.5-h/2
        wide+=r*dx*dx;hi+=r*dy*dy
      }
      return {n,peak,sum,hot,odd,sx:Math.sqrt(wide/(sum||1)),sy:Math.sqrt(hi/(sum||1))}
    }
    const vs=`precision highp float;
    layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 tex;
    out vec3 at,normalW;out vec2 vDiffuseUV;
    uniform vec3 eye;uniform vec2 lens;
    void main(){
      at=p; normalW=n;vDiffuseUV=tex;
      gl_Position=vec4((p.xy-vec2(0.,1.231))*lens,0.,p.z-eye.z);
    }`
    const fs=lib=>`precision highp float;
    uniform vec3 eye;uniform float roughness;uniform vec3 receiver;
    in vec3 at,normalW;in vec2 vDiffuseUV;out vec4 result;
    ${frame}
    ${lib}
    void main(){
      vec3 dpx=dFdx(at)*8.,dpy=dFdy(at)*8.,n=normalize(normalW),wn=n,N=n,bump=vec3(0.);
      vec2 q=vec2(0.,-vDiffuseUV.y-10.),duv=dFdx(vDiffuseUV)*8.,duw=dFdy(vDiffuseUV)*8.;
      vec4 roadWindow=vec4(1.);
      ${optical}
      vec3 a1=dpx,a2=dpy;
      ${bend.replace(/vec3 dp1=.*/, 'vec3 dp1=dpx,dp2=dpy;')}
      vec3 light=lampsAt(at,N,normalize(eye-at),receiver,vec3(.04),roughness,false);
      result=vec4(light,1.);
    }`
    const panes=[shader(vs,fs(beforeLamp)),shader(vs,fs(lampsGLSL))]
    const surface=[.012*.118,.016*.118,.018*.118].map(v=>(Math.round(255*Math.sqrt(v))/255)**2)
    const heated=Math.round(255*.069)/255
    const glass=(program,lod,stretch,delta,rough=heated,body=surface,registered=true)=>{
      const bank=rows[stretch]
      const A=bank.lampFrom.slice(),B=bank.lampTo.slice()
      A[2]+=delta;B[2]+=delta
      if(!registered)A[3]=Math.abs(A[3])
      gl.viewport(0,0,w,h)
      gl.useProgram(program)
      gl.uniform4fv(loc(program,'lampFrom[0]'),A)
      gl.uniform4fv(loc(program,'lampTo[0]'),B)
      gl.uniform3fv(loc(program,'lampColor[0]'),bank.lampColor)
      gl.uniform2f(loc(program,'lens'),scale*720/(w*f),scale*720/(h*f))
      gl.uniform3fv(loc(program,'eye'),eye)
      gl.uniform3fv(loc(program,'receiver'),body)
      gl.uniform1f(loc(program,'roughness'),rough)
      gl.uniform1f(loc(program,'lamps'),1)
      const v=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,v)
      gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(meshes[lod]),gl.STREAM_DRAW)
      for(let i=0;i<3;i++){gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12);gl.enableVertexAttribArray(i)}
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,meshes[lod].length/8)
      gl.deleteBuffer(v)
      return sample()
    }
    const photo=document.createElement('canvas')
    photo.width=w*2;photo.height=h*4
    const ctx=photo.getContext('2d')
    function add(a,i,j,factor=1){
      if(!plates)return
      const pic=ctx.createImageData(w,h)
      for(let r=0;r<h;r++)for(let c=0;c<w;c++){
        const x=Math.floor((c-w/2)/factor+w/2),y=Math.floor((r-h/2)/factor+h/2)
        const q=4*(x+w*y),u=4*(c+w*(h-r-1))
        for(let k=0;k<3;k++){
          const x=a[q+k]*1.73
          pic.data[u+k]=255*Math.pow(Math.min(1,x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)),1/2.2)
        }
        pic.data[u+3]=255
      }
      ctx.putImageData(pic,i*w,j*h)
    }
    let controls=0
    const unchanged=(a,b,tag)=>{
      for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>1.e-6){faults.push(['non-target change',tag,i,a[i],b[i]]);return}
      controls++
    }
    const proof=[]
    for(let lod=0;lod<3;lod++)for(let stretch=0;stretch<2;stretch++){
      let before=0,after=0,hot=0,clip=0,peak=0,samples=0,capture
      for(const delta of [-4,-2,-1.25,-.7,0,.6,1.27,2.21,3]){
        const [a,b]=panes.map(p=>glass(p,lod,stretch,delta))
        const x=meter(a),y=meter(b)
        if(!delta){
          if(!stretch){add(a,0,lod);add(b,1,lod)}
          capture=[x.sum/x.n,y.sum/y.n,x.hot,y.hot]
        }
        insist(x.n>11000&&!x.odd&&x.n===y.n&&!y.odd,'rear samples',lod,stretch,delta,x,y)
        before+=x.sum;after+=y.sum;hot+=x.hot;clip+=y.hot
        samples+=y.n;peak=Math.max(peak,y.peak)
      }
      insist(peak>.08&&after<.68*before&&before>40,'window sheet',lod,stretch,peak,before,after)
      insist(hot>samples*.03&&clip<hot*.60,'broad clipping',lod,stretch,hot,clip)
      proof.push({lod,stretch:stretch?.69:1,samples,hot,clip,peak,before,after,capture})
      for(const test of [[.215,[.113,.083,.061]],[.069,[.012,.016,.018]],[.069,[.00055,.00074,.000828]],[.109,surface],[heated,surface,false]]){
        const [a,b]=panes.map(p=>glass(p,lod,stretch,-1.25,...test))
        unchanged(a,b,[lod,stretch,test])
      }
    }
    for(let i=0;i<3;i++)gl.disableVertexAttribArray(i)
    const cores=[beforeCore,coreVertex].map(v=>shader(v,coreFragment))
    const full=[1280,720],id=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
    const depth=[1,10].map((d,i)=>texture(i,full[0],full[1],
      new Float32Array(full[0]*full[1]).fill(i?(1-.1/d)/(1-.1/10000):1),true))
    const t=texture(2,3,1,null)
    const core=(p,row,d,{angle=0,blocked=0,shift=0,day=false,roll=0}={})=>{
      const e=Float32Array.from(row)
      e[0]=0;e[1]=shift*2*f*d/720;e[2]=-d
      const z=e[10]
      e[8]=z*Math.sin(angle);e[10]=z*Math.cos(angle)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,1,gl.RGBA,gl.FLOAT,e)
      const view=id.slice()
      view[0]=view[5]=Math.cos(roll)
      view[1]=Math.sin(roll);view[4]=-view[1]
      gl.useProgram(p)
      gl.uniform2fv(loc(p,'full'),full)
      gl.uniform2f(loc(p,'clip'),.1,10000)
      gl.uniform4f(loc(p,'lens'),f*1280/720,f,0,0)
      gl.uniformMatrix4fv(loc(p,'siteToWorld'),false,id)
      gl.uniformMatrix4fv(loc(p,'observer'),false,view)
      gl.uniform1i(loc(p,'depthMap'),blocked)
      gl.uniform1i(loc(p,'embers'),2)
      gl.uniform4f(loc(p,'beam'),3.912/4100,.73,(day?1:24)/17900,.0001)
      gl.uniform1f(loc(p,'glare'),day?1:1/24)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.viewport((w-1280)/2,(h-720)/2,1280,720)
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
      return sample()
    }
    const tail=[]
    for(const slot of [0,4,10,11,17]){
      const [pilot,stop]=slots[slot]
      const a=core(cores[0],pilot,39.4)
      const b=core(cores[1],pilot,39.4),c=core(cores[1],stop,39.4)
      const old=meter(a),running=meter(b),braking=meter(c)
      if(slot===4){add(b,0,3,10);add(c,1,3,10)}
      insist(!old.n&&running.n&&running.sx>3.1*running.sy,'horizontal lobe',slot,old,running)
      insist(running.peak>.2&&running.peak<1.55&&!running.odd&&!braking.odd,'pilot coverage',slot,running)
      insist(braking.sum>7.97*running.sum&&braking.sum<8.03*running.sum,'brake ratio',slot)
      const phases=[0,.125,.25,.375,.5,.625,.75,.875].map(shift=>meter(core(cores[1],pilot,39.4,{shift})).sum)
      insist(Math.max(...phases)<Math.min(...phases)*1.04,'motion ripple',slot,phases)
      const rolled=meter(core(cores[1],pilot,39.4,{roll:Math.PI/2}))
      insist(rolled.sy>rolled.sx*3&&Math.abs(rolled.sum-running.sum)<.015*rolled.sum,'orientation',slot,rolled)
      for(const d of [31,39.4,71,131]){
        for(const test of [{angle:Math.PI},{angle:Math.PI*.5},{blocked:1}]){
          const v=meter(core(cores[1],pilot,d,test))
          insist(v.sum===0,'occluded guide',slot,d,test,v)
        }
      }
      const near=meter(core(cores[1],pilot,13))
      insist(near.sum===0,'resolved source changed',slot,near)
      tail.push({slot,old,running,braking,phases})
    }
    const marker=slots[4][0].slice()
    marker[7]=.113;marker[11]=0
    const local=slots[4][0].slice();local[11]=0
    const head=local.slice();head[3]=630;head[4]=.87;head[5]=1.02;head[6]=1.19;head[7]=.182
    const building=local.slice();building[7]=.24;building[11]=.25;building[4]=1.24
    const mixed=local.slice();mixed[11]=.25;mixed[4]=.95;mixed[5]=1;mixed[6]=1.18
    for(const control of [marker,local,building,head,mixed])for(const day of [false,true])for(const d of [20,40,151,255]){
      const [a,b]=cores.map(p=>core(p,control,d,{day}))
      unchanged(a,b,[control[7],day,d])
    }
    return {proof,tail,controls,faults,plate:plates?photo.toDataURL('image/png').split(',')[1]:null}
  },{meshes,rows,slots,lampsGLSL,beforeLamp,coreVertex,beforeCore,coreFragment,eye,f,frame,optical,bend,plates:process.env.PLATES==='1'})
  const {plate,...summary}=result
  if(plate)writeFileSync('guidePane-'+theme+'.png',Buffer.from(plate,'base64'))
  report.push({theme,...summary})
  for(const item of summary.proof)console.log(theme,JSON.stringify(item))
  console.log(theme,'exact controls',summary.controls,'signal sample',JSON.stringify(summary.tail[1]))
  if(summary.faults.length)errors.push(...summary.faults.map(f=>[theme,...f]))
 }
}finally{await browser.close()}
writeFileSync('guidePane.json',JSON.stringify(report,null,2))
console.log('flags',errors.length,errors.slice(0,16))
if(errors.length)process.exitCode=1
