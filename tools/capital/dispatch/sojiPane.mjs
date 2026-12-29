// Hosted Node 24 and Playwright. The model silhouettes are read from the
// uploaded triangles, independently of the optical bearing table. Only
// the surrounding camera, uniform feeder and output target are fixtures.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
const {fleet}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {roadGlass,roadFrame}=await library('mobility/motor/roadGlass.ts')
const {expressPane,expressView}=await library('rail/expressGlassShader.ts')
const {intercityPane,intercityView}=await library('fabric/railGlass.ts')
const {apronPane,apronView}=await library('mobility/motor/apronGlass.ts')
const body=readFileSync(new URL('motorpool/finish.ts',root),'utf8')
const from=body.indexOf('#ifdef DIFFUSE',body.indexOf('export const finish = String.raw'))
const to=body.indexOf(String.fromCharCode(96),from)
assert(from>0&&to>from)
let shader=body.slice(from,to)
for(const [key,value] of Object.entries({roadGlass,expressPane,expressView,intercityPane,intercityView,apronPane,apronView}))
  shader=shader.replace('$'+'{'+key+'}',()=>value)
assert(!shader.includes('$'+'{'))
const record='float aperture=1.-smoothstep(-aa,aa,cut);'
assert(shader.includes(record))
shader=shader.replace(record,record+' farMask=aperture;')
const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
// Compare the new crew-car branch against its predecessor on identical
// inputs. The ordinary service bus must produce identical pixels.
const guard='bool soji=coach&&enclosed;'
assert(shader.includes(guard))
shader=shader.replace(guard,'bool soji=coach&&enclosed&&crew>.5;')
const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  for(const theme of themes){
    const captures=[]
    for(const id of [3,8])for(const lod of [0,1,2]){
      const w=new Works()
      fleet(w,theme,id,lod)
      registerDye(w,id)
      const {panel,data}=finish(prepareWorks(w,false,true))
      const {uv,indices,position,normal}=data
      const seat={id,lod,code:roadDemand(roadLot(theme,3),16,0),left:[],right:[],front:[]}
      const pane=i=>Math.floor((Math.abs(uv[2*i])-.25)*32)===3&&uv[2*i+1]<-9.95&&uv[2*i+1]>-11.95
      for(let t=0;t<indices.length;t+=3){
        const a=indices[t]
        if(!pane(a))continue
        if(uv[a*2]>0&&position[3*a+2]<0)continue
        const which=uv[a*2]<0?(position[3*a]>0?'right':'left'):'front'
        for(const i of indices.slice(t,t+3)){
          assert(pane(i))
          assert.equal(uv[2*i+1]<-11.03125,id===8,'wrong passenger register')
          assert.equal(panel[4*i+1],0)
          seat[which].push(...position.slice(3*i,3*i+3),...normal.slice(3*i,3*i+3),...uv.slice(2*i,2*i+2),0)
        }
      }
      assert(Math.min(seat.left.length,seat.right.length,seat.front.length)>0)
      captures.push(seat)
    }
    const {rows,sheet}=await page.evaluate(run,{seats:captures,theme,roadFrame,shader})
    writeFileSync('soji-glass-'+theme+'.jpg',Buffer.from(sheet,'base64'))
    writeFileSync('soji-glass-'+theme+'.json',JSON.stringify(rows))
    const bad=[]
    for(const u of rows){
      console.log(theme,JSON.stringify(u))
      if(!u.pixels||u.rebase>2||!(u.moving>u.night&&u.moving>=u.parked&&u.night>=u.parkedNight&&u.response>.12)||
          (u.id===8?(u.delta<.15||u.fit<.92||u.fit+.002<u.before):u.controlPeak!==0))bad.push(u)
    }
    assert.equal(bad.length,0,'invalid passenger openings or control change '+JSON.stringify(bad.slice(0,3)))
  }
}finally{await browser.close()}

function run({seats,theme,roadFrame,shader}){
  const canvas=document.createElement('canvas'),W=720,H=256
  canvas.width=W;canvas.height=H
  const gl=canvas.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
  if(!gl)throw Error('WebGL2 unavailable')
  gl.disable(gl.DITHER)
  const header=`#version 300 es
    precision highp float; precision highp int;
    #define PORT_FACE
    #define MOTOR_TRACTION
    #define THIN_INSTANCES
    #define DIFFUSE
    #define UV1
    uniform float hand,crew,code,sunDown,parked,yaw,crossfall;
    uniform int mode;
    uniform vec3 remote,look;
    mat3 rotation(){
      float c=cos(yaw),s=sin(yaw),a=sin(crossfall),b=cos(crossfall);
      return mat3(c,0.,-s,0.,1.,0.,s,0.,c)*mat3(1.,0.,0.,0.,b,-a,0.,a,b);
    }
  `
  const vertex=header+`
    layout(location=0)in vec3 point;
    layout(location=1)in vec3 direction;
    layout(location=2)in vec2 chart;
    layout(location=3)in float row;
    out vec3 surface,normal,component,positionW;
    out vec2 address;
    out float badge;
    void main(){
      vec3 position=point;
      normal=direction;
      vec2 uv=chart;
      badge=row;
      bool endView=hand>1.5;
      float h=endView?1.586:1.645;
      vec2 ndc=vec2((endView?point.x:point.z-.284)/2.166,(point.y-h)/.77);
      if(mode==1){
        ndc=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        position=endView?vec3(ndc.x*2.166,h+ndc.y*.77,-1.244):
          vec3(-hand*.753,h+ndc.y*.77,ndc.x*2.166+.284);
        uv=vec2((endView?1.:-1.)*(.25+(3.5+.35*ndc.x)/32.),-11.5+.38*ndc.y);
        normal=endView?vec3(0.,0.,-1.):vec3(-hand,0.,0.);
      }
      mat3 spin=rotation();
      mat4 finalWorld=mat4(spin);
      finalWorld[3].xyz=remote;
      vec3 componentP=position;
      ${roadFrame}
      component=componentP;positionW=(finalWorld*vec4(position,1.)).xyz;
      surface=position;address=uv;
      gl_Position=vec4(ndc,0.,1.);
    }
  `
  function prepare(deferred){
    const fragment=header+(deferred?'#define LUMEN\n':'')+`
      in vec3 surface,normal,component,positionW;
      in vec2 address;
      in float badge;
      out vec4 result;
      float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
      float siteNoise(vec2 p){return siteHash(p);}
      void main(){
        if(mode==0){result=vec4(1.);return;}
        mat3 spin=rotation();
        vec3 normalW=spin*normalize(normal),viewDirectionW=spin*normalize(look);
        vec3 lumenP=surface,componentP=component,vPositionW=positionW;
        vec2 vDiffuseUV=address,motorLights=vec2(parked*3.,code);
        vec4 fitted=vec4(0.,badge,0.,0.);
        vec4 ${deferred?'paneSun':'portStar'}=vec4(0.,sunDown>.5?-.4:.67,0.,1.);
        float portTime=.71,farMask=0.;
        vec3 finalSpecular=vec3(.035);
        vec4 color=vec4(.119,.135,.153,1.);
        ${shader}
        if(mode==1){result=vec4(vec3(farMask),1.);return;}
        vec3 rgb=${deferred?'sqrt(max(vec3(0.),roadWindow.rgb))':'color.rgb'};
        if(any(isnan(rgb))||any(isinf(rgb))){result=vec4(1.,0.,1.,1.);return;}
        result=vec4(rgb,1.);
      }`
    const p=gl.createProgram()
    for(const [mode,code] of [[gl.VERTEX_SHADER,deferred?vertex.replace('#define UV1','#define UV1\n#define LUMEN'):vertex],[gl.FRAGMENT_SHADER,fragment]]){
      const s=gl.createShader(mode)
      gl.shaderSource(s,code);gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(p,s)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
    return p
  }
  const shaders=[prepare(true),prepare(false)]
  gl.viewport(0,0,W,H)
  const setup=values=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW)
    for(const [k,size,offset] of [[0,3,0],[1,3,3],[2,2,6],[3,1,8]]){
      gl.enableVertexAttribArray(k)
      gl.vertexAttribPointer(k,size,gl.FLOAT,false,36,offset*4)
    }
    return vao
  }
  const review=document.createElement('canvas')
  const stride=H+57
  review.width=W*2+372
  review.height=stride*4+52
  const ink=review.getContext('2d')
  ink.fillStyle='#161e22';ink.fillRect(0,0,review.width,review.height)
  ink.fillStyle='#e2e1dc';ink.font='bold 22px sans-serif'
  ink.fillText('SEN Soji   /   '+theme+'    ·    Crew cabin',21,31)
  const rows=[]
  function diff(a,b){
    let total=0,n=0,peak=0
    for(let i=0;i<a.length;i+=4)if(a[i+3]){
      if(a[i]===255&&a[i+1]===0&&a[i+2]===255)throw Error('non-finite glazing')
      for(let k=0;k<3;k++){
        const d=Math.abs(a[i+k]-(b?b[i+k]:0))
        total+=d;peak=Math.max(peak,d)
      }
      n++
    }
    return {mean:total/(n*3),peak,n}
  }
  const match=(a,b)=>{
    let both=0,union=0
    for(let i=0;i<a.length;i+=4){
      if(a[i]>127||b[i]>127)union++
      if(a[i]>127&&b[i]>127)both++
    }
    return both/union
  }
  for(const s of seats)for(const [i,which] of ['front','right','left'].entries()){
    const {id,lod}=s,hand=[2,1,-1][i],end=i===0
    const vao=setup(s[which])
    const axis=end?[0,0,-1]:[-hand,0,0]
    const view=end?[.14,.091,1]:[hand,.057,-.073]
    const alt=end?[-.21,-.032,1]:[hand,.103,.13]
    const draw=(p,mode,active,look,sunDown=0,parked=0,offset=0)=>{
      gl.useProgram(p);gl.bindVertexArray(vao)
      const loc=k=>gl.getUniformLocation(p,k)
      for(const [k,v] of Object.entries({hand,crew:active,code:s.code,sunDown,parked,yaw:.836,crossfall:.049}))
        gl.uniform1f(loc(k),v)
      gl.uniform3fv(loc('look'),look)
      gl.uniform3f(loc('remote'),offset,offset*.413,-offset*.72)
      gl.uniform1i(loc('mode'),mode)
      gl.clearColor(.016,.024,.03,0.);gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES,0,mode===1?3:s[which].length/9)
      const pixels=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      if(gl.getError()!==gl.NO_ERROR)throw Error('readback')
      return pixels
    }
    const paint=(j,p,title)=>{
      if(id!==8||lod!==2||p!==shaders[0])return
      const x=[21,331,1067][i],y=82+j*stride,w=end?290:W
      ink.fillStyle='#bdced4';ink.font='15px sans-serif'
      ink.fillText(which.toUpperCase()+'   /   '+title,x,y-12)
      ink.drawImage(canvas,(W-w)/2,0,w,H,x,y,w,H)
    }
    const p=shaders[0]
    const physical=draw(p,0,0,axis)
    const before=id===8?match(physical,draw(p,1,0,axis)):1
    const fit=id===8?match(physical,draw(p,1,1,axis)):1
    for(const [path,p] of shaders.entries()){
      const prior=draw(p,2,0,view,0,1);paint(0,p,'Original parked view')
      // Only vary the quantity being tested. The parked view has
      // cabin lamps suppressed and must be compared to the same
      // vehicle in service under the same sky and camera direction.
      // A moving evening view can be brighter than parked daylight.
      const parked=draw(p,2,1,view,0,1);paint(1,p,'Revised parked view')
      const moving=draw(p,2,1,view);paint(2,p,'Moving')
      const night=draw(p,2,1,view,1);paint(3,p,'Evening')
      const parkedNight=draw(p,2,1,view,1,1)
      const priorMotion=draw(p,2,0,view)
      const priorNight=draw(p,2,0,view,1)
      const priorParkNight=draw(p,2,0,view,1,1)
      const controlPeak=Math.max(diff(parked,prior).peak,diff(moving,priorMotion).peak,
        diff(night,priorNight).peak,diff(parkedNight,priorParkNight).peak)
      const shift=draw(p,2,1,alt)
      const remote=path?moving:draw(p,2,1,view,0,0,28645)
      const {n:pixels,mean}=diff(parked)
      const rnd=x=>Math.round(x*10000)/10000
      rows.push({id,lod,which,path,pixels,before:rnd(before),fit:rnd(fit),
        delta:rnd(diff(parked,prior).mean),controlPeak,parked:rnd(mean),parkedNight:rnd(diff(parkedNight).mean),
        moving:rnd(diff(moving).mean),night:rnd(diff(night).mean),
        reference:[prior,priorParkNight,priorMotion,priorNight].map(x=>rnd(diff(x).mean)),
        response:rnd(diff(moving,shift).mean),rebase:diff(moving,remote).peak})
    }
  }
  return {rows,sheet:review.toDataURL('image/jpeg',.96).split(',')[1]}
}
