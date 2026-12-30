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
const {cutLights,throughVertex,throughFragment}=await library('mobility/motor/transmission.ts')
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
  ' label=(rest?20.:30.)+float(chair); witness=t;')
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
const gate='bool senTrim=cabinID==11&&aa<.029;'
assert(shader.includes('if(senTrim)seatRise=second ? .403 : .481;'))
assert(shader.includes(gate))
shader=shader.replace(gate,'bool senTrim=cabinID==11&&aa<.029&&option>.5;')

const paneRelease='if(P.z>post&&P.z<latch)discard;'
assert(shader.includes(paneRelease))
shader=shader.replace(paneRelease,
  'if(P.z>post&&P.z<latch){if(sashTest>.5){result=vec4(0.,0.,0.,238./255.);return;}discard;}')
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
    groups.push({list:Array.from(list),indices:Array.from(indices),laminate:Array.from(light||[]),lod})
  }
  const code=roadDemand(roadLot(theme,4),5,0)
  const {rows,jpg}=await page.evaluate(run,{shader,roadFrame,groups,code,throughVertex,throughFragment})
  writeFileSync('reedline-'+theme+'.jpg',Buffer.from(jpg,'base64'))
  writeFileSync('reedline-'+theme+'.json',JSON.stringify(rows,null,2))
  console.log(theme,rows)
  for(const r of rows){
    assert.equal(r.bad,0,r.view+' unstable')
    assert.equal(r.staticDrift,0,r.view+' rebase drift')
    if(theme==='alpine'&&r.view==='drivers'){
      assert(r.released>42000&&r.covered>r.released*.83&&r.physical>r.released*.19,'missing physical sash or film')
    }
    if(theme!=='alpine'||r.view==='far'||r.view==='street')assert.equal(r.released+r.behindPost,0,'foreign release')
    if(r.view==='far')assert.equal(r.changed,0,'changed far fill')
    if(r.view==='profile'||r.view==='close'){
      assert(r.head>120&&r.seat>340&&r.belt>30&&r.catch>6&&r.changed>300,'lost fitted chair or belt')
      assert(r.open>300,'lost cross-car visibility')
    }
  }
  for(let chair=0;chair<4;chair++){
    const hits=rows.filter(r=>r.view!=='street'&&r.view!=='far')
    assert(hits.some(r=>r.pads[chair]>18),'hidden pad '+chair)
    assert(hits.some(r=>r.backs[chair]>23),'hidden back '+chair)
  }
  assert(rows.reduce((s,r)=>s+r.shelf,0)>22,'missing rear screen')
  assert(rows.reduce((s,r)=>s+r.steer,0)>42,'missing wheel')
 }
}finally{await browser.close()}

function run({shader,roadFrame,groups,code,throughVertex,throughFragment}){
  const W=1032,H=441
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
    uniform float demand,dark,option,show,transmits,sashTest;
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
      vec4 paneSun=vec4(normalize(vec3(.485,dark>.5?-.4:.67,.42)),1.52);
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
  // The through-film draw is identical to the one registered by
  // transmission.ts. Use a clear studio sky, without street receivers.
  const layer=gl.createProgram()
  for(const [type,code] of [[gl.VERTEX_SHADER,throughVertex],[gl.FRAGMENT_SHADER,throughFragment]]){
    const defs=type===gl.VERTEX_SHADER?'#define attribute in\n#define varying out\n':
      '#define varying in\n#define gl_FragColor glassColour\nout highp vec4 glassColour;\n'
    const sh=gl.createShader(type)
    gl.shaderSource(sh,'#version 300 es\n'+defs+code)
    gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
    gl.attachShader(layer,sh)
  }
  gl.linkProgram(layer)
  if(!gl.getProgramParameter(layer,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(layer))
  const face=gl.createVertexArray()
  gl.bindVertexArray(face)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  const laminate=groups[2].laminate
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(laminate),gl.STATIC_DRAW)
  for(const [name,n,k] of [['position',3,0],['normal',3,3],['uv',2,6]]){
    const attr=gl.getAttribLocation(layer,name)
    gl.enableVertexAttribArray(attr)
    gl.vertexAttribPointer(attr,n,gl.FLOAT,false,32,4*k)
  }
  function filmDraw(eye,r,u,f,ly,dark){
    const dot=v=>eye.reduce((a,b,i)=>a+b*v[i],0)
    const loc=name=>gl.getUniformLocation(layer,name)
    gl.useProgram(layer)
    gl.bindVertexArray(face)
    gl.uniformMatrix4fv(loc('world'),false,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1])
    gl.uniformMatrix4fv(loc('view'),false,[
      r[0],u[0],-f[0],0, r[1],u[1],-f[1],0, r[2],u[2],-f[2],0, -dot(r),-dot(u),dot(f),1])
    gl.uniformMatrix4fv(loc('projection'),false,[
      H/(ly*W),0,0,0, 0,1/ly,0,0, 0,0,-1.00013,-1, 0,0,-.066,0])
    gl.uniform3f(loc('sun'),.523,dark?-.797:.797,.3)
    gl.uniform3f(loc('blockField'),0,0,0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    gl.disable(gl.CULL_FACE)
    gl.depthMask(false)
    gl.colorMask(true,true,true,false)
    gl.drawArrays(gl.TRIANGLES,0,laminate.length/8)
    gl.colorMask(true,true,true,true)
    gl.depthMask(true)
    gl.enable(gl.CULL_FACE)
    gl.disable(gl.BLEND)
    const result=new Uint8Array(W*H*4)
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,result)
    if(gl.getError()!==0)throw Error('laminate draw')
    gl.useProgram(p)
    return result
  }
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
  const pose=(x,y,z)=>{
    x-=8224.518615594361;z-=6662.373015021904
    return [.4830283894059965*x+.8756046910723179*z,y-360.014,-.8756046910723179*x+.4830283894059965*z]
  }
  const aim250=pose(8224.448567219075,360.90986000000004,6662.411657293057)
  const crop=fov=>2*Math.atan(Math.tan(.5*fov)*(16/9)*H/W)
  const views=[
    ['profile',pose(8221.670970986075,361.19703400000003,6658.549915459097),aim250,crop(.8645392760747931),2,0],
    ['approach',pose(8222.131836293167,361.4569136,6668.172748663195),aim250,crop(.7543287759121845),2,0],
    ['close',[3.209,1.334,.52],[0,1.14,-.129],.483,2,0],
    ['quarter',[-2.619,1.923,-2.993],[0,1.04,-.672],.472,2,0],
    ['drivers',[-2.419,1.378,.846],[0,1.156,.152],.472,2,0],
    ['night',[3.391,1.39,-.416],[0,1.082,-.207],.472,2,1],
    ['bow',[-2.741,1.657,2.116],[-.512,1.226,.82],.389,2,0],
    ['cant',[2.506,1.679,-2.87],[.326,1.144,-.936],.447,2,0],
    ['street',[9.42,1.57,.413],[0,1.15,.08],.352,1,0],
    ['far',[182,11.,.48],[0,.89,.08],.875,0,0],
  ]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const canvas=document.createElement('canvas')
  canvas.width=W*2+4;canvas.height=H*4+12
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
    function draw(show,enabled,rebase,transmits,test=0){
      gl.uniform1f(loc('sashTest'),test)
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
    const c=draw(0,1,27561,film)
    const full=film?draw(0,1,0,0):a
    // The moving glass runs behind the reveal and through the waist.
    // Log buried aperture pixels separately. The actual through pass
    // depth-tests against all guards, mirrors, pillars and door trims.
    const loose=film?draw(0,1,0,film,1):a
    const mask=film?draw(1,1,0,film,1):a
    const d=draw(1,1,0,film)
    const plate=film?filmDraw(eye,right,up,forward,ly,dark):d
    const data=ctx.createImageData(W,H)
    const tally={view,head:0,seat:0,pads:[0,0,0,0],backs:[0,0,0,0],belt:0,catch:0,shelf:0,steer:0,open:0,bad:0,changed:0,staticDrift:0,released:0,covered:0,physical:0,behindPost:0}
    for(let i=0;i<W*H;i++){
      const k=4*i,alpha=a[k+3]
      if(loose[k+3]===238&&mask[k+3]!==238)tally.behindPost++
      if(mask[k+3]===238){
        tally.released++
        if(alpha||full[k+3]===0)tally.bad++
        if(d[k+3]===254)tally.physical++
        if(plate[k]!==d[k]||plate[k+1]!==d[k+1]||plate[k+2]!==d[k+2])tally.covered++
      }
      if(alpha===255)tally.bad++
      if(alpha>=20&&alpha<=23){tally.head++;tally.pads[alpha-20]++}
      if(alpha>=30&&alpha<=33){tally.seat++;tally.backs[alpha-30]++}
      if(alpha===4)tally.belt++
      if(alpha===5)tally.catch++
      if(alpha===6)tally.shelf++
      if(alpha===7||alpha===8)tally.steer++
      if(!alpha&&full[k+3]>0)tally.open++
      if(Math.max(...[0,1,2].map(v=>Math.abs(a[k+v]-b[k+v])))>=4)tally.changed++
      if([0,1,2,3].some(v=>a[k+v]!==c[k+v]))tally.staticDrift++
      if(j<8){
        const dst=4*((H-1-Math.floor(i/W))*W+i%W)
        for(let n=0;n<3;n++)data.data[dst+n]=plate[k+n]
        data.data[dst+3]=255
      }
    }
    if(j<8)ctx.putImageData(data,j%2*(W+4),Math.floor(j/2)*(H+4))
    rows.push(tally)
  }
  return {rows,jpg:canvas.toDataURL('image/jpeg',.971).split(',')[1]}
}
