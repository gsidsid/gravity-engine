// Hosted Node 24 and SwiftShader. Input is the real upload geometry.
// node tools/capital/dispatch/desk.mjs desk.jpg
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'
import {Works,library,root} from '../terrace/load.mjs'
const {carriage}=await library('../dispatch/rollingStock.ts')
const {finish}=await library('../motorpool/finish.ts')
const source=readFileSync(new URL('port/finish.ts',root),'utf8')
const after=source.indexOf('${roadFrame}')+'${roadFrame}'.length
// Capture the rail hook itself. Outer profile/shape guards belong to
// the port plugin and can change independently of the pitch test.
const pitch=source.slice(after).match(/^\s*#if defined\(THIN_INSTANCES\) && defined\(UV1\)[\s\S]*?#endif/)?.[0]??''
assert.match(pitch,/componentP\s*=\s*normalize\(finalWorld\[1\]\.xyz\)/)

// The independent manufacturing test checks seating and door sweeps.
// Recover the actual emissive cap triangles and compare to each master.
const {specify}=await library('letterpress/measure.ts')
const {castText}=await library('letterpress/cast.ts')
const intercity=readFileSync(new URL('metropolis/intercity/index.ts',root),'utf8')
assert.match(intercity,/const civic = standardOf\(yard\)/)
assert.equal(intercity.match(/carriage\(specify\(g, civic\), ice, type,/g)?.length,2)
for(const climate of ['alpine','ice','badlands']){
  const g=specify(new Works(),climate)
  carriage(g,climate==='ice','cab',true)
  const code=climate==='ice'?'F2':'R1'
  const {pos,idx,norm}=g.g
  for(const side of [-1,0,1]){
    const plate=side?2.526:11.752,cap=side?2.555:11.784
    const reference=[],actual=[]
    const key=p=>p.map(a=>a.map(q=>Math.round(q*1e5)).join('_')).sort().join(':')
    const face=points=>reference.push(key(points))
    const N=side?[side,0,0]:[0,0,1]
    castText({face},climate,side?code+'   INTERCITY':code,side?2.584:.569,side?.199:.219,[0,0,0],N,
      (u,v)=>side?[side*cap,4.201+v,-side*u]:[u,1.666+v,cap],0,[0,0,0],true)
    const k=side?0:2
    let returns=0
    for(let j=0;j<idx.length;j+=3){
      const ids=idx.slice(j,j+3)
      const points=ids.map(i=>pos.slice(3*i,3*i+3))
      if(points.some(p=>side?p[1]<4.058||p[1]>4.344||Math.abs(p[2])>1.34:
        Math.abs(p[0])>.45||p[1]<1.516||p[1]>1.819))continue
      const depth=points.map(p=>p[k]*(side||1))
      if(Math.abs(Math.max(...depth)-cap)>.00004)continue
      if(Math.min(...depth)<plate){returns++;continue}
      if(depth.every(v=>Math.abs(v-cap)<.00004)&&ids.every(i=>norm[3*i+k]*(side||1)>.99))actual.push(key(points))
    }
    assert(cap-plate>.027&&cap-plate<.034&&returns>12)
    assert(reference.length>4)
    const master=reference.sort()
    actual.sort()
    assert.equal(actual.length,master.length,climate+' number of cap triangles '+side)
    assert(actual.every((v,i)=>v===master[i]),climate+' plate '+side+' wrong master')
    console.log({climate,side,returns,triangles:actual.length,standOff:cap-plate})
  }
}
// Sample both quarter panes and the two 45-degree screens together.
const charts=[[],[]]
for(const ice of [false,true]){
  const g=new Works()
  carriage(g,ice,'cab',true)
  const {pos,uv}=g.g.content(),idx=g.g.idx
  const seen=charts[+ice]
  for(let j=0;j<idx.length;j+=3){
    const slot=Math.floor((uv[2*idx[j]]-.96875)*512)
    if(slot<6||slot>9||uv[2*idx[j]+1]>=-10||uv[2*idx[j]+1]<=-11)continue
    const points=seen[slot]??=[]
    for(let k=j;k<j+3;k++){
      const i=idx[k]
      assert.equal(Math.floor((uv[2*i]-.96875)*512),slot)
      points.push(pos[3*i],pos[3*i+1],pos[3*i+2],uv[2*i],uv[2*i+1])
    }
  }
  for(const slot of [6,7,8,9])assert.ok(seen[slot]?.length>0,'missing slot '+slot)
  seen[8].push(...seen[9])
}

// Only the diagnostic output is added in this fixture. The production
// material, position decoding, pitch, occlusion and radiance are reused.
const where='vec3 Q=origin+depth*travel;'
assert.equal(finish.split(where).length,2)
const observed=finish.replace(where,()=>where+`
  float tag=float(fixture);
  if(fixture==0&&depth==roomExit.y)tag=13.;
  if(fixture==0&&depth==roomExit.z)tag=14.;
  trace=vec3(tag/255.,clamp((Q.y-1.)/3.,0.,1.),clamp(depth/12.,0.,1.));
`)
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  page.on('console',message=>console.log(message.text()))
  const result=await page.evaluate(({charts,observed,pitch})=>{
    const W=512,H=204
    const canvas=(w,h)=>{
      const c=document.createElement('canvas')
      c.width=w;c.height=h
      return c
    }
    const panel=canvas(W,H)
    const gl=panel.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl)throw Error('WebGL 2 unavailable')
    gl.disable(gl.DITHER)
    const program=gl.createProgram()
    function attach(kind,src){
      const s=gl.createShader(kind)
      gl.shaderSource(s,`#version 300 es
        precision highp float;
        precision highp int;
        #define LUMEN
        #define THIN_INSTANCES
        #define UV1
        #define DIFFUSE
        ${src}`)
      gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(program,s)
    }
    attach(gl.VERTEX_SHADER,`
      layout(location=0) in vec3 position;
      layout(location=1) in vec2 uv;
      uniform vec3 eye,centre;
      uniform vec2 angles;
      uniform float signX; uniform bool wind;
      out vec2 vDiffuseUV;
      out vec3 normalW,componentP,viewRay;
      void main(){
        float c=cos(angles.x),s=sin(angles.x),ca=cos(angles.y),sa=sin(angles.y);
        mat3 spin=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,ca,sa,0.,-sa,ca);
        mat4 finalWorld=mat4(spin);
        componentP=position;
        ${pitch}
        normalW=spin*(wind?vec3(.0,.70710678,.70710678):vec3(signX,0.,0.));
        viewRay=spin*(eye-position);
        vDiffuseUV=uv;
        vec2 frame=vec2(wind?position.x-centre.x:signX*(centre.x-position.z),position.y-centre.y);
        gl_Position=vec4(frame*vec2(1.,${W}./${H}.)/centre.z,0.,1.);
      }`)
    attach(gl.FRAGMENT_SHADER,`
      in vec2 vDiffuseUV;
      in vec3 normalW,componentP,viewRay;
      uniform float sun;
      uniform bool probe;
      out vec4 result;
      float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
      float siteNoise(vec2 p){
        vec2 u=smoothstep(vec2(.0),vec2(1.),fract(p));p=floor(p);
        return mix(mix(siteHash(p),siteHash(p+vec2(1.,.0)),u.x),
          mix(siteHash(p+vec2(.0,1.)),siteHash(p+1.),u.x),u.y);
      }
      void main(){
        vec3 viewDirectionW=normalize(viewRay),finalSpecular=vec3(.014);
        vec4 paneSun=vec4(.0,sun,.0,1.),portStar=paneSun;
        vec4 color=vec4(.123,.147,.166,1.);
        float portTime=1.;
        vec3 trace=vec3(1.);
        ${observed}
        vec3 signal=sqrt(max(vec3(.0),roadWindow.rgb)*(sun<0.?pow(24.,.6):1.));
        result=vec4(probe?trace:signal,roadWindow.a);
      }`)
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for(const i of [0,1]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i?2:3,gl.FLOAT,false,20,i?12:0)
    }
    const views=[
      ['station',8,[0,3.235,2.038],[1.618,3.029,17.705]],
      ['line',8,[0,3.235,2.038],[5.91,3.26,19.1]],
      ['opposite',8,[0,3.235,2.038],[-3.669,3.966,16.17]],
      ['high',8,[0,3.235,2.038],[-.493,5.753,14.451]],
      ['quarters',6,[9.121,3.076,1.981],[-5.437,2.903,9.628]],
      ['approach',7,[9.121,3.076,1.981],[5.623,3.105,11.004]],
    ]
    const sheet=canvas((W+10)*4+12,(H+22)*views.length+9),ctx=sheet.getContext('2d')
    ctx.fillStyle='#10161d';ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle='#c7d2d7';ctx.font='13px monospace'
    const u=name=>gl.getUniformLocation(program,name)
    const draw=(view,ice,night,probe=false,yaw=0,grade=0,dz=0,pose=-1)=>{
      const [name,slot,centre,eye]=views[view],points=charts[+ice][slot]
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STREAM_DRAW)
      gl.uniform1f(u('sun'),night?-.193:.726)
      gl.uniform1i(u('probe'),probe?1:0)
      gl.uniform1f(u('signX'),slot%2?1:-1)
      gl.uniform1i(u('wind'),slot===8?1:0)
      gl.uniform2f(u('angles'),yaw,grade)
      gl.uniform3f(u('eye'),eye[0],eye[1],eye[2]+dz)
      gl.uniform3fv(u('centre'),centre)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,points.length/5)
      const data=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(gl.getError())throw Error('GL error on '+name)
      if(pose>=0){
        const x=10+pose*(W+10),y=21+view*(H+22)
        ctx.fillText((ice?'F2':'R1')+'  '+(night?'night':'day')+'  '+name,x,y-5)
        ctx.drawImage(panel,x,y)
      }
      return data
    }
    const rows=[],coverage=Array(18).fill(0),errors=[]
    const ranges={1:[2.091,2.583],2:[2.007,3.057],3:[2.923,3.313],4:[3.644,4.028],
      15:[2.578,2.804],16:[2.558,2.816],17:[2.298,2.504]}
    const light=(data,i)=>(data[i]+2*data[i+1]+data[i+2])*.25
    for(let i=0;i<views.length;i++)for(const ice of [false,true]){
      const name=(ice?'F2':'R1')+' '+views[i][0]
      const a=draw(i,ice,false,false,0,0,0,2*Number(ice))
      const b=draw(i,ice,true,false,0,0,0,2*Number(ice)+1)
      const c=draw(i,ice,false,false,2.232,-.103)
      const d=draw(i,ice,false,false,0,0,.364)
      const trace=draw(i,ice,false,true)
      const inclined=draw(i,ice,false,true,2.232,-.103)
      const changes={}, examples=[]
      let displaced=0, interior=0
      let n=0,m=0,sq=0,z=0,drift=0,parallax=0,clipped=0,miss=0
      let top=0,head=0,back=0
      for(let j=0;j<a.length;j+=4){
        if(a[j+3]<235)continue
        const y=light(a,j),night=light(b,j),tag=trace[j]
        n++;m+=y;sq+=y*y;z+=night
        clipped+=Number(y>=249||night>=249)
        drift+=Math.abs(y-light(c,j))
        parallax+=Math.abs(y-light(d,j))
        if(tag!==inclined[j]||Math.abs(inclined[j+2]-trace[j+2])>1){
          displaced++
          const kind=[tag,inclined[j]].sort((a,b)=>a-b).join('/')
          changes[kind]=(changes[kind]??0)+1
          const edge=[4,-4,4*W,-4*W].some(d=>trace[j+d]!==tag||Math.abs(trace[j+d+2]-trace[j+2])>1)
          if(!edge)interior++
          if(examples.length<6||!edge&&examples.length<12){
            const cell=j/4
            examples.push([cell%W,Math.floor(cell/W),edge?1:0,tag,inclined[j],trace[j+2],inclined[j+2]])
          }
        }
        const height=1+3*trace[j+1]/255
        if(tag>17||trace[j+2]===0||trace[j+2]===255)miss++
        else coverage[tag]++
        if(ranges[tag]&&(height<ranges[tag][0]-.008||height>ranges[tag][1]+.008))miss++
        if(tag===3)head++
        if(tag===2)back++
        if(tag===15)top++
      }
      const mean=m/n,sigma=Math.sqrt(sq/n-mean*mean)
      if(displaced>15)console.log(name,JSON.stringify({changes,interior,examples}))
      rows.push({name,pixels:n,mean,sigma,night:z/n,drift:drift/n,motion:parallax/n,clipped,miss,displaced,head,back,top})
      if(miss||n<3900||drift/n>1.1||displaced>.001*n)errors.push(name+' chart or placement')
      if(clipped>.004*n||mean<12||mean>145||z/n>155||sigma<4)errors.push(name+' exposure')
      if(parallax/n<.47)errors.push(name+' depth')
      if(i<2&&(head<60||back<110||top<72))errors.push(name+' furniture coverage')
    }
    for(const k of [0,1,2,3,4,15,16,17]){
      if(coverage[k]<31)errors.push('missing fixture '+k)
    }
    return {rows,coverage,errors,jpeg:sheet.toDataURL('image/jpeg',.963).split(',')[1]}
  },{charts,observed,pitch})
  console.table(result.rows)
  console.log('surfaces',result.coverage)
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(result.jpeg,'base64'))
  assert.deepEqual(result.errors,[])
}finally{
  await browser.close()
}
