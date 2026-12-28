// Hosted Node 24 and SwiftShader. Draw only the glazing triangles from the
// production bodies, through the production vehicle finish and pitch hook.
// node tools/capital/dispatch/railglass.mjs railglass.jpg
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { Works, library, root } from '../terrace/load.mjs'

const { carriage, doors } = await library('../dispatch/rollingStock.ts')
const { prepareWorks } = await library('../port/prepared.ts')
const { finish } = await library('../motorpool/finish.ts')
const { indexRailGlass, intercityPane, intercityView } = await library('fabric/railGlass.ts')
const text=p=>readFileSync(new URL(p,root),'utf8')
const vertex=text('port/finish.ts')
const start=vertex.indexOf('${roadFrame}')+'${roadFrame}'.length
// Capture the rail hook itself. Outer profile/shape guards belong to
// the port plugin and can change independently of the pitch test.
const pitch=vertex.slice(start).match(/^\s*#if defined\(THIN_INSTANCES\) && defined\(UV1\)[\s\S]*?#endif/)?.[0]??''
assert.match(pitch,/componentP\s*=\s*normalize\(finalWorld\[1\]\.xyz\)/)
const surface=text('light/port.ts')
assert.match(surface,/if\(roadWindow\.a>=0\.\)\{[^}]+?glow=roadWindow\.rgb/)
assert.match(surface,/if\(vDiffuseUV\.x>\.96875&&vDiffuseUV\.x<\.984375&&coatId==3\.\)rough=/)
assert.match(surface,/\.98828125&&vDiffuseUV\.y< -10\.&&vDiffuseUV\.y> -11\.\)\s*motionBody=/)
assert.match(text('light/rain.ts'),/abs\(rough-\.069\)<\.004/)
assert(finish.includes(intercityPane)&&finish.includes(intercityView))

// Guard against accidentally claiming another family's glass, including a
// static front placed on the same physical station, outside this drawing.
const guard=new Works()
const sentinel=guard.g.content()
for(const u of [.02,-.231,.391,.578,.962,.99]){
  sentinel.pos.push(2.474,3,0)
  sentinel.norm.push(1,0,0)
  sentinel.uv.push(u,-10.5)
}
const before=[...sentinel.uv]
indexRailGlass(guard,1,false)
assert.deepEqual(sentinel.uv,before)

const charts=Array.from({length:2},()=>Array.from({length:5},()=>[]))
const finishJob=it=>{for(;;){const r=it.next();if(r.done)return r.value}}
let jobs=0, baked=0, glass=0, worst=0, aperture=0
for(const ice of [false,true])for(const near of [false,true])
for(const role of ['cab','saloon','tail','reverse',-1,1]){
  const g=new Works(),sliding=typeof role==='number'
  if(sliding)doors(g,ice,role,near)
  else carriage(g,ice,role,near)
  const body=g.g.content()
  // Exercise the real upload on one body and one independent leaf.
  const bake=!ice&&!near&&(role==='cab'||role===1)
  if(bake)baked++
  const {uv,position,indices}=bake?finishJob(prepareWorks(g)).data:{
    uv:Float32Array.from(body.uv),position:Float32Array.from(body.pos),indices:g.g.idx,
  }
  const used=new Set()
  const key=i=>uv[2*i]>.96875&&uv[2*i]<.98828125&&uv[2*i+1]<-10&&uv[2*i+1]>-11
  for(let j=0;j<indices.length;j+=3){
    const a=indices[j]
    if(!key(a))continue
    const slot=Math.floor((uv[2*a]-.96875)*512),kind=slot>>1
    const sign=slot%2?1:-1
    // Heated-glass eligibility survives the encoded roughness target.
    const rough=Math.round(255*(uv[2*a]<.984375?.083:.069))/255
    assert.equal(Math.abs(rough-.069)<.004,kind===4)
    const patch=[]
    for(let k=j;k<j+3;k++){
      const i=indices[k],u=uv[2*i],v=uv[2*i+1]
      const x=position[3*i],y=position[3*i+1],z=position[3*i+2]
      const code=(u-.96875)*512
      assert(key(i)&&Math.floor(code)===slot,'mixed rail and stock UV')
      assert.equal(v<-10.5,ice)
      const along=(code-slot-.5)/.875*(kind===4?4.2:24)
      const rise=1.9+(-v-10-.5*Number(ice)-.0625)*2.3/.375
      const test=kind===4?[along,rise,13.807+.041*Math.SQRT2-rise]:
        [sign*[2.474,2.506,-1.631,2.406][kind],rise,along]
      worst=Math.max(worst,Math.hypot(x-test[0],y-test[1],z-test[2]))
      patch.push(x,y,z,u,v)
    }
    used.add(slot)
    glass++
    if(!near)continue
    const z=patch[2]
    const select=sliding?kind===1&&z>0:
      role==='cab'&&(kind===4||sign>0&&(kind===0&&Math.abs(z)<2.469||kind===2&&z>0||kind===3))
    if(select)charts[Number(ice)][kind].push(...patch)
  }
  for(let k=1;k<uv.length;k+=2){
    if(uv[k]>=-11&&uv[k]<=-10&&Math.abs(uv[k-1])<.211)throw Error('Uncharted laminate on '+role+' at '+position[(k-1)/2*3])
  }
  const reverse=role==='tail'||role==='reverse'
  const expected=sliding?[3]:[0,1,reverse?3:2,reverse?4:5,...(role==='saloon'?[]:[6,7,8,9])]
  assert.deepEqual([...used].sort(),expected,'missing glass on '+role+' near '+near+' polar '+ice)
  aperture+=used.size
  jobs++
}
assert(worst<.001,'prepared glass departs from the physical plane by '+worst)
for(const sheet of charts)for(const pane of sheet)assert(pane.length&&pane.length%15===0)
console.log('rail glass', {jobs,baked,glass,aperture,worst})

const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  const report=await page.evaluate(({charts,finish,pitch})=>{
    const W=312,H=143
    const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c}
    const panel=make(W,H)
    const gl=panel.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl)throw Error('WebGL2 unavailable')
    gl.disable(gl.DITHER)
    const sheet=make(4*(W+14)+12,5*(H+27)+31)
    const ctx=sheet.getContext('2d')
    ctx.fillStyle='#111820'
    ctx.fillRect(0,0,sheet.width,sheet.height)
    ctx.fillStyle='#c9d6db'
    ctx.font='13px monospace'
    const titles=['R1  /  diffuse day','R1  /  oblique day','F2  /  night • lamp gain','F2  /  forward night']
    titles.forEach((label,j)=>ctx.fillText(label,14+j*(W+14),19))
    const rows=['saloon','sliding pair','passage return','quarter-light','windshield']
    function shader(deferred,moving){
      const program=gl.createProgram()
      function pass(type,body){
        const s=gl.createShader(type)
        gl.shaderSource(s,`#version 300 es
          precision highp float;
          precision highp int;
          #define DIFFUSE
          #define UV1
          ${deferred?'#define LUMEN':''}
          ${moving?'#define THIN_INSTANCES':''}
          ${body}`)
        gl.compileShader(s)
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
        gl.attachShader(program,s)
      }
      pass(gl.VERTEX_SHADER,`
        layout(location=0) in vec3 position;
        layout(location=1) in vec2 uv;
        uniform int zone;
        uniform vec3 offset;
        uniform vec2 orientation;
        out vec3 viewRay,normalW,componentP;
        out vec2 vDiffuseUV;
        void main(){
          float c=cos(orientation.x),s=sin(orientation.x);
          float ca=cos(orientation.y),sa=sin(orientation.y);
          mat3 spin=mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,ca,sa,0.,-sa,ca);
          mat4 finalWorld=mat4(spin);
          componentP=position;
          ${pitch}
          vDiffuseUV=uv;
          bool front=zone==4;
          normalW=spin*normalize(front?vec3(0.,1.,1.):vec3(1.,0.,0.));
          vec2 mid=zone==0?vec2(.0,2.966):zone==1?vec2(7.19,2.86):
            zone==2?vec2(7.19,2.632):zone==3?vec2(9.122,3.072):vec2(0.,3.237);
          vec2 chart=front?vec2(position.x-mid.x,(position.y-mid.y)*1.414214):
            vec2(mid.x-position.z,position.y-mid.y);
          float span=zone==0?2.438:zone==1?1.58:zone==2?1.354:zone==3?1.65:2.21;
          gl_Position=vec4(chart*vec2(1.,312./143.)/span,.0,1.);
          vec3 eye=front?vec3(offset.x,offset.y,10.66+offset.z):
            vec3((zone==2?-1.631:2.48)+offset.z,offset.y,mid.x+offset.x);
          viewRay=spin*(eye-position);
        }`)
      pass(gl.FRAGMENT_SHADER,`
        in vec3 viewRay,normalW,componentP;
        in vec2 vDiffuseUV;
        uniform float sun;
        out vec4 result;
        float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
        float siteNoise(vec2 p){
          vec2 u=smoothstep(vec2(0.),vec2(1.),fract(p)); p=floor(p);
          return mix(mix(siteHash(p),siteHash(p+vec2(1.,0.)),u.x),
            mix(siteHash(p+vec2(0.,1.)),siteHash(p+1.),u.x),u.y);
        }
        void main(){
          vec3 viewDirectionW=normalize(viewRay);
          vec4 paneSun=vec4(.0,sun,.0,1.),portStar=paneSun;
          vec3 finalSpecular=vec3(.014);
          vec4 color=vec4(.128,.149,.163,1.);
          float portTime=1.;
          ${finish}
          result=vec4(${deferred?'sqrt(max(vec3(.0),roadWindow.rgb)*(sun<0.?pow(24.,.6):1.))':'color.rgb'},roadWindow.a);
        }`)
      gl.linkProgram(program)
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
      return program
    }
    const active=shader(true,true),loose=shader(false,false)
    const buffer=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    for(const i of [0,1]){
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i,i===0?3:2,gl.FLOAT,false,20,i===0?0:12)
    }
    const render=(zone,polar,program,night,shift,grade,yaw,column=-1)=>{
      const points=charts[+polar][zone]
      gl.useProgram(program)
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STREAM_DRAW)
      const uniform=name=>gl.getUniformLocation(program,name)
      gl.uniform1i(uniform('zone'),zone)
      gl.uniform1f(uniform('sun'),night?-.33:.73)
      gl.uniform2f(uniform('orientation'),yaw,grade)
      gl.uniform3f(uniform('offset'),shift,zone===4?3.48:2.836,zone===2?2.25:3.89)
      gl.clearColor(0,0,0,0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,points.length/5)
      if(gl.getError())throw Error('bad draw on '+rows[zone])
      const data=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data)
      if(column>=0){
        const left=12+column*(W+14),top=47+zone*(H+27)
        ctx.fillText(rows[zone],left,top-6)
        ctx.drawImage(panel,left,top)
      }
      return data
    }
    const stats=[]
    for(let j=0;j<5;j++){
      const a=render(j,false,active,false,.03,0.,0.,0)
      const b=render(j,false,active,false,1.09,0.,0.,1)
      const c=render(j,true,active,true,.02,.063,1.716,2)
      const d=render(j,true,loose,true,.02,0.,0.,3)
      const r=render(j,false,active,false,.03,.114,-1.76)
      const f=render(j,false,active,true,.03,0.,0.)
      const e=render(j,true,active,false,.03,0.,0.)
      let n=0,l=0,ll=0,motion=0,tilt=0,polar=0,solar=0
      const light=(img,k)=>(img[k+0]+img[k+1]*2+img[k+2])*.25
      for(let k=0;k<a.length;k+=4){
        if(a[k+3]<242)continue
        if(c[k+3]<217||d[k+3]<217)throw Error('dead polar glass on '+rows[j])
        const y=light(a,k)
        n++;l+=y;ll+=y*y
        motion+=Math.abs(y-light(b,k))
        tilt+=Math.abs(y-light(r,k))
        polar+=Math.abs(y-light(e,k))
        solar+=Math.abs(y-light(f,k))
      }
      stats.push({chart:rows[j],pixels:n,mean:l/n,deviation:Math.sqrt(ll/n-l*l/n/n),
        motion:motion/n,tilt:tilt/n,polar:polar/n,solar:solar/n})
    }
    return {stats,jpg:sheet.toDataURL('image/jpeg',.96).split(',')[1]}
  },{charts,finish,pitch})
  if(process.argv[2])writeFileSync(process.argv[2],Buffer.from(report.jpg,'base64'))
  console.table(report.stats)
  for(const r of report.stats){
    assert(r.pixels>700&&r.mean>10&&r.mean<230,r.chart+' coverage')
    assert(r.motion>1&&r.deviation>3,r.chart+' depth')
    assert(r.polar>.2&&r.solar>.2,r.chart+' light response')
    assert(r.tilt<1.2,r.chart+' grade drift')
  }
}finally{await browser.close()}
