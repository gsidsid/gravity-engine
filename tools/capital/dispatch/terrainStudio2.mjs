// Hosted Node 24 + Playwright. No game hooks or replacement vehicle assets.
// The body, contacts, normals, stock chart, factory colour and cabin shader
// are production data. Area lights, floor, shadow and exposure are a bench
// rig for inspecting the real surfaces under repeatable grazing reflections.
import assert from 'node:assert/strict'
import { readFileSync,writeFileSync } from 'node:fs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'
import { Works,root,library } from '../terrace/load.mjs'
const { fleet }=await library('../urban/fleet.ts')
const { coachDye,registerDye,pigments }=await library('mobility/workshop/dyes.ts')
const { roadLot,roadDemand }=await library('mobility/trafficPaint.ts')
const { prepareWorks }=await library('../port/prepared.ts')
const { cutLights }=await library('mobility/motor/transmission.ts')
const { roadFrame,roadGlass }=await library('mobility/motor/roadGlass.ts')
const { expressPane,expressView }=await library('rail/expressGlassShader.ts')
const { intercityPane,intercityView }=await library('fabric/railGlass.ts')
const { apronPane,apronView }=await library('mobility/motor/apronGlass.ts')
const body=readFileSync(new URL('motorpool/finish.ts',root),'utf8')
const begin=body.indexOf('#ifdef DIFFUSE',body.indexOf('export const finish = String.raw'))
const end=body.indexOf(String.fromCharCode(96),begin)
assert(begin>0&&end>begin)
let finish=body.slice(begin,end)
for(const [name,s] of Object.entries({roadGlass,expressPane,expressView,apronPane,apronView,intercityPane,intercityView})){
  finish=finish.replace('$'+'{'+name+'}',()=>s)
}
assert(!finish.includes('$'+'{'))
const complete=it=>{for(;;){const s=it.next();if(s.done)return s.value}}
const pack=typed=>Buffer.from(typed.buffer,typed.byteOffset,typed.byteLength).toString('base64')
const lod=Number(process.env.STUDIO_LOD??2)
const slot=12,dye=Number(process.env.STUDIO_DYE??0)
assert(Number.isInteger(dye)&&pigments[slot][dye])
const width=Number(process.env.STUDIO_WIDTH??1280)
const scale=Number(process.env.STUDIO_SS??1)
const select=process.env.STUDIO_SHOTS?.split(',').map(x=>x.trim()).filter(Boolean)
assert([0,1,2].includes(lod)&&width>=720&&width<=2400)
assert(Number.isInteger(width)&&scale>=1&&scale<=2&&scale*width<=4096)
const faults=[]
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
try{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.error(e))
  for(const theme of (process.env.THEMES??'alpine').split(',')){
    const kit=new Works()
    fleet(kit,theme,slot,lod)
    registerDye(kit,slot)
    const film=cutLights(kit,slot,lod)
    const {data,panel}=complete(prepareWorks(kit,false,true))
    const {position,normal,color,uv,indices}=data
    const verts=new Float32Array(position.length/3*15)
    let paint=0,panes=0
    for(let j=0;j<position.length/3;j++){
      const k=j*15
      verts.set(position.subarray(j*3,j*3+3),k)
      verts.set(normal.subarray(j*3,j*3+3),k+3)
      verts.set(color.subarray(j*4,j*4+3),k+6)
      verts.set(uv.subarray(j*2,j*2+2),k+9)
      verts.set(panel.subarray(j*4,j*4+4),k+11)
      if(panel[j*4]===slot)paint++
      if(panel[j*4+1]===slot)panes++
    }
    // The far drawing has two chords at each end and one per side
    // light. Count every pane and all four vertices at each distance.
    const cabin=[48,96,160]
    assert(paint>500&&panes>=cabin[lod],'missing registered enamel or cabin '+[paint,panes])
    const code=roadDemand(roadLot(theme,4),5,0)
    const stem='terrainStudio-'+theme+'-'+lod
    const {images,log,engine}=await page.evaluate(render,{
      width,scale,select,code,dye,lod,slot,roadFrame,coachDye,finish,
      vertices:pack(verts),triangles:pack(new Uint32Array(indices)),film:film?pack(film):null,
      cards:process.env.STUDIO_DETAILS!=='0'
    })
    const meta={theme,lod,dye,slot,width,scale,paint,panes,colour:preg(pigments[slot][dye]),engine,log}
    function preg(n){return '#'+n.toString(16).padStart(6,'0')}
    console.log(JSON.stringify(meta))
    for(const [name,data] of Object.entries(images)){
      writeFileSync(stem+'-'+name+'.jpg',Buffer.from(data,'base64'))
    }
    writeFileSync(stem+'.json',JSON.stringify(meta,null,2))
    for(const row of log){
      if(row.bad)faults.push([theme,row.name,'invalid shader pixels',row.bad])
      if(row.whole){
        if(row.frame<.015)faults.push([theme,row.name,'clipped framing',row.frame])
        if(row.fill<.15||row.paint<.045||row.panes<.003||row.wheel<.008)
          faults.push([theme,row.name,'missing visible geometry',row])
        if(row.coverage<.998)faults.push([theme,row.name,'uncovered lower body',row.coverage,row.missed])
        if(row.paintSpan<14)faults.push([theme,row.name,'lost body reflection range',row.paintSpan])
        if(row.name!=='profile'&&row.emit<12)faults.push([theme,row.name,'unseen light guides',row.emit])
      }else if(row.name==='wheel'&&row.wheel<.10)faults.push([theme,row.name,'wheel framing',row.wheel])
    }
  }
}finally{await browser.close()}
if(faults.length){console.error(JSON.stringify(faults));process.exitCode=1}

function render({width,scale,select,code,dye,lod,slot,roadFrame,coachDye,finish,vertices,triangles,film,cards}){
  const canvas=document.createElement('canvas')
  const W=canvas.width=Math.round(width*scale),H=canvas.height=Math.round(W*.55)
  const gl=canvas.getContext('webgl2',{antialias:false,depth:true,alpha:true,
    premultipliedAlpha:false,preserveDrawingBuffer:true})
  if(!gl)throw Error('No WebGL 2')
  gl.viewport(0,0,W,H)
  gl.disable(gl.DITHER)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.frontFace(gl.CW)
  const header=`#version 300 es
  precision highp float;
  precision highp int;
  #define LUMEN
  #define PORT_FACE
  #define MOTOR_TRACTION
  #define THIN_INSTANCES
  #define DIFFUSE
  #define UV1
  #define VERTEXCOLOR
  uniform mat3 camera;
  uniform vec3 eyeP;
  uniform vec2 lens;
  uniform float demand,pigment,filmOn;
  `
  const project=`
    vec3 p=transpose(camera)*(site-eyeP);
    float d=-p.z;
    gl_Position=vec4(p.xy/lens,d*1.00013-.066,d);
  `
  const vertex=header+`
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 rgb;
    layout(location=3) in vec2 uv;
    layout(location=4) in vec4 portFace;
    out vec3 N,site,offset,paint;
    out vec2 address;
    out vec4 stamp;
    void main(){
      mat4 finalWorld=mat4(1.);
      vec3 componentP=position;
      vec4 vColor=vec4(rgb,1.);
      vec4 fitted=portFace;
      vec4 motorDemand=vec4(0.,0.,0.,demand);
      vec4 motorPhase=vec4(0.,0.,pigment,filmOn);
      ${roadFrame}
      ${coachDye}
      site=position;N=normal;offset=componentP;paint=vColor.rgb;
      address=uv;stamp=fitted;
      ${project}
    }
  `
  // Fixed white cards in world metres. Reflections have genuine parallax
  // as each panel curves away, even in the perpendicular side elevation.
  const lighting=`
    float strip(float d,float halfWidth,float softness){
      return 1.-smoothstep(halfWidth,halfWidth+softness,abs(d));
    }
    vec3 room(vec3 pos,vec3 ray,float blur){
      vec3 xyz=(vec3(3.34,3.27,4.93)-sign(ray)*pos)/max(abs(ray),vec3(.0001));
      float hit=min(xyz.x,min(xyz.y,xyz.z));
      vec3 at=pos+ray*hit;
      float spread=.036+blur*blur*hit*1.75;
      float window=0.;
      vec3 fill=mix(vec3(.026,.03,.037),vec3(.133,.144,.151),smoothstep(-.16,.94,ray.y));
      if(xyz.y==hit){
        if(ray.y>0.){
          float z=at.z+.075*at.x;
          window=strip(at.x+.935,.313,spread)*strip(z,3.74,spread)*3.6;
          window+=strip(at.x-1.14,.132,spread)*strip(z+.319,3.82,spread)*2.6;
          window+=strip(z-3.892,.192,spread)*strip(at.x,2.221,spread)*2.1;
          fill+=vec3(.09,.095,.107);
        }else fill=vec3(.129,.138,.147);
      }else if(xyz.x==hit){
        float k=sign(ray.x);
        float band=at.y-.038*at.z*k;
        window=strip(band-1.69,.136,spread)*strip(at.z,4.213,spread)*2.32;
        window+=strip(band-1.388,.023,spread)*strip(at.z,3.43,spread)*1.66;
        window+=strip(at.z-3.59*k,.33,spread)*strip(at.y-1.28,1.134,spread)*1.82;
        window+=strip(at.z+3.65*k,.663,spread)*strip(at.y-1.621,1.08,spread)*1.45;
        fill+=vec3(.062,.071,.077)*smoothstep(.03,1.64,at.y);
      }else{
        window=strip(at.y-2.226,.45,spread)*strip(at.x,2.36,spread)*2.1;
        window+=strip(abs(at.x)-2.376,.195,spread)*strip(at.y-1.05,1.03,spread)*1.5;
        window+=strip(at.y-.601,.034,spread)*strip(at.x,1.928,spread)*.77;
      }
      vec3 tint=mix(vec3(.917,.974,1.05),vec3(1.03,.993,.927),smoothstep(-.12,.12,ray.x));
      return fill+tint*window/(1.+2.54*blur);
    }
    vec3 show(vec3 linear){
      vec3 x=max(vec3(0.),linear)*1.28;
      x=(x*(1.96*x+.136))/(x*(1.96*x+.74)+.148);
      return pow(clamp(x,vec3(0.),vec3(1.)),vec3(.49));
    }
    float siteHash(vec2 p){return fract(dot(p,vec2(.87,.43)));}
    float siteNoise(vec2 p){return .48+.15*sin(p.x+.43*p.y);}
  `
  const fragment=header+lighting+`
    in vec3 N,site,offset,paint;
    in vec2 address;
    in vec4 stamp;
    out vec4 result;
    void main(){
      vec3 normalW=normalize(N),viewDirectionW=normalize(eyeP-site);
      vec3 lumenP=site,componentP=offset,vPositionW=site;
      vec2 vDiffuseUV=address,motorLights=vec2(0.,demand);
      vec4 fitted=stamp;
      vec4 paneSun=vec4(.231,.724,.653,1.);
      float portTime=.71;
      vec3 finalSpecular=vec3(.025);
      vec4 color=vec4(paint,1.);
      // Material numbers are integral. Barycentric interpolation at
      // oblique angles may miss a whole-number comparison by one ULP.
      float stock=floor(fitted.z+.5);
      float rough=clamp(fitted.w,.114,.98);
      bool enamel=abs(fitted.x-${slot}.)<.001;
      bool pane=abs(fitted.y-${slot}.)<.001;
      bool wheel=address.y< -23.5&&address.y> -43.;
      float tag=floor((-4.-address.y)*.5+.025);
      bool lamp=tag==5.||tag==6.||tag==9.;
      vec3 n=normalW,v=viewDirectionW;
      vec3 r=reflect(-v,n);
      float f=pow(1.-clamp(dot(n,v),0.,1.),5.);
      float response=stock==66.?.54:stock==65.?.32:stock==71.?.069:enamel?.054:.021;
      vec3 irradiance=vec3(.176,.203,.242)*(.81+.37*n.y);
      irradiance+=vec3(1.07,1.032,.983)*.89*max(0.,dot(n,normalize(vec3(1.12,1.71,1.71))));
      irradiance+=vec3(.897,.97,1.06)*.628*max(0.,dot(n,normalize(vec3(-1.81,1.32,-.561))));
      irradiance+=vec3(1.03,.955,.873)*.44*max(0.,dot(n,normalize(vec3(.237,.647,-1.86))));
      float glossy=enamel?.125:rough;
      vec3 reflection=room(site,r,glossy);
      float softness=1.-.79*rough;
      float fall=smoothstep(.045,.74,site.y);
      float cavity=1.;
      float delta=min(abs(site.z+1.51),abs(site.z-1.49));
      if(wheel)cavity=.64+.36*smoothstep(.676,.832,abs(site.x));
      else if(!enamel&&abs(site.x)<.815&&site.y<.77&&delta<.439)cavity=.379;
      vec3 radiance=paint*paint*irradiance*(enamel?1.23:1.12);
      radiance+=reflection*mix(response,softness,f)*(enamel?.96:softness);
      radiance*=cavity*(.663+.337*fall);
      if(pane||lamp){
        ${finish}
        if(pane){
          radiance=roadWindow.rgb*.96+reflection*mix(.048,.84,f);
          if(roadWindow.a<-.5)radiance=vec3(-2.);
        }else{
          radiance=mix(radiance,color.rgb*color.rgb*1.67,.928);
        }
      }
      float surfaceCode=enamel?1.:pane?3.:wheel?4.:lamp?tag:2.;
      if(any(isnan(radiance))||any(isinf(radiance))||radiance.r< -1.){
        result=vec4(1.,0.,1.,1.);return;
      }
      result=vec4(show(radiance),surfaceCode/255.);
    }
  `
  const floorVS=header+`
    out vec2 q;
    void main(){
      q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
      gl_Position=vec4(q,0.,1.);
    }
  `
  const floorFS=header+`
    in vec2 q;
    out vec4 result;
    void main(){
      vec3 ray=camera*vec3(q*lens,-1.);
      vec2 at=eyeP.xz-ray.xz*eyeP.y/min(-.0001,ray.y);
      vec2 off=abs(at);
      float radial=dot(q,q);
      vec3 wall=mix(vec3(.318,.348,.383),vec3(.146,.165,.189),smoothstep(-.024,.312,ray.y));
      vec3 c=wall;
      if(ray.y<0.){
        float area=exp(-dot(at,at)*.037);
        vec3 floorColour=vec3(.398,.421,.449)+vec3(.241,.238,.233)*area;
        float spread=length(max(off-vec2(.616,1.798),vec2(.0)));
        float box=exp(-2.97*spread*spread);
        float inner=length(max(off-vec2(.713,1.937),vec2(.0)));
        float core=exp(-14.*inner*inner);
        vec2 local=abs(vec2(off.x,abs(at.y+.01))-vec2(.714,1.5));
        vec2 foot=max(local-vec2(.083,.047),vec2(.0));
        float tyre=exp(-201.*dot(foot,foot));
        float hit=1.-.641*box;
        hit*=1.-.489*core;
        hit*=1.-.926*tyre;
        floorColour*=hit;
        c=mix(floorColour,wall,smoothstep(4.836,12.7,length(at)));
      }
      result=vec4(c*(1.-.076*radial),0.);
    }
  `
  // Render only the actual submitted clear-leaf triangles. The offset
  // reproduces the game's second layer behind the opaque cabin return.
  const filmVS=header+`
    layout(location=0)in vec3 pos;
    layout(location=1)in vec3 n;
    layout(location=2)in vec2 tex;
    out vec3 site,orient;
    out vec2 pane;
    void main(){
      site=pos;orient=n;pane=tex;
      ${project}
      p*=1.+.021/max(.12,length(p));
      d=-p.z;
      gl_Position=vec4(p.xy/lens,d*1.00013-.066,d);
    }
  `
  const filmFS=header+lighting+`
    in vec3 site,orient;
    in vec2 pane;
    out vec4 result;
    void main(){
      vec3 n=normalize(orient),v=normalize(eyeP-site);
      float front=clamp(dot(n,v),0.,1.);
      if(front<=.006)discard;
      vec2 u=vec2(abs(pane.x)-2.,pane.y);
      float border=min(min(u.x,u.y),min(1.-u.x,1.-u.y));
      float edge=1.-smoothstep(.004,.023+length(fwidth(u)),border);
      float header=1.-smoothstep(.03,.29,u.y);
      float fresnel=.047+.953*pow(1.-front,5.);
      float path=inversesqrt(.566+.434*front*front);
      float trans=exp2(-(pane.x<0.?1.47:1.13)*path);
      trans*=(1.-fresnel)*(1.-fresnel)*(1.-.31*header-.36*edge);
      vec3 incoming=room(site,reflect(-v,n),.11);
      vec3 ink=vec3(.009,.014,.017)+incoming*(.043+.45*fresnel);
      result=vec4(show(ink),1.-clamp(trans,.018,.56));
    }
  `
  function link(name,vs,fs){
    const p=gl.createProgram()
    for(const [kind,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const sh=gl.createShader(kind)
      gl.shaderSource(sh,source)
      gl.compileShader(sh)
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)){
        const error=gl.getShaderInfoLog(sh)
        const line=Number(/0:(\d+):/.exec(error)?.[1]??1)
        throw Error(name+' '+error+' near '+source.split('\n').slice(Math.max(0,line-4),line+3).join('\n'))
      }
      gl.attachShader(p,sh)
    }
    gl.linkProgram(p)
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(name+' '+gl.getProgramInfoLog(p))
    return p
  }
  const main=link('vehicle',vertex,fragment),floor=link('studio',floorVS,floorFS)
  const glass=film&&link('second leaf',filmVS,filmFS)
  const unpack=(s,T)=>new T(Uint8Array.from(atob(s),ch=>ch.charCodeAt(0)).buffer)
  const model=unpack(vertices,Float32Array),elements=unpack(triangles,Uint32Array)
  const transparent=film&&unpack(film,Float32Array)
  function arrays(list,layout,idx){
    const v=gl.createVertexArray()
    gl.bindVertexArray(v)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER,list,gl.STATIC_DRAW)
    const stride=layout.reduce((s,x)=>s+x,0)
    let offset=0
    for(const [j,n] of layout.entries()){
      gl.enableVertexAttribArray(j)
      gl.vertexAttribPointer(j,n,gl.FLOAT,false,4*stride,4*offset)
      offset+=n
    }
    if(idx){
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW)
    }
    return v
  }
  const car=arrays(model,[3,3,3,2,4],elements)
  const leaf=film&&arrays(transparent,[3,3,2])
  const unit=a=>a.map(x=>x/Math.hypot(...a))
  const sub=(a,b)=>a.map((x,i)=>x-b[i])
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const shots=[
    ['head',[1.124,.774,3.386],[.512,.61,2.398],.538],
    ['stop',[-1.118,.914,-3.478],[-.586,.668,-2.359],.593],
    ['bail',[1.706,.927,-.482],[.924,.767,-.123],.393],
    ['doors',[3.592,1.128,-.329],[.893,.81,-.147],.637],
    ['pilot',[1.891,.905,2.754],[.744,.643,2.284],.486],
    ['lip',[1.738,.488,3.386],[.656,.401,2.185],.467],
    ['brow',[1.01,.498,3.065],[.59,.356,2.393],.37],
    ['soffit',[.32,.23,3.285],[.512,.369,2.394],.362],
    ['tray',[.885,.575,3.651],[.136,.331,2.389],.392],
    ['vent',[2.162,.619,-.744],[.884,.416,-1.023],.594],
    ['heel',[1.947,.592,-3.35],[.605,.463,-2.195],.491],
    ['front',[4.12,1.414,5.827],[0,.713,.11]],
    ['profile',[-10.815,1.051,.084],[0,.723,0]],
    ['rear',[-4.152,1.264,-5.908],[0,.748,-.104]],
    ['scuttle',[-2.027,1.207,3.512],[-.447,.674,1.87],.543],
    ['shoulder',[2.936,1.399,-1.056],[.716,.919,-.419],.566],
    ['tail',[1.938,1.382,-3.66],[.39,.752,-1.944],.523],
    ['wheel',[2.059,.488,1.738],[.806,.363,1.468],.632],
    ['quarter',[2.427,1.279,-2.499],[.748,1.054,-1.467],.414],
    ['sill',[-2.731,.564,1.246],[-.876,.543,.137],.451],
    ['crown',[3.291,4.039,-3.321],[0,.902,-.137]],
    ['nose',[.013,.701,5.426],[0,.735,.13]],
    ['hatch',[.024,.826,-5.487],[0,.746,-.06]],
    // Closure views. The first two see opposite ends of the breakaway
    // hinge. Use the same exposure, room and paint as the wide views.
    ['mirror',[-1.661,1.197,-.21],[-.884,.991,.681],.295],
    ['pod',[1.536,1.193,1.488],[.872,.972,.734],.318],
    ['handle',[1.747,.857,-.593],[.918,.682,-.036],.374],
    ['shut',[1.745,.617,-.689],[.894,.489,-.209],.53],
    ['post',[-1.881,1.567,-.391],[-.671,1.303,-.283],.386],
    ['driver',[-2.139,1.403,-.327],[-.412,1.001,.18],.446],
    ['visor',[.426,1.457,2.276],[-.05,1.156,.299],.284],
    ['rack',[2.106,2.628,1.429],[.181,1.752,-.622],.554],
    ['foot',[1.725,1.955,.941],[.586,1.746,.362],.315],
    ['guard',[-1.694,.823,2.642],[-.82,.527,1.486],.624],
    ['gate',[-1.694,1.386,-3.219],[-.176,1.081,-2.288],.665],
    ['boot',[1.908,1.476,1.71],[.847,1.112,1.335],.556],
  ]
  const images={},log=[]
  const rgba=new Uint8Array(W*H*4)
  const output=document.createElement('canvas')
  output.width=W;output.height=H
  const ctx=output.getContext('2d',{alpha:false})
  const image=ctx.createImageData(W,H)
  const print=document.createElement('canvas')
  print.width=width;print.height=Math.round(width*.55)
  const filter=print.getContext('2d',{alpha:false})
  filter.imageSmoothingEnabled=true
  filter.imageSmoothingQuality='high'
  const take=select?.length?select.map(name=>{
    const shot=shots.find(item=>item[0]===name)
    if(!shot)throw Error('Unrecognized STUDIO_SHOTS camera '+name)
    return shot
  }):shots.slice(11,14).concat(cards?[...shots.slice(0,5),...shots.slice(-5)]:[])
  for(const [name,eye,aim,angle] of take){
    const whole=name==='profile'||name==='front'||name==='rear'
    const forward=unit(sub(aim,eye)),right=unit(cross(forward,[0,1,0])),up=unit(cross(right,forward))
    const matrix=[...right,...up,...forward.map(x=>-x)]
    const projectPoint=v=>{
      const p=sub(v,eye),d=dot(p,forward)
      return [dot(p,right)/d,dot(p,up)/d]
    }
    let ly=angle?Math.tan(angle*.5):0
    if(!angle){
      for(let i=0;i<model.length;i+=15){
        const [x,y]=projectPoint([model[i],model[i+1],model[i+2]])
        ly=Math.max(ly,Math.abs(x)*H/W/.911,Math.abs(y)/.82)
      }
    }
    const lx=ly*W/H
    const run=(p,v)=>{
      gl.useProgram(p)
      gl.bindVertexArray(v)
      const loc=key=>gl.getUniformLocation(p,key)
      gl.uniformMatrix3fv(loc('camera'),false,matrix)
      gl.uniform3fv(loc('eyeP'),eye)
      gl.uniform2f(loc('lens'),lx,ly)
      gl.uniform1f(loc('demand'),code)
      gl.uniform1f(loc('pigment'),dye)
      gl.uniform1f(loc('filmOn'),film?1:0)
    }
    gl.clearColor(.1,.1,.1,0.)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    run(floor,null)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    run(main,car)
    gl.drawElements(gl.TRIANGLES,elements.length,gl.UNSIGNED_INT,0)
    if(film){
      run(glass,leaf)
      gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE)
      gl.depthMask(false)
      gl.drawArrays(gl.TRIANGLES,0,transparent.length/8)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
    }
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
    if(gl.getError()!==0||gl.isContextLost())throw Error(name+' WebGL failed')
    let drawn=0,frame=1,emit=0,bad=0
    const hist=new Uint32Array(256),mat=new Uint32Array(256)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const n=(y*W+x)*4,j=((H-1-y)*W+x)*4
      const id=rgba[n+3]
      mat[id]++
      image.data[j]=rgba[n]
      image.data[j+1]=rgba[n+1]
      image.data[j+2]=rgba[n+2]
      image.data[j+3]=255
      if(id===0)continue
      drawn++
      frame=Math.min(frame,x/W,y/H,(W-x-1)/W,(H-y-1)/H)
      if(id===1)hist[Math.round(.212*rgba[n]+.715*rgba[n+1]+.073*rgba[n+2])]++
      if(id===5||id===6)emit++
      if(id===255)bad++
    }
    // Project fixed interior witness points into the *rendered* vehicle.
    // A clear pixel here is a hole through a door or its near return.
    let count=0,covered=0
    const missed=[]
    if(whole)for(const s of [-1,1])for(let i=0;i<=66;i++)for(let j=0;j<=15;j++){
      const z=-1.067+i*2.122/66,y=.37+.426*j/15
      const [a,b]=projectPoint([.704*s,y,z])
      const x=Math.floor(W*.5*(1+a/lx)),v=Math.floor(H*.5*(1+b/ly))
      count++
      if(rgba[4*(v*W+x)+3])covered++
      else if(missed.length<10)missed.push([x,H-1-v])
    }
    const percentile=q=>{
      let sum=0
      for(let j=0;j<256;j++)if((sum+=hist[j])>=q*mat[1])return j
      return 255
    }
    const f=x=>Math.round(x*1e5)/1e5
    const area=n=>f(n/(W*H))
    log.push({name,whole,eye,aim,verticalFov:f(2*Math.atan(ly)),bad,frame:f(frame),fill:area(drawn),
      paint:area(mat[1]),panes:area(mat[3]),wheel:area(mat[4]),emit,
      paintSpan:percentile(.9)-percentile(.1),count,coverage:whole?f(covered/count):null,missed})
    ctx.putImageData(image,0,0)
    if(scale>1)filter.drawImage(output,0,0,print.width,print.height)
    images[name]=(scale>1?print:output).toDataURL('image/jpeg',.977).split(',')[1]
  }
  return {images,log,engine:gl.getParameter(gl.VERSION)}
}
