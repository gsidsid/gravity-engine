// Hosted Frost photo #354. node tools/capital/dispatch/rearSweep.mjs seatplan/live.json
// Direct-lamp bench, matched to rearBank. Always report the real shipped
// drawing, the original ruled geometry and the previous single-axis setting.
// The grid is optical draw in mm. Every point rebuilds the actual body.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {stripTypeScriptTypes,registerHooks} from 'node:module'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {library,root,Works} from '../terrace/load.mjs'
const read=path=>readFileSync(new URL(path+'.ts',root),'utf8')
function section(s,a,b){
  const i=s.indexOf(a),j=b?s.indexOf(b,i+a.length):s.length
  assert(i>=0&&j>i,'production seam '+a+' → '+b)
  return s.slice(i,j)
}

const {lampsGLSL,light}=await library('../light/lamps.ts')

const originalURL=new URL('citykit/mobility/motor/glasshouse.ts',root).href
let controlled=false
const hook=registerHooks({load(url,ctx,next){
  if(url!==originalURL)return next(url,ctx)
  const raw=readFileSync(new URL(url),'utf8')
  const point='    const crown=s<0 ? backlightBow : 0'
  assert(raw.includes(point)&&raw.includes('s<0?backlightShoulder:0'),'requires rearbend glasshouse')
  const body=raw.replace(point,`    const trial=globalThis.__rearSweep
    const crown=s<0 ? trial?trial[0]:backlightBow : 0`).replace('s<0?backlightShoulder:0','s<0?(trial?trial[1]:backlightShoulder):0')
  controlled=true
  return {format:'module',source:stripTypeScriptTypes(body),shortCircuit:true}
}})
const {fleet}=await library('../urban/fleet.ts')

hook.deregister()
assert(controlled)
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


function drawModel(id,lod,mm){
  globalThis.__rearSweep=mm&&mm.map(x=>x/1000)
  const g=new Works()
  fleet(g,'ice',id,lod)
  return g
}
function glassMesh(g){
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

function compare(id,lod,before,actual,same=false){
  const a=before.g.content(),b=actual.g.content()
  const equal=(x,y,label)=>{
    assert(x.length===y.length,label)
    for(let i=0;i<x.length;i++)if(!Object.is(x[i],y[i]))throw Error([id,lod,label,i,x[i],y[i]].join('/'))
  }
  for(const k of ['pos','tint','finish','uv','plate'])equal(a[k],b[k],k)
  equal(before.g.idx,actual.g.idx,'indices')
  assert.deepEqual(before.lamps,actual.lamps)
  if(same){equal(a.norm,b.norm,'unchanged drawing');return}
  const endpoints=[0,0]
  let turn=0,minimum=1,delta=1
  assert(a.norm.length===b.norm.length)
  for(let j=0;j<b.norm.length;j+=3){
    const k=j/3*2,v=-b.uv[k+1]-10
    if(b.pos[j+2]<-.1&&b.uv[k]>.25&&b.uv[k]<.5&&a.norm[j+2]<-.08&&(v===0||v===1)){
      const d=Math.hypot(a.norm[j]-b.norm[j],a.norm[j+1]-b.norm[j+1],a.norm[j+2]-b.norm[j+2])
      turn=Math.max(turn,d)
      minimum=Math.min(minimum,d)
      delta=Math.min(delta,(1-2*v)*(b.norm[j+1]-a.norm[j+1]))
      endpoints[v]++
      assert(Math.abs(Math.hypot(...b.norm.slice(j,j+3))-1)<.0001)
    }else for(let t=j;t<j+3;t++)if(!Object.is(a.norm[t],b.norm[t]))throw Error('unrelated body normal '+id+'/'+lod)
  }
  assert(endpoints[0]>=4&&endpoints[0]===endpoints[1])
  return {turn,minimum,delta,endpoints,vertices:b.norm.length/3}
}
function seriesFor(id,name,bow,corner,reference){
 const grid=[[0,0],[bow,0],[bow,corner]]
 const axis=[...new Set([bow,13.5,15,16.5,17.5,18.5,19.5])]
 for(const height of axis)for(const s of [0,-1.5,-3,-4.5,-6])
   if(!grid.some(([a,b])=>a===height&&b===s))grid.push([height,s])
 const old=[0,1,2].map(lod=>drawModel(id,lod,[0,0]))
 const trials=[]
 for(let number=0;number<grid.length;number++){
   const mm=grid[number],geometry=[],mesh=[]
   for(let lod=0;lod<3;lod++){
     const car=drawModel(id,lod,mm)
     geometry.push(compare(id,lod,old[lod],car))
     const selected=id===0?[19.5,0]:id===11?[19.5,-4.5]:[17.5,-1.5]
     if(process.env.SELECTED==='1'?mm[0]===selected[0]&&mm[1]===selected[1]:number===2)
       compare(id,lod,drawModel(id,lod,null),car,true)
     if(lod>0)mesh.push(glassMesh(car))
   }
   const ok=geometry.every(g=>g.turn<.125&&g.minimum>.035&&g.delta>.005)
   if(number>2&&!ok)continue
   trials.push({mm,geometry,mesh,kind:number===0?'ruled':number===1?'bow':number===2?'facet':'trial',ok})
 }
 console.log(name,'drawing samples',grid.length,'within normal budget + ruled',trials.length)
 return {id,name,reference,trials}
}
const fleetRows=[seriesFor(0,'Riva',12.5,6.5,[.405,.2075,.2522]),seriesFor(11,'Nami',11,7,[.394,.199,.258]),seriesFor(13,'Consul',14,6,[.480,.219,.236])]
delete globalThis.__rearSweep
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

    const columns=7,rows=Math.ceil(Math.max(...fleetRows.map(f=>f.trials.length))/columns)
    const target=texture(4,148*columns,64*rows,null)
    const pixels=new Float32Array(4*148*columns*64*rows)
    gl.bindFramebuffer(gl.FRAMEBUFFER,gl.createFramebuffer())
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,target,0)
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('framebuffer')
    gl.disable(gl.DITHER)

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


    const groups=fleetRows.map(row=>row.trials.map(({mesh})=>mesh.map(m=>{
      if(!m)return null
      const {points,focus}=m
      const vb=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,vb)
      gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(points),gl.STATIC_DRAW)

      return {vb,n:points.length/8,focus}

    })))
    for(let j=0;j<3;j++)gl.enableVertexAttribArray(j)
    const poses=[[2,30,0],[2,-eye[2],0],[2,-eye[2],1],[1,-eye[2],0],[1,55,0],[2,-eye[2],-1]]
    let draws=0
    function batch(group,[lod,dist,offset],station,callback){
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

      // Even pixel offsets keep the same derivative quads as rearBank.
      // A single readback contains a complete parameter row per view.
      const [tw,th]=dist<35?[148,64]:dist<49?[108,52]:[88,40]
      const pitch=columns*tw
      gl.disable(gl.SCISSOR_TEST)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.SCISSOR_TEST)
      for(let j=0;j<group.length;j++){
        const {vb,n,focus}=group[j][lod-1]
        const x=(j%columns)*tw,y=Math.floor(j/columns)*th
        gl.viewport(x+(tw-w)/2,y+(th-h)/2,w,h)
        gl.scissor(x,y,tw,th)
        gl.uniform3fv(loc(program,'centre'),focus)
        gl.bindBuffer(gl.ARRAY_BUFFER,vb)
        for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
        gl.drawArrays(gl.TRIANGLES,0,n)
        draws++
      }
      gl.readPixels(0,0,pitch,th*Math.ceil(group.length/columns),gl.RGBA,gl.FLOAT,pixels)
      if(gl.getError()!==gl.NO_ERROR)throw Error('GL read')
      for(let j=0;j<group.length;j++){
        const start=(j%columns)*tw+Math.floor(j/columns)*th*pitch
        callback(j,{start,tw,th,pitch})
      }
    }
    const plate=document.createElement('canvas')
    plate.width=184+poses.length*w
    plate.height=30+fleetRows.length*4*h
    const ctx=plate.getContext('2d')
    ctx.fillStyle='#161c23'
    ctx.fillRect(0,0,plate.width,plate.height)
    ctx.fillStyle='#dde3e8'
    ctx.font='14px sans-serif'
    ;['D2 30m','D2 42m','D2 42m left high','D1 42m','D1 55m','D2 42m right high'].forEach((t,j)=>ctx.fillText(t,189+j*w,21))
    function show({start,tw,th,pitch},row,col){
      const pic=ctx.createImageData(tw,th)
      for(let t=0;t<th;t++)for(let x=0;x<tw;x++){
        const p=4*(start+t*pitch+x),u=4*((th-1-t)*tw+x)
        for(let i=0;i<3;i++){
          const d=pixels[p+i]*1.73
          pic.data[u+i]=255*Math.pow(Math.min(1,d*(2.51*d+.03)/(d*(2.43*d+.59)+.14)),1/2.2)
        }
        pic.data[u+3]=255
      }
      ctx.putImageData(pic,184+col*w+(w-tw)/2,30+row*h+(h-th)/2)
    }
    function read({start,tw,th,pitch}){
      let n=0,mean=0,hot=0,bars=0,longBars=0
      for(let x=0;x<tw;x++){
        let full=0,bright=0
        for(let y=0;y<th;y++){
          const p=(start+y*pitch+x)*4
          if(pixels[p+3]<.5)continue
          if(!x||!y||x===tw-1||y===th-1)throw Error('clipped pane '+tw+'x'+th)
          const light=.24*pixels[p]+.65*pixels[p+1]+.11*pixels[p+2]
          if(!(light>=0&&Number.isFinite(light)))throw Error('invalid energy')
          mean+=light;n++;full++
          if(light>.19){bright++;hot++}
        }
        if(full>4&&bright>.86*full){
          bars++
          if(full>=12)longBars++
        }
      }
      if(n<50)throw Error('no coverage')
      return {n,mean:mean/n,hot:hot/n,bars,longBars}
    }
    const reports=[]
    for(let k=0;k<fleetRows.length;k++){
      const {id,name,trials,reference}=fleetRows[k],group=groups[k]
      const stats=trials.map(({mm,geometry,kind,ok})=>({
        mm,kind,geometry,ok,poses:poses.map(([lod,distance,shift])=>({
          lod,distance,shift,energy:0,area:0,hot:0,bars:0,longBars:0,peak:{mean:0}
        }))
      }))
      // Replay the prior 3x vertical UV differential once to verify the
      // exact three archived plates. Then use the camera's actual 2x
      // supersampling on BOTH axes for every control and trial.
      const archived=[0,0,0]
      gl.uniform1f(loc(program,'vertical'),3)
      for(let half=-46;half<=46;half++)batch(group.slice(0,3),poses[1],half*.5,(j,tile)=>{
        archived[j]=Math.max(archived[j],read(tile).hot)
      })
      gl.uniform1f(loc(program,'vertical'),2)
      for(let r=0;r<poses.length;r++)for(let half=-46;half<=46;half++){
        const station=.5*half
        let n
        batch(group,poses[r],station,(j,tile)=>{
          const m=read(tile)
          if(!j)n=m.n
          if(m.n!==n)throw Error(name+' changed raster coverage '+m.n+' '+n+' '+r)
          const u=stats[j].poses[r]
          u.energy+=m.mean/93
          u.area+=m.hot/93
          u.hot=Math.max(u.hot,m.hot)
          u.bars=Math.max(u.bars,m.bars)
          u.longBars=Math.max(u.longBars,m.longBars)
          if(m.mean>u.peak.mean)u.peak={...m,station}
        })
      }
      for(let i=0;i<reference.length;i++)insist(Math.abs(archived[i]-reference[i])<.0015,name,stats[i].kind,'matched 42m control',archived[i],reference[i])
      const maximum=(s,f)=>Math.max(...s.poses.map(f))
      const inspect=s=>{
        const hot=maximum(s,p=>p.hot)
        const bars=maximum(s,p=>p.peak.bars)
        const allBars=maximum(s,p=>p.bars)
        const longBars=maximum(s,p=>p.longBars)
        const coverage=s.poses.reduce((t,p)=>t+p.area,0)/poses.length
        const mean=s.poses.reduce((t,p)=>t+p.energy,0)/poses.length
        const minPeak=Math.min(...s.poses.map(p=>p.peak.mean))
        const maxTurn=Math.max(...s.geometry.map(g=>g.turn))
        return {hot,bars,allBars,longBars,coverage,mean,minPeak,maxTurn}
      }
      const origin=inspect(stats[0]),anchor=inspect(stats[1])
      for(const s of stats){
        const q=inspect(s)
        s.measure=q
        // Require the unchanged rearCrown gates plus lower hot area than
        // the single-axis control. Retain the physical direct reflection.
        s.pass=!!(s.ok&&q.bars<=3&&q.hot<.295&&s.poses[1].hot<.7*origin.hot&&
          q.hot<=anchor.hot&&q.mean>.70*anchor.mean&&q.minPeak>.025)
      }
      const order=stats.filter(s=>s.pass).sort((a,b)=>{
        const x=a.measure,y=b.measure
        return x.longBars-y.longBars||x.allBars-y.allBars||x.bars-y.bars||x.hot-y.hot||x.maxTurn-y.maxTurn
      })
      const best=order[0]??stats[1]
      reports.push({id,name,archived,pass:order.map(x=>x.mm),stats})
      insist(order.length>0,name,'no acceptable candidates')
      for(const [j,s] of [stats[0],stats[1],stats[2],best].entries()){
        const row=k*4+j
        ctx.fillStyle=j===3?'#ffdc98':'#dce7ec'
        ctx.font='15px sans-serif'
        ctx.fillText(name+' / '+(j===3?'best':s.kind),11,30+row*h+h*.48)
        ctx.font='12px sans-serif'
        ctx.fillText(s.mm.join(' / ')+' mm, '+Math.round(100*s.measure.hot)+'% hot',11,30+row*h+h*.48+19)
        for(let r=0;r<poses.length;r++)batch([group[stats.indexOf(s)]],poses[r],s.poses[r].peak.station,(_,tile)=>show(tile,row,r))
      }
    }
    return {reports,draws,faults,plate:plate.toDataURL('image/png').split(',')[1]}
  },{fleetRows,seatRows,lampsGLSL,eye,f,frame,optical,bend})
 const {reports,draws,plate,faults}=result
 writeFileSync('rearSweep.png',Buffer.from(plate,'base64'))
 writeFileSync('rearSweep.json',JSON.stringify({eye,series,reports,faults,draws},null,2))
 console.log(draws,'GL draws / 6 camera poses / 93 half-metre phases')
 for(const {name,pass,stats} of reports){
   console.log(name,'[bow mm, quartic mm, hot %, peak columns, all columns, long, energy, max normal change, accepted]')
   for(const {mm,measure:q,pass} of stats)console.log(...mm,(q.hot*100).toFixed(2),q.bars,q.allBars,q.longBars,q.mean.toFixed(4),q.maxTurn.toFixed(4),pass?'yes':'no')
   console.log(name,'rank',JSON.stringify(pass))
 }
 console.log('issues',faults.length,JSON.stringify(faults))
 if(faults.length)process.exitCode=1
}finally{await browser.close()}
