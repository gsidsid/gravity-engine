// Hosted only. Exercise production Vesper body 10 across the actual
// thin-instance finish and transmission path. Keep physical shell and
// cabin diagnostics separate, with an otherwise identical fallback.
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
  ' label=second?(rest?2.:3.):show>1.5?(x>0.?61.:62.):r.y+size.y>.406?9.:10.; witness=t;')
mark('if(tab<.0)web=mix(web,vec3(.481,.388,.255),smoothstep(.003,.009,abs(z-.026)));',
  ' if(cut<0.){label=guide<.0||tab<.0?5.:4.; witness=t;}')
mark('cabin=mix(cabin,felt*fill,1.-smoothstep(-aa,aa,end));',
  ' label=speaker>.3?11.:6.; witness=t;')
mark('cabin=mix(cabin,wheel*fill,1.-smoothstep(-aa,aa,contour));',
  ' label=8.; witness=wT;')
mark('cabin=panel*fill;',
  ' label=12.; witness=t;')
mark('transmitted=mix(transmitted,clamp(cabin,vec3(.023),vec3(.917)),reach);',
  ' if(closest<witness-.00001)label=1.;')
const gate='bool rotTrim=cabinID==10&&aa<.029;'
assert(shader.includes(gate))
shader=shader.replace(gate,'bool rotTrim=cabinID==10&&aa<.029&&option>.5;')

const finish=it=>{for(;;){const step=it.next();if(step.done)return step.value}}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
 const page=await browser.newPage()
 for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  const groups=[]
  for(const lod of [0,1,2]){
    const w=new Works()
    fleet(w,theme,10,lod)
    registerDye(w,10)
    const light=cutLights(w,10,lod)
    assert.equal(!!light,lod===2)
    const {panel,data}=finish(prepareWorks(w,false,true))
    const {position,normal,color,uv,indices}=data
    const list=new Float32Array(position.length/3*12)
    let panes=0,flank=0
    for(let i=0;i<position.length/3;i++){
      const u=uv[2*i],v=uv[2*i+1]
      if(v< -9.95&&v> -11.95&&Math.abs(u)>.25&&Math.abs(u)<.5){
        assert.equal(panel[4*i+1],10,'unregistered cabin')
        if(u<0)flank++
        panes++
      }
      list.set(position.subarray(i*3,i*3+3),12*i)
      list.set(normal.subarray(i*3,i*3+3),12*i+3)
      list.set(color.subarray(i*4,i*4+3),12*i+6)
      list.set([u,v,panel[4*i+1]],12*i+9)
    }
    // Two fixed rear sails are opaque. Each side has two lights, the
    // front and rear screens have 2/4/8 chords. Count both signs of U
    // separately so a glazed rear sail cannot replace a missing door.
    assert.equal(flank,4*4*[1,2,3][lod],theme+' '+lod+' door or quarter')
    assert.equal(panes-flank,4*2*[2,4,8][lod],theme+' '+lod+' end screens')
    groups.push({list:Array.from(list),indices:Array.from(indices),laminate:Array.from(light||[]),lod})
  }
  const code=roadDemand(roadLot(theme,0),5,0)
  const {rows,jpg,labels}=await page.evaluate(run,{shader,roadFrame,groups,code,throughVertex,throughFragment})
  writeFileSync('leatherTrack-'+theme+'.jpg',Buffer.from(jpg,'base64'))
  writeFileSync('leatherTrack-'+theme+'.json',JSON.stringify(rows,null,2))
  writeFileSync('leatherShapes-'+theme+'.jpg',Buffer.from(labels,'base64'))
  console.log(theme,rows.filter(r=>r.view.startsWith('sweep')))
  console.log(theme,'isolated front seat fragments',rows.filter(r=>r.tears!==undefined).map(r=>[r.view,r.tears,r.hardware]))
  for(const r of rows){
    if(r.view.startsWith('sweep')){
      assert(r.area>8000,r.view+' lost seat')
      assert(r.worst<=3,r.view+' breaks the side profile')
      continue
    }
    assert.equal(r.bad,0,r.view+' unstable')
    assert.equal(r.staticDrift,0,r.view+' rebase drift')
    if(r.view==='far')assert.equal(r.changed,0,'changed far fill')
    if(r.view==='profile'||r.view==='close'){
      assert(r.bridge>60&&r.front>180&&r.changed>600,'lost integrated shoulder')
      assert(r.open>300,'lost cross-car visibility')
      assert.equal(r.tears,0,'detached bolster at '+r.view)
      assert.equal(r.missing,0,'opening in front seat at '+r.view)
    }
    if(r.view==='stileL'||r.view==='stileR'){
      assert(r.front>20000&&r.bridge>4500,'lost formed yoke')
      assert.equal(r.tears,0,'seat split at '+r.view)
    }
  }
  const count=key=>rows.reduce((s,r)=>s+(r[key]||0),0)
  assert(count('head')>100&&count('seat')>320,'lost folding rear seats')
  assert(count('belt')>120&&count('catch')>10,'lost exposed guides')
  assert(count('speaker')>55&&count('shelf')>120,'lost load screen')
  assert(count('steer')>42,'missing wheel')
  assert(count('brow')>50,'missing metal control brow')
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
      vec4 fitted=vec4(transmits>.5?319.:0.,badge,0.,0.);
      vec4 paneSun=vec4(0.,dark>.5?-.4:.67,0.,1.);
      float portTime=.71,witness=1.e9,label=1.;
      vec3 finalSpecular=vec3(.035);
      vec4 color=vec4(.119,.135,.153,1.);
      if(badge<9.5||badge>10.5){
        if(show<.5)discard;
        if(show>1.5){
          float surfaceId=254.;
          // Physical shell, upper insert, raised welt, or tubular guide.
          float r=abs(abs(site.x)-.337);
          if(r<.231&&site.y>.772&&site.y<1.239&&abs(site.z+.08)<.185){
            surfaceId=site.y>1.09?122.:(r>.124&&site.z>-.05)?123.:121.;
          }
          result=vec4(site.y,site.z,0.,surfaceId/255.);
          return;
        }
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
    // The isolated pane diagnostic discards every other fragment. Keep
    // the relative order of all potential pane triangles, including
    // mixed IDs. Full assemblies and optical checks retain every face.
    const glass=[]
    for(let i=0;i<indices.length;i+=3){
      const a=list[indices[i]*12+11],b=list[indices[i+1]*12+11],c=list[indices[i+2]*12+11]
      if(Math.min(a,b,c)<=10.5&&Math.max(a,b,c)>=9.5)glass.push(indices[i],indices[i+1],indices[i+2])
    }
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices.concat(glass)),gl.STATIC_DRAW)
    return {vao,n:indices.length,glass:glass.length}
  })
  // First two poses are the eye, aim and lens of the real fleet
  // captures, converted back to the tangent frame from their metadata.
  const pose=(x,y,z,rear=false)=>{
    const sign=rear?-1:1
    x-=rear?8271.951230400366:8187.788998535527
    z-=rear?6640.500930815039:6696.750911895166
    return [sign*(-.4830283894059965*x-.8756046910723179*z),y-360.014,sign*(.8756046910723179*x-.4830283894059965*z)]
  }
  const crop=fov=>2*Math.atan(Math.tan(.5*fov)*(16/9)*H/W)
  const views=[
    ['front258',pose(8190.17577783672,361.3268624,6690.951178253875),pose(8187.859046910813,360.72974,6696.712269624013),crop(.6592443046176095),2,0],
    ['rear258',pose(8273.978333317855,361.53861440000003,6634.981495533392,true),pose(8272.021278775652,360.72974,6640.462288543887,true),crop(.7771952327035464),2,0],
    ['profile',[4.312,1.258,.513],[0,1.04,-.268],.421,2,0],
    ['close',[-2.808,1.308,.398],[0,1.035,-.231],.414,2,0],
    ['quarter',[1.293,1.934,-3.247],[0,1.015,-.794],.413,2,0],
    ['night',[.642,1.673,3.19],[0,.987,.008],.399,2,1],
    ['stileL',[-1.861,1.093,-.041],[0,1.042,-.038],.414,2,0],
    ['stileR',[1.861,1.093,-.041],[0,1.042,-.038],.414,2,0],
    ['street',[11.51,1.57,3.19],[0,1.035,.088],.358,1,0],
    ['far',[182,11.,.48],[0,.89,.08],.875,0,0],
  ]
  for(const s of [-1,1])for(const z of [-.95,-.746,-.56,-.352,-.174,-.047,.097,.183,.257,.341,.483,.683,.971,1.252]){
    views.push(['sweep'+(s>0?'R':'L')+z,[s*2.973,1.263,z],[0,1.047,-.079],.414,2,0])
  }
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const loc=name=>gl.getUniformLocation(p,name)
  const canvas=document.createElement('canvas')
  canvas.width=W*2+4;canvas.height=H*3+8
  const ctx=canvas.getContext('2d')
  const labels=document.createElement('canvas')
  labels.width=2*W+4;labels.height=2*H+4
  const debug=labels.getContext('2d')
  const rows=[]
  for(const [j,[view,eye,aim,angle,lod,dark]] of views.entries()){
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(v=>-v)]
    const ly=Math.tan(angle*.5)
    const {vao,n,glass}=models[lod]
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
      gl.drawElements(gl.TRIANGLES,show?n:glass,gl.UNSIGNED_INT,show?0:4*n)
      const r=new Uint8Array(W*H*4)
      gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,r)
      if(gl.getError()!==0)throw Error('readback')
      return r
    }
    if(view.startsWith('sweep')){
      // Rolling past each side. At these angles a ray cannot traverse
      // the front yoke's two harness mouths. The near seat silhouette
      // must stay continuous, ignoring bodywork masking the glass.
      // Keep all original window derivatives. These final 28 passes
      // need neither the grille nor the door skin outside this crop.
      gl.enable(gl.SCISSOR_TEST)
      gl.scissor(308,20,416,370)
      const g=draw(2,1,0,1),seat=eye[0]>0?61:62
      let area=0,gaps=0,maxGap=0,run=0,worst=0,backup=0
      for(let y=20;y<390;y++){
        let last=-1,m=0
        for(let x=308;x<724;x++){
          const tag=g[4*(y*W+x)+3]
          if(tag===254){last=-1;continue}
          if(tag>=121&&tag<=123)backup++
          if(tag!==seat)continue
          area++
          if(last>=0)m=Math.max(m,x-last-1)
          last=x
        }
        maxGap=Math.max(maxGap,m)
        run=m>=2?run+1:0
        if(m>=2)gaps++
        worst=Math.max(worst,run)
      }
      rows.push({view,area,gaps,maxGap,worst,backup})
      continue
    }
    const film=lod===2?1:0
    const a=draw(0,1,0,film),b=draw(0,0,0,film)
    const c=draw(0,1,27561,film)
    const full=film?draw(0,1,0,0):a
    const inspect=[2,3,6,7].indexOf(j)
    const witness=inspect>=0?draw(2,1,0,film):null
    const d=draw(1,1,0,film)
    const plate=film?filmDraw(eye,right,up,forward,ly,dark):d
    const data=ctx.createImageData(W,H)
    const tally={view,head:0,seat:0,belt:0,catch:0,shelf:0,steer:0,open:0,bad:0,changed:0,staticDrift:0,bridge:0,front:0,speaker:0,brow:0}
    for(let i=0;i<W*H;i++){
      // Read tags only on the assembled vehicle. The metal draw
      // overwrites the markers behind pillars, belt rail or roof.
      const k=4*i,alpha=d[k+3]
      if(alpha===9)tally.bridge++
      if(alpha===10)tally.front++
      if(alpha===11)tally.speaker++
      if(alpha===12)tally.brow++
      if(alpha===255||a[k+3]===255)tally.bad++
      if(alpha===2)tally.head++
      if(alpha===3)tally.seat++
      if(alpha===4)tally.belt++
      if(alpha===5)tally.catch++
      if(alpha===6)tally.shelf++
      if(alpha===7||alpha===8)tally.steer++
      if(!a[k+3]&&full[k+3]>0)tally.open++
      if(alpha!==254&&Math.max(...[0,1,2].map(v=>Math.abs(a[k+v]-b[k+v])))>=4)tally.changed++
      if([0,1,2,3].some(v=>a[k+v]!==c[k+v]))tally.staticDrift++
      if(j<6){
        const dst=4*((H-1-Math.floor(i/W))*W+i%W)
        for(let n=0;n<3;n++)data.data[dst+n]=plate[k+n]
        data.data[dst+3]=255
      }
    }
    if(j<6)ctx.putImageData(data,j%2*(W+4),Math.floor(j/2)*(H+4))
    if(witness){
      const atlas=debug.createImageData(W,H)
      // Cyan and mint are traced sport shells. Amber and red are the
      // physical carrier and lower side welt. Luggage trays and belts
      // stay dark. Separate pixels into 8-connected runs per surface.
      const ink={61:[95,209,232],62:[80,191,151],121:[255,175,40],122:[253,91,38],123:[255,22,86]}
      const visits=new Uint8Array(W*H),queue=new Uint32Array(W*H)
      let hardware=0,orphan=0,tears=0
      const groups=[]
      for(let i=0;i<W*H;i++){
        const k=i*4,t=witness[k+3],dst=4*((H-1-Math.floor(i/W))*W+i%W)
        atlas.data[dst+3]=255
        if(!ink[t]){
          for(let n=0;n<3;n++)atlas.data[dst+n]=.42*plate[k+n]
          continue
        }
        for(let n=0;n<3;n++)atlas.data[dst+n]=ink[t][n]
        if(t>=121)hardware++
        if(visits[i])continue
        visits[i]=1;queue[0]=i
        let count=1,lo=W,hi=0,top=H,base=0
        for(let j=0;j<count;j++){
          const p=queue[j],x=p%W,y=H-1-Math.floor(p/W)
          lo=Math.min(x,lo);hi=Math.max(x,hi);top=Math.min(top,y);base=Math.max(y,base)
          for(const a of [-W,0,W])for(const b of [-1,0,1]){
            const q=p+a+b
            if(q<0||q>=W*H||x+b<0||x+b>=W||visits[q]||witness[4*q+3]!==t)continue
            visits[q]=1;queue[count++]=q
          }
        }
        if(count>8)groups.push({t,count,lo,hi,top,base})
        if(count>17&&base-top>14&&hi-lo<18)orphan+=count
        // Skin islands in an unobstructed side view. A diagonal sliver
        // can span dozens of X coordinates while being only a handful
        // of pixels across. Include both yokes, exclude physical tags.
        if(t<=62&&count>17&&base-top>14&&count<7*(base-top+1))tears+=count
      }
      tally.hardware=hardware;tally.narrowPixels=orphan;tally.tears=tears
      tally.missing=0
      for(let y=106;y<310;y++){
        let previous=-1
        for(let x=393;x<684;x++){
          const id=witness[4*(y*W+x)+3]
          if(id===254){previous=-1;continue}
          if(id!==(eye[0]>0?61:62))continue
          if(previous>=0)tally.missing+=x-previous-1
          previous=x
        }
      }
      tally.components=groups.sort((a,b)=>b.count-a.count).slice(0,10)
      debug.putImageData(atlas,inspect%2*(W+4),Math.floor(inspect/2)*(H+4))
    }
    rows.push(tally)
  }
  return {rows,jpg:canvas.toDataURL('image/jpeg',.971).split(',')[1],
    labels:labels.toDataURL('image/jpeg',.98).split(',')[1]}
}
