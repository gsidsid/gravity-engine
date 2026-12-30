// Hosted only. THEMES=ice node tools/capital/dispatch/hatchPane.mjs seatplan/live.json
// #354 backlight: actual motor optical finish and split-head lamp GLSL.
// Compare the same fleet's previous ruled screen and the two-axis screen.
// This isolates direct incident light. It is not a whole-scene exposure test.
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

const port=read('light/port')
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
console.log('registered metres',{eye,anchor,metresPerPixel:(-eye[2]-2.445)*2*f/765})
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
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  assert.equal(pool.light([bank],identity,0,-.269,true),1)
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

const {mastSchedule}=await library('roadlights/survey.ts')
const {route,departures}=await library('../urban/motorways/timetable.ts')
const {streetPlan}=await library('projectors/plan.ts')
const source=JSON.parse(readFileSync(process.argv[2]??'seatplan/live.json','utf8'))
const city=streetPlan(source.capital??source.site?.capital??source)
if(city.gate[6]!==2){console.log('Frost fixed-observer study only');process.exit(0)}
const camera={x:-10469.60644531246,y:829.48,z:-1379.6270751956063}
const road=city.motorways.find(a=>a[0][3]===4318&&Math.abs(a[0][1]-828)<.12)
assert(road)
const cars=departures([route(city,road)],{visible:()=>true},()=>{})(0,camera)
const main=cars.filter(c=>c.number===56&&coachSlot(c.id,c.number,true)===4).sort((a,b)=>a.range-b.range)[0]
assert(main&&Math.abs(Math.sqrt(main.range)-41.96)<.09&&main.p.brake===0)
const pose=main.p
const stations=mastSchedule(city).get(road).flat().map(p=>({
  low:p.low,stretch:p.stretch,station:p.station,x:(p.x-pose.x)*dz-(p.z-pose.z)*dx,z:(p.x-pose.x)*dx+(p.z-pose.z)*dz,
  y:p.y-828,dir:Math.abs(p.c*dx-p.s*dz),
})).filter(p=>Math.abs(p.z)<260&&Math.abs(p.x-6.18)<6&&Math.abs(p.y)<4)
const pole=stations.slice().sort((a,b)=>Math.abs(a.z-anchor[2])-Math.abs(b.z-anchor[2]))[0]
assert(pole&&!pole.low&&Math.abs(pole.z-anchor[2])<1.5,'registered beam')
const series=stations.filter(p=>!p.low&&Math.abs(p.z-pole.z)<180&&Math.abs(p.y)<.05&&Math.abs(p.x-pole.x)<.15)
  .sort((a,b)=>a.z-b.z)
assert(series.length>=3,'three real span stations')
console.log('registered body and posts',Math.sqrt(main.range),main.number,pose.brake,JSON.stringify(series))
const schedule=await library('../urban/fleet/schedule.ts')
const die=await library('mobility/motor/die.ts')
const {roadPane}=await library('../urban/fleet/cabin.ts')
const {brake}=await library('../motorpool/shop.ts')
const {rib}=await library('mobility/motor/monocoque.ts')
const {permit,sensor}=await library('mobility/motor/screenKit.ts')
const {add,mul,sub,Y}=await library('../vessel/geometry.ts')
const {estateFrame,estatePosts}=await library('mobility/motor/estate.ts')
const {landau}=await library('mobility/motor/pressworkEstate.ts')
const {glasshouse}=await library('mobility/motor/glasshouse.ts')
const {sides,seal,iron,steel,fibre,vehicle}=schedule
const {black,edge,mix,nrm,sheet,rubber,obsidian}=die
const deps={sides,seal,iron,steel,fibre,brake,roadPane,add,mul,sub,Y,black,edge,mix,nrm,sheet,rubber,obsidian,permit,sensor,rib}
const raw=section(read('citykit/mobility/motor/glasshouse'),'type Hole =')
const before=raw.replace(section(raw,'        const dv=pos(u,v+.004)','        const i=first+2*q'),
 '        const normal=nrm(pos(u-.002,v),pos(u+.002,v),pos(u,v+.004),n)\n')
const legacy=compile(before,deps,'glasshouse')
function cabin(house,lod,theme){
  const w=new Works(),car=vehicle(w,theme,4,lod)
  house(car,{...estateFrame,wing:ordoSide},estatePosts,-1,undefined,(b,s)=>landau(b,s,estatePosts))
  return w
}
const rear=({pos,uv},i)=>uv[2*i]>.25&&uv[2*i]<.5&&uv[2*i+1]<=-10&&uv[2*i+1]>=-11&&pos[3*i+2]<-1
function packed(w){
  const {pos,idx,norm,uv}=w.g,out=[]
  for(let j=0;j<idx.length;j+=3){
    if(!rear(w.g,idx[j])||!rear(w.g,idx[j+1])||!rear(w.g,idx[j+2]))continue
    for(let k=j;k<j+3;k++){
      const i=idx[k]
      out.push(...pos.slice(3*i,3*i+3),...norm.slice(3*i,3*i+3),...uv.slice(2*i,2*i+2))
    }
  }
  assert(out.length>=96)
  return out
}
function compare(theme,lod){
 const old=cabin(legacy,lod,theme),now=cabin(glasshouse,lod,theme)
 for(const k of ['idx','uv','pos'])assert.deepEqual(now.g[k],old.g[k],k)
 let hits=0,peak=0
 for(let j=0;j<old.g.norm.length;j+=3){
   const a=old.g.norm.slice(j,j+3),b=now.g.norm.slice(j,j+3)
   if(!rear(now.g,j/3)){assert.deepEqual(b,a);continue}
   assert(Math.abs(Math.hypot(...b)-1)<.0001)
   const d=Math.hypot(...a.map((u,k)=>u-b[k]))
   peak=Math.max(d,peak)
   assert(d<.13&&d>.046,'sensible secondary crown')
   hits++
 }
 const real=new Works()
 fleet(real,theme,4,lod)
 assert.deepEqual(packed(now),packed(real))
 console.log('same fleet aperture',theme,lod,hits,peak)
 return [packed(old),packed(real)]
}
const {ordoSide}=await library('mobility/motor/ordoSide.ts')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const meshes=[0,1,2].map(i=>compare('ice',i))
 const seatRows=series.map(p=>({z:p.z-pole.z,d:lampRows('ice',p.stretch)}))
 const result=await page.evaluate(({meshes,seatRows,lampsGLSL,eye,f,frame,optical,bend})=>{
    const root=document.createElement('canvas')
    const w=202,h=84,scale=3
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

    const vs=`precision highp float;
    layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 tex;
    out vec3 at,normalW;out vec2 vDiffuseUV;
    uniform vec3 eye;uniform vec2 lens;
    void main(){
      at=p;normalW=n;vDiffuseUV=tex;
      vec3 T=normalize(vec3(5.6791,6.64,33.241));
      vec3 R=normalize(cross(T,vec3(0.,1.,0.))), U=cross(R,T);
      vec3 viewed=p-eye, focus=vec3(0.,1.231,-1.912)-eye;
      float z=dot(viewed,T);
      vec3 skew=viewed-focus*(z/dot(focus,T));
      gl_Position=vec4(vec2(dot(skew,R),dot(skew,U))*lens,0.,z);
    }`
    const fs=lib=>`precision highp float;
    uniform vec3 eye;uniform float roughness;uniform vec3 receiver;
    in vec3 at,normalW;in vec2 vDiffuseUV;out vec4 result;
    ${frame}
    ${lib}
    void main(){
      vec3 dpx=dFdx(at)*3.,dpy=dFdy(at)*3.,n=normalize(normalW),wn=n,N=n,bump=vec3(0.);
      vec2 q=vec2(0.,-vDiffuseUV.y-10.),duv=dFdx(vDiffuseUV)*3.,duw=dFdy(vDiffuseUV)*3.;
      vec4 roadWindow=vec4(1.);
      ${optical}
      vec3 a1=dpx,a2=dpy;
      ${bend.replace(/vec3 dp1=.*/, 'vec3 dp1=dpx,dp2=dpy;')}
      vec3 light=lampsAt(at,N,normalize(eye-at),receiver,vec3(.04),roughness,false);
      result=vec4(light,1.);
    }`

    const program=shader(vs,fs(lampsGLSL))
    gl.useProgram(program)
    gl.viewport(0,0,w,h)
    const surface=[.012*.118,.016*.118,.018*.118].map(v=>(Math.round(255*Math.sqrt(v))/255)**2)
    gl.uniform2f(loc(program,'lens'),scale*765/(w*f),scale*765/(h*f))
    gl.uniform3fv(loc(program,'receiver'),surface)
    gl.uniform1f(loc(program,'roughness'),Math.round(255*.069)/255)
    const buffers=meshes.map(grp=>grp.map(points=>{
      const vb=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,vb)
      gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(points),gl.STATIC_DRAW)
      return {vb,n:points.length/8}
    }))
    for(let j=0;j<3;j++)gl.enableVertexAttribArray(j)
    function draw(lod,kind,dist,station){
      const view=[eye[0],eye[1],-dist]
      gl.uniform3fv(loc(program,'eye'),view)
      const banks=seatRows.filter(q=>Math.abs(q.z-station)<61)
      if(!banks.length)throw Error('no banks in sight')
      const xy=key=>banks.flatMap(({z,d})=>{
        const b=d[key].slice();b[2]+=z-station;return b
      })
      gl.uniform4fv(loc(program,'lampFrom[0]'),xy('lampFrom'))
      gl.uniform4fv(loc(program,'lampTo[0]'),xy('lampTo'))
      gl.uniform3fv(loc(program,'lampColor[0]'),banks.flatMap(q=>q.d.lampColor))
      gl.uniform1f(loc(program,'lamps'),banks.length)
      const {vb,n}=buffers[lod][kind]
      gl.bindBuffer(gl.ARRAY_BUFFER,vb)
      for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,n)
      return sample()
    }
    const intervals=seatRows.map(p=>p.z).sort((a,b)=>a-b)
    const j=Math.max(0,Math.min(intervals.length-3,intervals.indexOf(0)-1))
    const start=Math.floor(intervals[j]-18),end=Math.ceil(intervals[j+2]+18)
    const poses=[30,34,38,-eye[2],45,50,55]
    const plate=document.createElement('canvas')
    plate.width=6*w
    plate.height=poses.length*h
    const ctx=plate.getContext('2d')
    function show(data,row,k){
      const pic=ctx.createImageData(w,h)
      for(let t=0;t<h;t++)for(let x=0;x<w;x++){
        const p=4*(t*w+x),u=4*((h-1-t)*w+x)
        for(let i=0;i<3;i++){
          const d=data[p+i]*1.73
          pic.data[u+i]=255*Math.pow(Math.min(1,d*(2.51*d+.03)/(d*(2.43*d+.59)+.14)),1/2.2)
        }
        pic.data[u+3]=255
      }
      ctx.putImageData(pic,k*w,row*h)
    }
    const metric=a=>{
      let n=0,mean=0,bright=0,peak=0,columns=0,glow=0
      for(let x=0;x<w;x++){
        let h0=0,t0=0
        for(let r=0;r<h;r++){
          const p=4*(r*w+x)
          if(a[p+3]<.5)continue
          const light=.24*a[p]+.65*a[p+1]+.11*a[p+2]
          if(!(light>=0&&Number.isFinite(light)))throw Error('invalid energy')
          mean+=light;peak=Math.max(light,peak);n++;h0++
          if(light>.19){bright++;t0++}
          if(light>.32)glow++
        }
        if(h0>h*.19&&t0>.86*h0)columns++
      }
      return {n,peak,mean:mean/n,bright:bright/n,glow:glow/n,columns}
    }

    const reports=[]
    for(let index=0;index<poses.length;index++){
      const dist=poses[index]
      const lod=dist<47?2:1
      const a=[0,1].map(k=>({energy:0,bright:0,peak:0,worst:0,where:0,glow:0,columns:0,count:0}))
      const points=[]
      for(let x=start;x<=end;x+=1)points.push(x)
      for(const z of intervals.slice(j,j+3))for(let k=-12;k<=12;k++)points.push(z+k*.25)
      for(const x of points){
        const v=[0,1].map(k=>metric(draw(lod,k,dist,x)))
        for(let k=0;k<2;k++){
          const b=a[k],m=v[k]
          b.energy+=m.mean
          b.bright+=m.bright
          b.glow+=m.glow
          b.columns+=m.columns
          if(m.mean>b.peak){b.peak=m.mean;b.where=x}
          b.worst=Math.max(b.worst,m.bright)
          b.count++
        }
        insist(v[0].n>1800&&v[0].n===v[1].n,'coverage',dist,x,v[0].n,v[1].n)
      }
      const capture=[0,1].map(k=>{
        const d=draw(lod,k,dist,0)
        show(d,index,k);show(draw(lod,k,dist,a[0].where),index,k+2);show(draw(lod,k,dist,a[1].where),index,k+4)
        return metric(d)
      })
      const across=[0,1,2].map(i=>[0,1].map(k=>metric(draw(i,k,dist,0))))
      reports.push({dist,lod,span:[start,end],capture,across,sweep:a})
      insist(a[1].energy>.18*a[0].energy&&a[1].peak>.024,'lost reflections',dist)
      insist(a[1].peak<.90*a[0].peak&&a[1].worst<.90*a[0].worst,'glare shifted',dist,a)
      insist(a[1].columns<.5*a[0].columns,'vertical glare',dist,a)
      if(index===3){
        for(let i=0;i<3;i++)insist(across[i][1].mean<.8*across[i][0].mean&&across[i][1].bright<.83*across[i][0].bright,
          'registered gain',i,across[i])
      }
    }
    return {reports,faults,plate:plate.toDataURL('image/png').split(',')[1]}
  },{meshes,seatRows,lampsGLSL,eye,f,frame,optical,bend})
 const {reports,plate,faults}=result
 writeFileSync('hatchPane.png',Buffer.from(plate,'base64'))
 writeFileSync('hatchPane.json',JSON.stringify({eye,series,reports,faults},null,2))
 for(const r of reports){
   const row=a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(4):v]))
   console.log(r.dist,JSON.stringify(r.capture.map(row)),JSON.stringify(r.sweep.map(row)))
 }
 console.log('issues',faults.length,JSON.stringify(faults.slice(0,4)))
 if(faults.length)process.exitCode=1
}finally{await browser.close()}
