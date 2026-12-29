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
const captures=[]
let checked=0
for(const theme of themes)for(const id of [0,3,4,10,11,12,13,14,15,16,17])for(const lod of [0,1,2]){
  const w=new Works()
  fleet(w,theme,id,lod)
  registerDye(w,id)
  const {panel,data}=finish(prepareWorks(w,false,true))
  const {uv,indices,position,normal}=data
  const gauge=id===16?5:id===14?1:id===17||id===10||id===0?0:id===15||id===13||id===3?3:4
  const expected=id>=10?id:0
  const label=[theme,id,lod].join('/')
  const seat={id,theme,lod,gauge,code:roadDemand(roadLot(theme,gauge),16,0),left:[],right:[],front:[],back:[]}
  const isPane=i=>Math.abs(uv[2*i])>.25&&Math.abs(uv[2*i])<.5&&uv[2*i+1]< -9.95&&uv[2*i+1]> -11.95
  for(let i=0;i<position.length/3;i++){
    const tag=panel[4*i+1]
    if(isPane(i)){
      assert.equal(tag,expected,label+' unregistered pane')
      assert.equal(Math.floor((Math.abs(uv[2*i])-.25)*32),gauge,label+' changed chassis')
    }else if(tag>=9.5&&tag<=17.5)assert.fail(label+' glass label on steel')
  }
  for(let t=0;t<indices.length;t+=3){
    const a=indices[t]
    if(!isPane(a))continue
    const which=uv[a*2]<0?(position[3*a]>0?'right':'left'):(position[3*a+2]>(id===16?2.4:0)?'front':'back')
    for(let k=0;k<3;k++){
      const j=indices[t+k]
      assert(isPane(j),label+' material split')
      seat[which].push(...position.slice(3*j,3*j+3),...normal.slice(3*j,3*j+3),...uv.slice(2*j,2*j+2),panel[4*j+1])
    }
    checked++
  }
  const counts=['left','right','front','back'].map(k=>seat[k].length/27)
  assert(counts.every(n=>n>0),label+' missing optical side')
  if(lod===2)console.log(label,'pane triangles',counts)
  if(expected)captures.push(seat)
}
console.log('registered real pane triangles',checked)
if(process.env.PAINT_GL==='1'){
  const {chromium}=await import('../../../apps/web/node_modules/playwright/index.mjs')
  const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
  const fail=[]
  try{
    const page=await browser.newPage()
    for(const theme of themes){
      const {data,jpg}=await page.evaluate(run,{seats:captures.filter(c=>c.theme===theme),theme,roadFrame,shader,sheet:process.env.SHEET==='1'})
      writeFileSync('coupepins-'+theme+'.json',JSON.stringify(data))
      if(jpg)writeFileSync('coupepins-'+theme+'.jpg',Buffer.from(jpg,'base64'))
      for(const m of data){
        console.log(theme,JSON.stringify(m))
        if(!m.upgrade||m.coverage<.83||m.coverage+1e-5<m.before||m.outside)fail.push([theme,'shape',m])
        if(m.light){
          for(const t of m.light)if(!(t.center>0&&t.night<t.day&&t.park<=t.day&&t.response>.05&&t.rebase<2))
            fail.push([theme,'light',m.id,t])
        }
      }
    }
    console.log('flags',fail.length,fail.slice(0,5))
    assert.equal(fail.length,0)
  }finally{await browser.close()}
}

function run({seats,theme,roadFrame,shader,sheet}){
  const canvas=document.createElement('canvas')
  const W=512,H=138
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
    uniform float hand,model,gauge,code,sunDown,parked,yaw,crossfall;
    uniform int mode;
    uniform vec3 remote,look;
    mat3 rotation(){
      float c=cos(yaw),s=sin(yaw),a=sin(crossfall),b=cos(crossfall);
      return mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,b,-a, 0.,a,b);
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
      bool endView=abs(hand)>1.5;
      float sideCenter=row==16.?1.91:-.18;
      float cy=row==16.?1.753:row==15.?1.671:1.209;
      vec2 ndc=vec2((endView?point.x+.18:point.z-sideCenter)/2.08,(point.y-cy)/.56);
      if(mode==1){
        ndc=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        position=vec3(-hand*.601-(row==16.?.178:0.),cy+.56*ndc.y,ndc.x*2.08+sideCenter);
        uv=vec2(-(.25+(gauge+.5+.35*ndc.x)/32.),-10.5+.38*ndc.y);
        normal=vec3(-hand,0.,0.);
        badge=model;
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
  const sheetCanvas=document.createElement('canvas')
  sheetCanvas.width=W*3+56;sheetCanvas.height=8*(H*3+82)+61
  const ink=sheetCanvas.getContext('2d')
  ink.fillStyle='#191e22';ink.fillRect(0,0,sheetCanvas.width,sheetCanvas.height)
  ink.fillStyle='#f3e9de';ink.font='bold 22px sans-serif'
  ink.fillText('Passenger glass   /   '+theme,17,30)
  ink.fillStyle='#a3c7c9';ink.font='17px sans-serif'
  for(const [i,h] of ['Actual window geometry','Optical model with donor posts','Optical model with vehicle posts'].entries())ink.fillText(h,18+i*(W+12),61)
  const rows=[]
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
  for(const s of seats){
    const {id,gauge,code,lod}=s
    const panels=['right','left','front','back'].map(k=>({vao:setup(s[k]),n:s[k].length/9}))
    const draw=(mode,p,hand,model,look,night=0,parked=0,shift=0,turn=0)=>{
      gl.useProgram(p)
      const loc=key=>gl.getUniformLocation(p,key)
      for(const [k,v] of Object.entries({hand,model,gauge,code,sunDown:night,parked,yaw:turn*1.51,crossfall:turn*.061}))
        gl.uniform1f(loc(k),v)
      gl.uniform3fv(loc('look'),look)
      gl.uniform3f(loc('remote'),shift,-shift*.33,shift*.81)
      gl.uniform1i(loc('mode'),mode)
      gl.clearColor(.022,.03,.034,0.);gl.clear(gl.COLOR_BUFFER_BIT)
      const i=hand===1?0:hand===-1?1:hand===2?2:3
      gl.bindVertexArray(panels[i].vao)
      gl.drawArrays(gl.TRIANGLES,0,mode===1?3:panels[i].n)
      const rgba=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
      if(gl.getError()!==gl.NO_ERROR)throw Error('readback')
      return rgba
    }
    const y=69+(id-10)*(H*3+82)
    const paint=(column,dy)=>{
      if(!sheet||lod!==2)return
      const x=17+column*(W+12)
      ink.fillStyle='#060809';ink.fillRect(x,y+dy,W,H)
      ink.drawImage(canvas,x,y+dy)
    }
    const mix=(a,b)=>{
      let union=0,both=0
      for(let k=0;k<a.length;k+=4){
        const i=a[k]>127,j=b[k]>127
        if(i||j)union++
        if(i&&j)both++
      }
      return both/Math.max(1,union)
    }
    const p=shaders[0]
    const mesh=draw(0,p,1,id,[1,0,0]);paint(0,0)
    const old=draw(1,p,1,0,[-1,0,0]);paint(1,0)
    const current=draw(1,p,1,id,[-1,0,0]);paint(2,0)
    const before=mix(mesh,old),coverage=mix(mesh,current)
    // A ray through the bonnet or boot must never select end glass
    // behind its origin, even when parallel to the end-stop plane.
    const z=s.right.filter((_,k)=>k%9===2)
    const lower=Math.min(...z)-.04,upper=Math.max(...z)+.04
    let outside=0
    for(let i=0;i<current.length;i+=4){
      const station=((i/4%W+.5)/W*2-1)*2.08+(id===16?1.91:-.18)
      if((station<lower||station>upper)&&current[i]>127)outside++
    }
    const item={id,lod,before,coverage,outside,upgrade:coverage>before}
    rows.push(item)
    if(lod!==2)continue
    const describe=(col,headline)=>{
      if(!sheet)return
      ink.fillStyle='#c3d2d5';ink.font='15px sans-serif'
      ink.fillText(headline,18+col*(W+12),y+H+22)
    }
    describe(0,['ROTHE Vesper','SEN Nami','HARROW D7','ROTHE Consul','SEN Mica','HARROW D2','HARROW H82','SEN Sumi'][id-10]+'    /    Daylight')
    describe(1,'Parked    /    no cabin lamps')
    describe(2,'Moving    /    night')
    item.light=[]
    const mean=(a,b)=>{
      let n=0,v=0
      for(let i=0;i<a.length;i+=4)if(a[i+3]){
        if(a[i]===255&&a[i+1]===0&&a[i+2]===255)throw Error('non-finite glass')
        for(let j=0;j<3;j++)v+=b?Math.abs(a[i+j]-b[i+j]):a[i+j]
        n+=3
      }
      return v/n
    }
    for(const [path,p] of shaders.entries()){
      for(const hand of [1,-1,2,-2]){
        const sgn=Math.sign(hand),end=Math.abs(hand)>1
        const view=end?[.101,.183,sgn]:[sgn,.047,.091]
        const alt=end?[-.269,.183,sgn]:[sgn,.047,-.212]
        const origin=draw(2,p,hand,id,view,0,0,0,1)
        if(!path&&hand===1)paint(0,H+31)
        const stopped=draw(2,p,hand,id,view,0,1,0,1)
        if(!path&&hand===1)paint(1,H+31)
        const dark=draw(2,p,hand,id,view,1,0,0,1)
        if(!path&&hand===1)paint(2,H+31)
        const changed=draw(2,p,hand,id,alt,0,0,0,1)
        if(!path&&hand===1)paint(0,H*2+38)
        if(!path&&hand===2)paint(1,H*2+38)
        if(!path&&hand===-2)paint(2,H*2+38)
        const far=path?origin:draw(2,p,hand,id,view,0,0,30000,1)
        let rebase=0,center=0
        for(let k=0;k<far.length;k++){
          if(k%4===3&&far[k])center++
          rebase=Math.max(rebase,Math.abs(far[k]-origin[k]))
        }
        item.light.push({path,hand,center,day:mean(origin),night:mean(dark),park:mean(stopped),response:mean(origin,changed),rebase})
      }
    }
  }
  return {data:rows,jpg:sheet?sheetCanvas.toDataURL('image/jpeg',.961).split(',')[1]:undefined}
}
