// Hosted only. Render exact Riva panes with the active production
// shader. Trace first-hit seat identity with the real aperture shape.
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
  ' label=10.+float(chair)*2.+float(rest); witness=t;')
mark('transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);',
  ' if(closest<witness-.00001)label=1.;')
const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const groups=[]
  for(const lod of [2,1]){
    const w=new Works()
    fleet(w,theme,0,lod)
    registerDye(w,0)
    const light=cutLights(w,0,lod)
    assert.equal(!!light,lod===2)
    const {panel,data}=finish(prepareWorks(w,false,true))
    const {position,normal,color,uv,indices}=data
    const list=new Float32Array(position.length/3*12)
    let panes=0,flank=0
    for(let i=0;i<position.length/3;i++){
      const u=uv[2*i],v=uv[2*i+1]
      if(v< -9.95&&v> -11.95&&Math.abs(u)>.25&&Math.abs(u)<.5){
        assert(Math.abs(panel[4*i+1])<.0001,'Riva cabin marked as a different model')
        if(u<0)flank++
        panes++
      }
      list.set(position.subarray(i*3,i*3+3),12*i)
      list.set(normal.subarray(i*3,i*3+3),12*i+3)
      list.set(color.subarray(i*4,i*4+3),12*i+6)
      list.set([u,v,v< -9.95&&v> -11.03&&Math.abs(u)>.25&&Math.abs(u)<.28125?1:0],12*i+9)
    }
    assert(flank>=24&&panes-flank>=16,'uncharted aperture')
    groups.push({list:Array.from(list),indices:Array.from(indices),laminate:Array.from(light||[]),lod})
  }
  const code=roadDemand(roadLot(theme,0),5,0)
  const {rows,labels}=await page.evaluate(run,{shader,roadFrame,groups,code,throughVertex,throughFragment})

  writeFileSync('depotPane-'+theme+'.json',JSON.stringify(rows,null,2))
  writeFileSync('depotPane-'+theme+'.jpg',Buffer.from(labels,'base64'))
  console.log(rows)
  for(const r of rows){
    assert(r.driver+r.fold+r.bench>560,'missing interior '+r.view)
    assert.equal(r.invalid,0,'invalid shader')
    assert.equal(r.rebase,0,'origin drift')
  }
  for(const k of ['driver','fold','bench','driverPad','foldPad','benchPad'])
    assert(Math.max(...rows.map(r=>r[k]))>160,'missing '+k)
  assert(Math.max(...rows.map(r=>r.exit))>120,'occluded far panes')
 }
}finally{await browser.close()}

function run({shader,roadFrame,groups,code,throughVertex,throughFragment}){
  const W=690,H=308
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
    uniform vec4 grade;
    uniform vec3 eyeP,origin;
    uniform vec2 lens;
    uniform float demand,dark,option,show,transmits;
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
      vec4 fitted=vec4(transmits>.5?319.:0.,0.,0.,0.);
      vec4 paneSun=vec4(0.,dark>.5?-.4:.67,0.,1.);
      float portTime=.71,witness=1.e9,label=1.;
      vec3 finalSpecular=vec3(.035);
      vec4 color=vec4(.119,.135,.153,1.);
      if(badge<.5){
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
  const views=[
    ['363i',[4.34621689,1.38759609,4.41715118],[0,1.049,-.294],.293,2,1],
    ['driver',[-2.831,1.133,.791],[0,1.052,-.238],.366,2,0],
    ['side',[3.222,1.186,.225],[.111,1.086,-.418],.364,2,0],
    ['bench',[2.138,1.21,-1.187],[0,1.019,-.617],.428,2,1],
    ['meter',[-.521,1.355,3.466],[.0,1.023,-.104],.309,2,0],
    ['warmup',[3.891,1.133,.843],[0,1.031,-.415],.338,1,0],
  ]
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const labels=document.createElement('canvas')

  labels.width=W*2;labels.height=H*views.length
  const debug=labels.getContext('2d'),rows=[]
  for(const [j,[view,eye,aim,angle,lod,dark]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(v=>-v)]
    const ly=Math.tan(angle*.5)
    const {vao,n}=models[lod===2?0:1]
    gl.bindVertexArray(vao)
    gl.uniformMatrix3fv(loc('camera'),false,matrix)
    gl.uniform3fv(loc('eyeP'),eye)
    gl.uniform2f(loc('lens'),ly*W/H,ly)
    gl.uniform1f(loc('demand'),code)
    gl.uniform1f(loc('dark'),dark)
    function draw(show,enabled,rebase,transmits){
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
    const active=lod===2?1:0
    const actual=draw(1,1,0,active),moved=draw(1,1,7182,active)
    const uncut=active?draw(1,1,0,0):actual
    const plate=debug.createImageData(W*2,H)
    const row={view,lod,driver:0,driverPad:0,fold:0,foldPad:0,bench:0,benchPad:0,invalid:0,rebase:0,exit:0}
    const key={10:[186,94,59],11:[255,181,93],12:[81,186,201],13:[140,233,236],
      14:[129,107,161],15:[201,143,230],16:[60,128,93],17:[123,196,151]}
    for(let k=0;k<W*H;k++){
      const i=k*4,l=actual[i+3],q=4*((H-1-Math.floor(k/W))*W*2+k%W)
      if(l===254||l===0){
        if(uncut[i+3]>0&&uncut[i+3]<254)row.exit++
      }
      if(l!==moved[i+3])row.rebase++
      if(l===255)row.invalid++
      if(l===10||l===11)row.driver++
      if(l===11)row.driverPad++
      if(l===12||l===13)row.fold++
      if(l===13)row.foldPad++
      if(l===14||l===15||l===16||l===17)row.bench++
      if(l===15||l===17)row.benchPad++
      for(let c=0;c<3;c++){
        plate.data[q+c]=actual[i+c]
        plate.data[q+4*W+c]=key[l]?.[c]??(l===254?34:l===1?56:12)
      }
      plate.data[q+3]=255;plate.data[q+4*W+3]=255
    }
    debug.putImageData(plate,0,H*j)
    rows.push(row)
  }
  return {rows,labels:labels.toDataURL('image/jpeg',.965).split(',')[1]}
}
