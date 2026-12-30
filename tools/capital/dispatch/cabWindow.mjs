// Hosted Node 24. Use the actual uploaded hatchback, its tagged signed
// glass and the moving-car optical path. The plain studio light on the
// surrounding sheet metal is for inspecting silhouette and fit only.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {Works,root,library} from '../terrace/load.mjs'
import {chromium} from '../../../apps/web/node_modules/playwright/index.mjs'

const {fleet}=await library('../urban/fleet.ts')
const {registerDye}=await library('mobility/workshop/dyes.ts')
const {roadLot,roadDemand}=await library('mobility/trafficPaint.ts')
const {cutLights}=await library('mobility/motor/transmission.ts')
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
function mark(src,action){
  assert(shader.includes(src),src+' moved')
  shader=shader.replace(src,src+action)
}
// Record the material actually visible after first-hit selection. Keep
// discard active. A nearer surface invalidates a previously logged hit.
mark('cabin=upholstery*fill+stripTint*(.014+.06*float(coach))*night;',
  ' label=rest?2.:3.; witness=t;')
mark('cabin=mix(cabin,web*fill,1.-smoothstep(-aa,aa,cut));',
  ' if(cut<0.){label=buckle<.0||tongue<.0?5.:4.; witness=t;}')
mark('cabin=fill*(shelf+.149*(1.-smoothstep(-aa,aa,handle)));',
  ' label=6.; witness=t;')
mark('cabin=mix(cabin,rubber*fill,1.-smoothstep(.014-aa,.017+aa,turn));',
  ' if(turn<.017){label=7.; witness=t;}')
mark('cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));',
  ' label=8.; witness=wT;')
mark('transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);',
  ' if(closest<witness-.00001)label=1.;')
const gate='bool streetSeat='
assert(shader.includes(gate))
shader=shader.replace(gate,gate+'option>.5&&')

const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const groups=[]
  for(const lod of [0,1,2]){
    const w=new Works()
    fleet(w,theme,11,lod)
    registerDye(w,11)
    const light=cutLights(w,11,lod)
    assert.equal(!!light,lod===2)
    const {panel,data}=finish(prepareWorks(w,false,true))
    const {position,normal,color,uv,indices}=data
    const list=new Float32Array(position.length/3*12)
    let panes=0
    for(let i=0;i<position.length/3;i++){
      const u=uv[2*i],v=uv[2*i+1]
      if(v< -9.95&&v> -11.95&&Math.abs(u)>.25&&Math.abs(u)<.5){
        assert.equal(panel[4*i+1],11,'unregistered cabin')
        panes++
      }
      list.set(position.subarray(i*3,i*3+3),12*i)
      list.set(normal.subarray(i*3,i*3+3),12*i+3)
      list.set(color.subarray(i*4,i*4+3),12*i+6)
      list.set([u,v,panel[4*i+1]],12*i+9)
    }
    assert(panes>=48,'no real sash')
    groups.push({list:Array.from(list),indices:Array.from(indices),lod})
  }
  const code=roadDemand(roadLot(theme,4),5,0)
  const {rows,jpg}=await page.evaluate(run,{shader,roadFrame,groups,code})
  writeFileSync('cabWindow-'+theme+'.jpg',Buffer.from(jpg,'base64'))
  writeFileSync('cabWindow-'+theme+'.json',JSON.stringify(rows,null,2))
  console.log(theme,rows)
  for(const r of rows){
    assert.equal(r.bad,0,r.view+' unstable')
    assert.equal(r.unstableProfile,0,r.view+' mask changed')
    assert.equal(r.unlitDelta,0,r.view+' night changed')
    assert.equal(r.staticDrift,0,r.view+' rebase drift')
    if(r.view==='far')assert.equal(r.changed,0,'changed far fill')
    if(r.view==='profile'||r.view==='close'){
      assert(r.head>120&&r.seat>340&&r.belt>30&&r.catch>6&&r.changed>300&&r.sun>8,'lost fitted chair or belt')
      assert(r.open>300,'lost cross-car visibility')
    }
  }
  assert(rows.reduce((s,r)=>s+r.shelf,0)>22,'missing rear screen')
  assert(rows.reduce((s,r)=>s+r.steer,0)>42,'missing wheel')
 }
}finally{await browser.close()}

function run({shader,roadFrame,groups,code}){
  const W=772,H=328
  const base=document.createElement('canvas')
  base.width=W;base.height=H
  const gl=base.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,
    alpha:true,premultipliedAlpha:false,depth:true})
  if(!gl)throw Error('WebGL2')
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const header=`#version 300 es
    precision highp float;precision highp int;
    #define LUMEN
    #define PORT_FACE
    #define THIN_INSTANCES
    #define MOTOR_TRACTION
    #define DIFFUSE
    #define UV1
    uniform mat3 camera;
    uniform vec3 eyeP,origin;
    uniform vec2 lens;
    uniform float demand,dark,option,show,transmits,solarSide;
  `
  const vert=header+`
    layout(location=0)in vec3 vertex;
    layout(location=1)in vec3 normal;
    layout(location=2)in vec3 rgb;
    layout(location=3)in vec2 chart;
    layout(location=4)in float mark;
    out vec3 N,paint,site,world,offset;
    out vec2 address;
    out float badge;
    void main(){
      vec3 position=vertex;
      vec3 componentP=vertex;
      vec2 uv=chart;
      mat4 finalWorld=mat4(1.);
      finalWorld[3].xyz=origin;
      ${roadFrame}
      site=vertex;offset=componentP;world=origin+vertex;
      address=chart;badge=mark;N=normal;paint=rgb;
      vec3 local=transpose(camera)*(vertex-eyeP);
      float d=-local.z;
      gl_Position=vec4(local.xy/lens,d*1.00013-.066,d);
    }
  `
  const frag=header+`
    in vec3 N,paint,site,world,offset;
    in vec2 address;
    in float badge;
    out vec4 result;
    float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
    float siteNoise(vec2 p){return siteHash(p);}
    void main(){
      vec3 normalW=normalize(N),viewDirectionW=normalize(eyeP-site);
      vec3 lumenP=site,componentP=offset,vPositionW=world;
      vec2 vDiffuseUV=address,motorLights=vec2(0.,demand);
      vec4 fitted=vec4(transmits>.5?319.:0.,badge,0.,0.);
      vec4 paneSun=vec4(normalize(vec3(solarSide,dark>.5?-.4:.34,.147)),1.65);
      float portTime=.71,witness=1.e9,label=1.;
      vec3 finalSpecular=vec3(.035);
      vec4 color=vec4(.119,.135,.153,1.);
      if(badge<10.5||badge>11.5){
        if(show<.5)discard;
        vec3 top=vec3(.56,.78,.27);
        float n=.538+.42*dot(normalW,normalize(top));
        float rim=.096*pow(1.-abs(dot(normalW,viewDirectionW)),3.);
        float gloss=pow(max(.0,dot(normalW,normalize(top+viewDirectionW))),38.);
        vec3 trim=paint*n+.141*gloss+rim;
        result=vec4(trim*(1.-dark*.56),254./255.);
        return;
      }
      ${shader}
      vec3 linear=roadWindow.rgb;
      if(roadWindow.a<-.5||any(isnan(linear))||any(isinf(linear))){
        result=vec4(1.,0.,1.,1.);return;
      }
      result=vec4(sqrt(max(vec3(.0),linear))*1.37,label/255.);
    }
  `
  const p=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
    const sh=gl.createShader(type)
    gl.shaderSource(sh,code);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(p,sh)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
  gl.useProgram(p)
  gl.viewport(0,0,W,H)
  const models=groups.map(({list,indices})=>{
    const vao=gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(list),gl.STATIC_DRAW)
    for(const [location,size,offset] of [[0,3,0],[1,3,3],[2,3,6],[3,2,9],[4,1,11]]){
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location,size,gl.FLOAT,false,48,4*offset)
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW)
    return {vao,n:indices.length}
  })
  // First two poses are the eye, aim and lens of the real fleet
  // captures, converted back to the tangent frame from their metadata.
  const views=[
    ['profile',[-4.723,1.183,.647],[0,.989,.08],.688,2,0],
    ['approach',[3.922,1.443,4.89],[0,.98,.08],.681,2,0],
    ['close',[3.209,1.334,.52],[0,1.14,-.129],.483,2,0],
    ['quarter',[-2.619,1.923,-2.993],[0,1.04,-.672],.472,2,0],
    ['drivers',[-2.419,1.378,.846],[0,1.156,.152],.472,2,0],
    ['night',[3.391,1.39,-.416],[0,1.082,-.207],.472,2,1],
    ['street',[9.42,1.57,.413],[0,1.15,.08],.352,1,0],
    ['far',[182,11.,.48],[0,.89,.08],.875,0,0],
  ]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const canvas=document.createElement('canvas')
  canvas.width=W*3+8;canvas.height=H*3+8
  const ctx=canvas.getContext('2d')
  const rows=[]
  for(const [j,[view,eye,aim,angle,lod,dark]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(v=>-v)]
    const ly=Math.tan(angle*.5)
    const {vao,n}=models[lod]
    gl.bindVertexArray(vao)
    gl.uniformMatrix3fv(loc('camera'),false,matrix)
    gl.uniform3fv(loc('eyeP'),eye)
    gl.uniform2f(loc('lens'),ly*W/H,ly)
    gl.uniform1f(loc('demand'),code)
    gl.uniform1f(loc('dark'),dark)
    function draw(show,enabled,rebase,transmits,side=1){
      gl.uniform1f(loc('solarSide'),side)
      gl.uniform1f(loc('show'),show)
      gl.uniform1f(loc('option'),enabled)
      gl.uniform1f(loc('transmits'),transmits)
      gl.uniform3f(loc('origin'),rebase,-.681*rebase,.342*rebase)
      gl.clearColor(.128,.156,.176,0.)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,0)
      const r=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,r)
      if(gl.getError()!==0)throw Error('readback')
      return r
    }
    const film=lod===2?1:0
    const a=draw(0,1,0,film),b=draw(0,0,0,film)
    const c=draw(0,1,27561,film),d=draw(1,1,0,film)
    const left=draw(0,1,0,film,-1), dims=draw(0,0,0,film,-1)
    const full=film?draw(0,1,0,0):a
    const data=ctx.createImageData(W,H)
    const tally={sun:0,near:0,total:0,before:0,unlitDelta:0,unstableProfile:0,view,head:0,seat:0,belt:0,catch:0,shelf:0,steer:0,open:0,bad:0,changed:0,staticDrift:0}
    for(let i=0;i<W*H;i++){
      const k=4*i,alpha=a[k+3]
      if(alpha===255)tally.bad++
      if(alpha!==b[k+3]||alpha!==left[k+3])tally.unstableProfile++
      if(alpha===2||alpha===3){
        tally.total+=a[k]+a[k+1]+a[k+2]
        tally.before+=b[k]+b[k+1]+b[k+2]
        tally.near++
        const difference=v=>Math.max(0,...[0,1,2].map(i=>Math.abs(a[k+i]-v[k+i])))
        if(difference(left)>5)tally.sun++
        if(dark)tally.unlitDelta=Math.max(tally.unlitDelta,difference(dims))
      }
      if(alpha===2)tally.head++
      if(alpha===3)tally.seat++
      if(alpha===4)tally.belt++
      if(alpha===5)tally.catch++
      if(alpha===6)tally.shelf++
      if(alpha===7||alpha===8)tally.steer++
      if(!alpha&&full[k+3]>0)tally.open++
      if(Math.max(...[0,1,2].map(v=>Math.abs(a[k+v]-b[k+v])))>=4)tally.changed++
      if([0,1,2,3].some(v=>a[k+v]!==c[k+v]))tally.staticDrift++
      if(j<2){
        const dst=4*((H-1-Math.floor(i/W))*W+i%W)
        for(let n=0;n<3;n++)data.data[dst+n]=d[k+n]
        data.data[dst+3]=255
      }
    }
    if(j===0||j===2||j===5){
      const row=j===0?0:j===2?1:2
      for(const [n,buf] of [b,a,left].entries()){
        for(let i=0;i<W*H;i++){
          const dst=4*((H-1-Math.floor(i/W))*W+i%W),src=4*i
          for(let k=0;k<3;k++)data.data[dst+k]=buf[src+k]
          data.data[dst+3]=255
        }
        ctx.putImageData(data,n*(W+4),row*(H+4))
      }
    }
    tally.reduction=tally.before?+(100*(1-tally.total/tally.before)).toFixed(2):0
    rows.push(tally)
  }
  return {rows,jpg:canvas.toDataURL('image/jpeg',.971).split(',')[1]}
}
