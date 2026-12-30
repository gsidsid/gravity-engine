// Hosted only. THEMES=ice node tools/capital/dispatch/rearBank.mjs seatplan/live.json
// Direct-lamp comparison of the passenger backlights at the registered #354
// station and adjacent pitch. Same camera, mast bank, fit and scale throughout.
// Uses actual fleet normals and opaque road coating. Does not simulate exposure.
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
const {fall}=await library('../land/curve.ts')
const compile=(s,deps,result)=>Function(...Object.keys(deps),stripTypeScriptTypes(s.replace(/^export /gm,''))+'\nreturn '+result)(...Object.values(deps))
const sources=compile(section(read('urban/illuminance'),'export function sources'),{appendSignLights,Kindling,placeEmbers,candelaOf,Vector3,EMBER,fall,lanePools},'sources')

const port=read('light/port')
const frame=section(port,'void lumenFrame','\n}\n')+'\n}\n'
const optical=section(port,'            float key=(abs(vDiffuseUV.x)','            // .069 is also')
const bend=section(port,'    vec3 r1=cross(a2,wn)','  }\n  #endif')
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

function glassMesh(id,lod){
  const g=new Works()
  fleet(g,'ice',id,lod)
  const {uv,pos,norm,idx}=g.g,points=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  const pane=i=>uv[i*2]>.25&&uv[i*2]<.5&&uv[i*2+1]<=-10&&uv[i*2+1]>=-11.03&&pos[i*3+2]<-.1&&norm[i*3+2]<-.08
  for(let j=0;j<idx.length;j+=3){
    if(!pane(idx[j])||!pane(idx[j+1])||!pane(idx[j+2]))continue
    for(let k=j;k<j+3;k++){
      const a=idx[k]
      points.push(...pos.slice(3*a,3*a+3),...norm.slice(3*a,3*a+3),...uv.slice(2*a,2*a+2))
      for(let t=0;t<3;t++){
        lo[t]=Math.min(lo[t],pos[3*a+t])
        hi[t]=Math.max(hi[t],pos[3*a+t])
      }
    }
  }
  if(!points.length)return null
  const focus=hi.map((v,i)=>(v+lo[i])*.5),size=hi.map((v,i)=>v-lo[i])
  const z=points.filter((v,i)=>i%8===5),normalZ=[Math.min(...z),Math.max(...z)]
  return {points,focus,size,normalZ}
}
const fleetRows=[[0,'Riva'],[4,'Ordo'],[10,'Vesper'],[11,'Nami'],[12,'D7'],[13,'Consul'],[14,'Mica'],[17,'Sumi']].map(([id,name])=>({
  id,name,mesh:[1,2].map(k=>glassMesh(id,k))
}))
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 const seatRows=series.map(p=>({z:p.z-pole.z,d:lampRows('ice',p.stretch)}))
 const result=await page.evaluate(({fleetRows,seatRows,lampsGLSL,eye,f,frame,optical,bend})=>{
    const root=document.createElement('canvas')
    const w=192,h=88,scale=2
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
    uniform vec3 eye;uniform vec2 lens;uniform vec3 centre;
    void main(){
      at=p;normalW=n;vDiffuseUV=tex;
      vec3 T=normalize(vec3(5.6791,6.64,33.241));
      vec3 R=normalize(cross(T,vec3(0.,1.,0.))), U=cross(R,T);
      vec3 viewed=p-eye, focus=centre-eye;
      float z=dot(viewed,T);
      vec3 skew=viewed-focus*(z/dot(focus,T));
      gl_Position=vec4(vec2(dot(skew,R),dot(skew,U))*lens,0.,z);
    }`
    const fs=lib=>`precision highp float;
      uniform vec3 eye;uniform float roughness,vertical;uniform vec3 receiver;
    in vec3 at,normalW;in vec2 vDiffuseUV;out vec4 result;
    ${frame}
    ${lib}
    void main(){
      vec3 dpx=dFdx(at)*2.,dpy=dFdy(at)*2.,n=normalize(normalW),wn=n,N=n,bump=vec3(0.);
      vec2 q=vec2(0.,-vDiffuseUV.y-10.),duv=dFdx(vDiffuseUV)*2.,duw=dFdy(vDiffuseUV)*vertical;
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

    const buffers=fleetRows.map(({mesh})=>mesh.map(m=>{
      if(!m)return null
      const {points,focus}=m
      const vb=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,vb)
      gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(points),gl.STATIC_DRAW)

      return {vb,n:points.length/8,focus}
    }))
    for(let j=0;j<3;j++)gl.enableVertexAttribArray(j)
    function draw(kind,lod,dist,station,offset=0){
      const view=[eye[0]+offset*.46,eye[1]+Math.abs(offset)*.15,-dist]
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

      const {vb,n,focus}=buffers[kind][lod-1]
      gl.uniform3fv(loc(program,'centre'),focus)
      gl.bindBuffer(gl.ARRAY_BUFFER,vb)
      for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,n)
      return sample()
    }
    const plate=document.createElement('canvas')
    plate.width=146+6*w
    plate.height=30+fleetRows.length*h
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
      ctx.putImageData(pic,146+k*w,30+row*h)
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
        if(h0>4&&t0>.86*h0)columns++
      }
      return {n,peak,mean:mean/n,bright:bright/n,glow:glow/n,columns}
    }

    const reports=[]
    ctx.fillStyle='#11161b'
    ctx.fillRect(0,0,plate.width,plate.height)
    ctx.fillStyle='#ccd3d9'
    ctx.font='13px sans-serif'
    ;['D2 30m worst','D2 42m at #354','D2 42m worst','D2 42m high left','D1 42m worst','D1 55m worst'].forEach((label,k)=>ctx.fillText(label,151+k*w,21))
    for(let i=0;i<fleetRows.length;i++){
      const {id,name,mesh}=fleetRows[i]
      ctx.fillStyle='#e6ded5'
      ctx.font='17px sans-serif'
      ctx.fillText(id+'   '+name,12,30+i*h+h*.5)
      const geometry=mesh.map(m=>m&&({focus:m.focus,size:m.size,normalZ:m.normalZ,tris:m.points.length/24}))
      const row={id,name,geometry,poses:[]}
      reports.push(row)
      if(!mesh[0]||!mesh[1]){
        row.skip='No ordinary rear aperture at one detail'
        insist(id!==4,'Ordo rear missing')
        continue
      }
      // Keep the original archive mismatch separately reproducible. Every
      // result, threshold, and picture below uses the actual 2x2 footprint.
      gl.uniform1f(loc(program,'vertical'),3)
      row.archive=0
      for(let j=-46;j<=46;j++)row.archive=Math.max(row.archive,metric(draw(i,2,-eye[2],j*.5)).bright)
      gl.uniform1f(loc(program,'vertical'),scale)
      for(const [lod,distance,offset,col] of [[2,30,0,0],[2,-eye[2],0,2],[2,-eye[2],1,3],[1,-eye[2],0,4],[1,55,0,5]]){
        let registered,worst,samples=0,over=0,energy=0,maxCover=0
        const stations=[]
        for(let j=-46;j<=46;j++)stations.push(j*.5)
        for(const station of stations){
          const data=draw(i,lod,distance,station,offset),q=metric(data)
          if(!station){
            registered=q
            if(col===2)show(data,i,1)
            insist(q.n>50&&Number.isFinite(q.mean),'backlight projection',name,lod,distance,q.n)
          }
          energy+=q.mean
          samples++
          if(q.bright>.3)over++
          maxCover=Math.max(maxCover,q.bright)
          if(!worst||q.mean>worst.mean)worst={station,...q}
        }
        show(draw(i,lod,distance,worst.station,offset),i,col)
        row.poses.push({lod,distance,offset,registered,worst,samples,energy:energy/samples,over:over/samples,maxCover})
      }
      ctx.fillStyle='#a7b9c8'
      ctx.font='12px sans-serif'
      ctx.fillText('Peak '+Math.round(row.poses[1].maxCover*100)+'% hot glass',12,30+i*h+h*.5+19)
    }
    return {reports,faults,plate:plate.toDataURL('image/png').split(',')[1]}
  },{fleetRows,seatRows,lampsGLSL,eye,f,frame,optical,bend})
 const {reports,plate,faults}=result
 writeFileSync('rearBank.png',Buffer.from(plate,'base64'))
 writeFileSync('rearBank.json',JSON.stringify({eye,series,reports,faults},null,2))
 for(const row of reports){
   const {id,name,geometry,poses,skip}=row
   if(skip){ console.log(id,name,skip,JSON.stringify(geometry));continue }
   const table=poses.map(q=>[q.lod,q.distance.toFixed(1),q.offset,q.registered.mean.toFixed(4),q.worst.mean.toFixed(4),q.worst.station,q.maxCover.toFixed(3),q.over.toFixed(3)])
   console.log(id,name,'[LOD,gap,shift,registered,worst,station,max hot fraction,frequency>30%]',JSON.stringify(table))
 }
 console.log('issues',faults.length,JSON.stringify(faults.slice(0,4)))
 if(faults.length)process.exitCode=1
}finally{await browser.close()}
