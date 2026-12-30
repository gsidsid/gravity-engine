// Hosted #341. Actual six optics, lamp upload and shoulder steel.
 // Compare with the production kerbpost30 GLSL, including the live
 // glare approximation, real finite strip, weathered shader and film.
// Both sides use the same mounted head, stock, real knife switch, recipes
// and film curves. Metered local environment, no atmosphere/post bloom.
// THEMES=alpine TILE=512 PLATES=1 node tools/capital/dispatch/saddleGlare.mjs
import assert from 'node:assert/strict'
import { writeFileSync,readFileSync } from 'node:fs'
import { library,root,Works } from '../terrace/load.mjs'
import { chromium } from '../../../apps/web/node_modules/playwright/index.mjs'

const themes=(process.env.THEMES??'alpine,ice,badlands').split(',')
const {prepareWorks}=await library('../port/prepared.ts')
const {spanLight}=await library('roadlights/mast.ts')
const {roadSwitch}=await library('roadlights/switch.ts')
const {zincFinish}=await library('roadlights/zincFinish.ts')
const {roadDefinition}=await library('../port/roadStock.ts')
const {siteNoise}=await library('../port/weathering.ts')
const {layers,metresPerTile,slopeRange}=await library('../light/substance.ts')
const {recipes}=await library('../light/recipes.ts')
const {readStock,finishStock,portResidue}=await library('../port/stockShader.ts')
assert(finishStock.includes(zincFinish))
const {headFinish}=await library('roadlights/headFinish.ts')
assert(zincFinish.includes(headFinish))
const {headReturn}=await library('roadlights/headReturn.ts')
assert(headFinish.includes(headReturn))
import {stripTypeScriptTypes} from 'node:module'
const {lanePools}=await library('roadlights/spill.ts')
const {Kindling,EMBER,placeEmbers,candelaOf}=await library('../light/embers.ts')

const {Vector3}=await import('../../../apps/web/node_modules/@babylonjs/core/Maths/math.vector.js')
const script=readFileSync(new URL('urban/illuminance.ts',root),'utf8')
const source=stripTypeScriptTypes(script.slice(script.indexOf('export function sources')).replaceAll('export ',''))
const pipe={lamps:new Set(),haze:{local:new Set(),active:true,pools:true}}
const fall=x=>x*x/12742000
const {appendSignLights}=await library('companies/spectrum.ts')
const {sources,streetLighting}=Function('appendSignLights','Vector3','Kindling','EMBER','placeEmbers','candelaOf','pipelineOf','lanePools','fall',source+';return {sources,streetLighting}')(appendSignLights,Vector3,Kindling,EMBER,placeEmbers,candelaOf,()=>pipe,lanePools,fall)

const {light,lampsGLSL}=await library('../light/lamps.ts')
const previousLamp="\nuniform vec4 lampFrom[8],lampTo[8];\nuniform vec3 lampColor[8];\nuniform float lamps;\nvec3 lampsAt(vec3 P,vec3 N,vec3 V,vec3 body,vec3 f0,float rough,bool leaf){\n  vec3 sum=vec3(0.);\n  float nv=clamp(dot(N,V),.02,1.),a=rough*rough;\n  vec3 R=reflect(-V,N);\n  for(int i=0;i<8;i++){\n    if(float(i)>=lamps)break;\n    vec3 A=lampFrom[i].xyz-P,D=lampTo[i].xyz-lampFrom[i].xyz;\n    bool hood=lampTo[i].w<0.;\n    float reach=lampFrom[i].w,radius=abs(lampTo[i].w),l2=max(1e-6,dot(D,D));\n    // Diffuse light comes mostly from the nearest part of the source.\n    float t=clamp(-dot(A,D)/l2,0.,1.);\n    vec3 L=A+D*t;\n    float d=length(L);\n    if(d>reach)continue;\n    L/=max(d,1e-4);\n    float window=1.-pow(d/reach,4.);window*=window;\n    // Seen from close by, a long source fills more of the sky than a point.\n    float fall=window/(d*d+radius*radius+.5*d*sqrt(l2));\n    float facing=dot(N,L);\n    float nl=clamp((facing+min(.4,radius/max(d,radius)))/(1.+min(.4,radius/max(d,radius))),0.,1.);\n    vec3 light=lampColor[i]*fall;\n    if(hood)light*=smoothstep(.12,.56,L.y);\n    sum+=light*body*.3183*(nl+(leaf?.3*max(0.,-facing):0.));\n    // The highlight comes from the part nearest to the mirrored ray.\n    float rd=dot(R,D),k=clamp((dot(R,A)*rd-dot(A,D))/max(1e-6,l2-rd*rd),0.,1.);\n    vec3 S=A+D*k,off=dot(S,R)*R-S;\n    S+=off*clamp(radius/max(length(off),1e-4),0.,1.);\n    float sd=max(length(S),1e-3);S/=sd;\n    if(hood)light*=smoothstep(.12,.56,S.y);\n    vec3 H=normalize(S+V);\n    float nh=max(0.,dot(N,H)),vh=clamp(dot(V,H),0.,1.),sl=max(0.,dot(N,S));\n    float wide=clamp(a+radius/(2.*sd),0.,1.),a2=max(1e-5,a*a),spread=a/max(a,wide);\n    float dd=nh*nh*(a2-1.)+1.;\n    float lobe=a2/(3.14159*dd*dd)*spread*.5/max(1e-4,sl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(sl*sl*(1.-a2)+a2));\n    // The leaves of a spray point every way, so they glitter and never flash.\n    sum+=(leaf?.08:1.)*light*sl*min(lobe,40.)*(f0+(1.-f0)*pow(1.-vh,5.));\n  }\n  return sum;\n}\n"
const previousHead="\n#if defined(CITY_COVER) && !defined(MOTOR_TRACTION) && !defined(CITY_SHAPES)\nif(fitted.x>215.54&&fitted.x<227.46&&fitted.y> -124.&&fitted.y< -100.){\n  float head=floor(fitted.x+.5);\n  float belt=floor((head-216.)*.25);\n  float role=head-216.-4.*belt;\n  float alongBeam=112.+fitted.y;\n  float transverse=(fitted.x-head)*3.125;\n  bool snowHead=belt==1.,rustHead=belt==2.;\n  float gainHere=max(1.,citySun.w);\n  if(role==3.&&stock==70){\n    // A diffuser over a wide bank of recessed cells. Keep the stamped\n    // ribs and the existing seal. The silver cup behind each window\n    // lights its centre more strongly than its iris, even at road scale.\n    // The wide-angle cut-off is strongest towards the horizon.\n    float cosine=clamp(abs(dot(N,viewDirectionW)),0.,1.);\n    float radiance=.768;\n    if(pixel<.218){\n      float tier=floor(.5-alongBeam/3.);\n      vec2 face=.5+.5*vec2(transverse,alongBeam+3.*tier);\n      vec2 cells=rustHead?vec2(4.,1.):snowHead?vec2(2.,2.):vec2(3.,2.);\n      vec2 pCell=abs(fract(face*cells)-.5);\n      float slotEdge=max(pCell.x,pCell.y);\n      float pupil=1.-smoothstep(.093,.553,length(pCell*vec2(.894,1.072)));\n      float caustic=1.-smoothstep(.018,.083,abs(slotEdge-.325));\n      float margin=1.-smoothstep(.403,.512,slotEdge);\n      float windowEdge=1.-smoothstep(.37,.531,max(abs(face.x-.5),abs(face.y-.5)));\n      float imageLight=.056+(.391+.553*pupil+.232*caustic)*margin*windowEdge;\n      // Transition to a single resolved outer edge when the cell boundary\n      // or the thin fresnel ribs cease to span a pixel. The mean stays lit.\n      float outer=.814*(.286+.714*windowEdge);\n      radiance=mix(mix(imageLight,outer,smoothstep(.039,.133,pixel)),radiance,\n                   smoothstep(.087,.218,pixel));\n    }\n    float throwGain=.578+.53*smoothstep(.048,.686,cosine);\n    // The stock reading already carries the 4.1 optics multiplier.\n    glow*=(.244*throwGain/gainHere)*radiance;\n  }else if(role<3.&&pixel<.174&&citySun.y<-.01745241){\n    // Only the certain-on side of the roadway switch. Once the lamps\n    // cut out, there must be no stored glint or false standby light.\n    float cover=(1.-smoothstep(-.113,-.01745241,citySun.y))*\n                (1.-smoothstep(.067,.174,pixel));\n    float zHead=abs(alongBeam);\n    float station=zHead<4.3075?2.48:zHead<8.061?6.135:9.987;\n    float reach=abs(zHead-station);\n    float poolHere=1./(1.+reach*reach*.831);\n    // The glazed skirt illuminates the neighbouring rolled bead. The\n    // beam and gearbox above it see primarily the long, diffuse return\n    // of the lit lanes, with a cooler glint off the open side of a fold.\n    float lensDeck=lumenP.y>12.?16.371:6.702;\n    float rim=role==2.?1.-smoothstep(.046,.331,abs(lumenP.y-lensDeck)):0.;\n    float under=max(0.,-n.y);\n    float inside=role==1.?.694:role==2.?.81:1.;\n    float edgeNear=1.-smoothstep(.008,.066,pixel);\n    float bead=smoothstep(.786,1.,abs(transverse))*edgeNear;\n    float zinc=stock==65||stock==66?1.:stock==74?.104:.506;\n    float millScale=.851+.287*skin.height;\n    float clean=1.-smoothstep(.275,.974,rough);\n    float cut=clamp(ao*(.744+.244*clean+.266*bead)*millScale,0.,1.);\n    float facingView=clamp(dot(N,viewDirectionW),0.,1.);\n    float incidence=1.-facingView;\n    float edgeF=incidence*incidence;\n    edgeF*=edgeF;\n    float horizon=2.*N.y*facingView-viewDirectionW.y;\n    float broad=.105+.232*rough;\n    float glint=1.-smoothstep(.019,broad,abs(horizon+.491+.059*(millScale-.96)));\n    float sheen=1.-smoothstep(.027,broad,abs(horizon-.107));\n    float lowSide=1.-smoothstep(-.487,.19,horizon);\n    float plate=(.49+.51*poolHere)*inside;\n    float scatter=(.013+.042*under+.039*rim)*plate*millScale;\n    float brushed=zinc*(.326+.591*clean+.315*bead);\n    float glancing=(.026*glint+.008*lowSide+.078*rim)*plate;\n    float nightEdge=(.003+.024*sheen)*(.54+.74*bead+.465*edgeF);\n    vec3 topTone=vec3(.526,.714,1.);\n    vec3 laneTone=snowHead?vec3(1.,.767,.502):rustHead?vec3(1.,.704,.459):vec3(.739,.943,1.);\n    vec3 tint=mix(vec3(.044),albedo,metal);\n    vec3 specular=mix(tint,vec3(.696),edgeF)*brushed*cut;\n    vec3 direct=laneTone*scatter*albedo*(1.-.64*metal)*ao;\n    vec3 reflected=(laneTone*glancing+topTone*nightEdge)*specular;\n    glow+=(direct+reflected)*(cover/gainHere);\n  }\n}\n#endif\n"
const original=finishStock.replace(headReturn,previousHead)
assert.notEqual(original,finishStock)
const reg=(theme,under,lod,vertices,normal,color,panel,indices,fittings,on)=>{
  const key='Expressway street lantern '+(under?'underpass':'span')+'/'+lod
  const buffers={position:vertices,normal,color,portFace:panel}
  const mesh={name:'Urban • '+key,getVerticesData:k=>buffers[k],getIndices:()=>indices}
  const raw=sources(mesh,fittings)
  const eye={x:-7,y:16,z:1.81}
  const bank=lanePools(),q={from:new Vector3(),to:new Vector3(),radius:0,reach:0,color:[0,0,0]}
  bank.survey(raw,raw.length/EMBER,eye)
  assert.equal(bank.light([q],[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],0,-.54,true),1)
  const rows={}
  const effect={setFloat(k,v){rows[k]=v;return this},
    setFloatArray4(k,v){rows[k]=Array.from(v.slice(0,4));return this},
    setFloatArray3(k,v){rows[k]=Array.from(v.slice(0,3));return this}}
  light(effect,[q],eye)
  assert(rows.lampFrom[3]<0,theme+' unregistered gap')
  rows.lamps=on?1:0
  return rows
}
const {response}=await library('../light/glsl.ts')
const text=path=>readFileSync(new URL(path,root),'utf8')
const dust=Array.from(text('port/finish.ts').matchAll(/updateFloat4\('portDust',([^)]*)\)/g),m=>m[1].split(',').map(Number))
assert.equal(dust.length,3)
const climate={ice:dust[0],badlands:dust[1],alpine:dust[2]}

const section=(s,first,last)=>{
  const a=s.indexOf(first),b=s.indexOf(last,a+first.length)
  assert(a>=0&&b>a,'shader section '+first+' -> '+last)
  return s.slice(a,b)
}
const port=text('light/port.ts')
assert(port.includes('finishStock +'))
const skin=section(port,'float lumenHash(',String.fromCharCode(96))
const lexer=s=>s.replace(/\$\{L\.(\w+)\}/g,(_,q)=>String(layers[q]))
const start=lexer(section(port,'albedo*=mix(vec3(1.),skin.tint,finishMix);','${kind === \'metal\' ? finishStock'))
const end=section(port,'bump+=finishMix*skin.bump','${kind === \'metal\' ? `if(deiced)')
const substance=section(text('light/substance.ts'),'precision highp float;',String.fromCharCode(96))
  .replace('varying vec2 vUV;','in vec2 vUV;')
const bases={0:recipes.concrete,4:recipes.asphalt},size=+(process.env.TILE??512)
assert([256,512,1024].includes(size))
const list=v=>v.map(x=>x.toFixed(3)).join(',')

// Local origin on the post seat. Viewpoint, vertical FOV and focal
// heights from yokeViews and mastFocus. Keep the lenses well inside
// the image at driver height and also measure the near-cutoff returns.
const close=[
  [[-5.87,15.2,12.92],[0,17.31,9.594],.612,'fork',[-.715,.351,.567]],
  [[-7.39,16.11,2.369],[0,17.544,0],.519,'hub',[-.615,.741,-.46]],
  [[1.467,13.356,11.378],[.1,16.524,9.783],.721,'face',[.686,.315,.591]],
]
const wide=[[-33.24,1.48,6.18],[0,8.12,.5],.709,'road',[.611,.624,.537]]
const low=[[-18.64,1.48,6.18],[0,4.783,1.322],.78,'low',[-.681,.722,-.336]]
const material=`#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform vec4 portDust;
uniform vec3 eye,sun;
uniform vec4 citySun;
uniform vec2 meter;
uniform sampler2DArray grainMap,finishMap;
uniform int masked;
in vec3 lumenP,lumenN,paint;
in vec4 installed;
vec4 fitted;
in vec2 chart;
out vec4 pixel;
#define PORT_FACE
#define DIFFUSE
#define CITY_COVER
${response}
#ifdef WITH_ZINC
${lampsGLSL}
#else
${previousLamp}
#endif
const float tileMetres[8]=float[8](${list(metresPerTile)});
const float slopeRange[8]=float[8](${list(slopeRange)});
struct Skin{vec3 tint;float height;vec3 bump;float rough;float metal;};
vec4 legendFor(vec2 a,vec2 b,bool c){return vec4(.09,.12,.115,1.);}
${siteNoise}
${skin}
${roadDefinition}
void main(){
  vec2 vDiffuseUV=chart;
  fitted=installed;
  bool slot=fitted.x>215.54&&fitted.x<227.46&&fitted.y> -124.&&fitted.y< -100.;
  // The guide mark on a stock face is untouched in both cases.
  vec3 n=normalize(lumenN),siteP=lumenP+vec3(198.37,0.,337.11),siteN=n;
  vec3 viewDirectionW=normalize(eye-lumenP),N=n;
  if(dot(N,viewDirectionW)<0.)N=-N;
  vec3 dpx=dFdx(lumenP),dpy=dFdy(lumenP);
  vec2 duv=dFdx(vDiffuseUV),duw=dFdy(vDiffuseUV);
  float stockRough=-1.,rough=.6,metal=0.,scale=1.,ao=1.,worn=0.,finishMix=1.,kindOut=1.;
  bool deiced=fitted.x<-.5;
  int layer=${layers.enamel};
  vec3 albedo=pow(max(vec3(0.),paint),vec3(2.2)),glow=vec3(0.),bump=vec3(0.);
  ${readStock}
  { finishMix=.32; }
  if(kindOut<1.5) {
    Skin skin=cityRoadSkin(layer,lumenP,n,dpx,dpy,scale);
    ${start}
    #ifdef WITH_ZINC
    ${finishStock}
    #else
    ${original}
    #endif
    ${end}
    float heated=deiced?1.:0.;
    { ${portResidue} }
  }
  bool bad=any(isnan(albedo))||any(isnan(bump))||any(isinf(albedo))||any(isinf(bump))||
    !(rough>=0.&&rough<=1.01&&metal>=-.01&&metal<=1.1&&ao>0.)||any(lessThan(albedo,vec3(-.0001)));
  // In a neutral identity instance, tangent coverage and gloss spread
  // use the renderer's actual first derivatives. Leave the sky unoccluded
  // to expose small lips and pockets to a difference in incidence.
  vec3 view=normalize(eye-lumenP);
  vec3 r1=cross(dpy,n),r2=cross(n,dpx);
  float det=dot(dpx,r1);
  vec3 grad=(r1*dot(bump,dpx)+r2*dot(bump,dpy))/(abs(det)<1e-12?1e-12:det);
  grad*=min(1.,1.2/max(1e-5,length(grad)));
  N=normalize(N+grad);
  vec3 nx=dFdx(N),ny=dFdy(N);
  float spread=min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  rough=sqrt(sqrt(clamp(pow(rough,4.)+(kindOut<1.5?spread:0.),0.,1.)));
  vec3 L=normalize(sun),H=normalize(view+L);
  float nl=max(dot(N,L),0.),nv=max(.004,dot(N,view)),nh=max(.0,dot(N,H)),vh=max(.0,dot(view,H));
  float a2=clamp(pow(rough,4.)+.007,.009,1.);
  float k=nh*nh*(a2-1.)+1.;
  float D=a2/(3.141593*k*k);
  float V=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  vec3 f0=mix(vec3(.041),albedo,metal);
  vec3 F=mix(f0,vec3(1.),pow(1.-clamp(vh,0.,1.),5.));
  vec3 lobe=nl*((vec3(1.)-F)*(1.-metal)*albedo*.31831+F*V*D);
  vec3 R=reflect(-view,N);
  float sky=smoothstep(-.092-.48*rough,.053+.54*rough,R.y);
  vec3 env=mix(vec3(.079,.082,.075),vec3(.522,.605,.688),sky);
  vec3 fresnel=mix(f0,max(vec3(1.-rough),f0),pow(1.-clamp(nv,0.,1.),5.));
  vec3 base=albedo*(1.-.86*metal)*(.356+.202*N.y);
  // Compare against the same quarter sky and ambient field on the
  // inspected bracket. The measured scene gain and screen position
  // drive the actual film response from light/glsl.
  vec3 shaded=((base+fresnel*env*(.967-.293*rough))*meter.y
    +lobe*vec3(2.63,2.47,2.21)*(citySun.y>0.?1.:0.))*ao+glow*citySun.w;
  vec3 local=lampsAt(lumenP,N,view,albedo*(1.-metal),f0,rough,false);
  shaded+=local*mix(1.,ao,.5);
  vec2 corner=gl_FragCoord.xy/vec2(1360.,765.)-.5;
  vec3 light=shaded*meter.x*(1.-.34*dot(corner,corner));
  light*=1.+.4*exp(-luminance(light)*24.);
  vec3 shown=pack(toneCurve(light));
  bad=bad||any(isnan(shown))||any(isinf(shown))||any(isnan(glow))||any(isinf(glow));
  bool pivot=abs(lumenP.z)<1.477;
  float bottom=lumenP.y>11.?16.279:6.61;
  bool upright=lumenP.y<bottom&&abs(lumenP.z)<.49;
  pixel=vec4(shown,bad?0.:slot?(stock==70?1.:stock==71?.875:pivot?.8125:.75):upright?.625:.5);
}`
const vertex=`#version 300 es
precision highp float;
layout(location=0)in vec3 aPos;
layout(location=1)in vec3 aNormal;
layout(location=2)in vec3 aColor;
layout(location=3)in vec4 aFit;
layout(location=4)in vec2 aUV;
uniform vec3 eye,aim;
uniform vec2 lens;
out vec3 lumenP,lumenN,paint;
out vec4 installed;
out vec2 chart;
void main(){
 vec3 f=normalize(aim-eye), r=normalize(cross(vec3(0.,1.,0.),f)), up=cross(f,r), delta=aPos-eye;
 lumenP=aPos;lumenN=aNormal;paint=aColor;installed=aFit;chart=aUV;
 float d=dot(f,delta);
 gl_Position=vec4(-dot(r,delta)*lens.x,dot(up,delta)*lens.y,d*1.001-.12,d);
}`
function mesh(theme,phase,under=false,lod=2){
 const on=phase==='night'||phase==='dawn'
 const h=phase==='night'?-.63:phase==='dawn'||phase==='dusk'?-.009:.721
 const gain=phase==='day'?1:phase==='night'?Math.pow(24,.6):3.13
 const ambient=phase==='day'?1:phase==='night'?.0066:.044
 const stem= [[-4.66,14.28,1.367],[0,15.967,0],.738,'stem',[-.615,.741,-.46]]
 const collar=[[-4.61,4.85,1.366],[0,6.34,0],.682,'collar',[-.615,.741,-.46]]
 const tests=under?[collar,low]:lod===0?[stem]:phase==='day'?[close[1]]:lod===1?[stem]:[close[1],stem,wide]
 const w=new Works()
 spanLight(w,theme,lod,under)
 const stream=prepareWorks(w,false,true)
 let next
 do{next=stream.next()}while(!next.done)
 const {data:{position:p,normal:n,indices:ix,color:t,uv},panel:s}=next.value
 // Use the real switch to build the daytime and normal operating buffers.
 const state=roadSwitch()
 let face,dispose
 state.install({key:'Expressway street lantern '+(under?'underpass':'span')+'/'+lod,mesh:{
   getVerticesData:k=>k==='normal'?n:s,
   setVerticesData:(k,f)=>{face=f},updateVerticesData:(k,f)=>{face=f},
   onDisposeObservable:{addOnce:f=>dispose=f}
 }})
 if(phase==='dawn')state.update(-.29)
 state.update(h)
 assert(face&&face.length===s.length)
 assert.equal(face.filter((v,j)=>j%4===2&&v===70).length,on?24:0)
 dispose()
 const map=new Int32Array(p.length/3).fill(-1)
 const packed=[],faces=[]
 for(let j=0;j<ix.length;j+=3){
    const tri=[ix[j],ix[j+1],ix[j+2]]
    if(tri.every(i=>p[3*i+1]<(under?5:12)))continue
    for(const i of tri){
      if(map[i]<0){
        map[i]=packed.length/15
        packed.push(p[i*3],p[i*3+1],p[i*3+2],n[i*3],n[i*3+1],n[i*3+2],t[i*4],t[i*4+1],t[i*4+2],
          face[i*4],face[i*4+1],face[i*4+2],face[i*4+3],uv[i*2],uv[i*2+1])
      }
      faces.push(map[i])
    }
 }
 const settings=reg(theme,under,lod,p,n,t,s,ix,next.value.lamps,on)
 return {settings,mesh:Buffer.from(Float32Array.from(packed).buffer).toString('base64'),
   idx:Buffer.from(Uint32Array.from(faces).buffer).toString('base64'),on,views:tests,phase,h,gain,ambient,lod}
}
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']})
const proof=[],flags=[]
try{
const page=await browser.newPage()
for(const theme of themes){
 const drawings=['day','night'].map(q=>mesh(theme,q))
 drawings.push(mesh(theme,'night',true),mesh(theme,'night',false,1),mesh(theme,'night',false,0))
 const result=await page.evaluate(({theme,drawings,vertex,material,dust,substance,bases,size,slopeRange,plates,previousLamp,lampsGLSL})=>{
    const el=document.createElement('canvas')
    const w=1360,h=765
    el.width=w;el.height=h
    const gl=el.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false})
    if(!gl)throw Error('No WebGL2')
    gl.disable(gl.DITHER)
      const shader=(a,b)=>{
        const p=gl.createProgram()
        for(const [type,text] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){
          const s=gl.createShader(type)
          gl.shaderSource(s,text);gl.compileShader(s)
          if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){
            const log=gl.getShaderInfoLog(s),line=+(log.match(/0:(\d+):/)?.[1]??1)
            throw Error(log+'\n'+text.split('\n').map((v,i)=>(i+1)+' '+v).slice(Math.max(0,line-10),line+10).join('\n'))
          }
          gl.attachShader(p,s)
        }
        gl.linkProgram(p)
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p))
        return p
      }
      const loc=(p,k)=>gl.getUniformLocation(p,k)
      const scalar=(p,k,v)=>gl.uniform1f(loc(p,k),v)
      const number=(p,k,v)=>gl.uniform1i(loc(p,k),v)
      const gen=shader('#version 300 es\nout vec2 vUV;void main(){vUV=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(vUV*2.-1.,0.,1.);}',
        '#version 300 es\n'+substance)
      gl.useProgram(gen)
      const maps=[0,1].map(i=>{
        gl.activeTexture(gl.TEXTURE0+i)
        const t=gl.createTexture()
        gl.bindTexture(gl.TEXTURE_2D_ARRAY,t)
        gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1+Math.log2(size),gl.RGBA8,size,size,8)
        gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
        return t
      })
      const fbo=gl.createFramebuffer()
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,size,size)
      scalar(gen,'size',size)
      for(const i of [0,1,2,4,5]){
        const recipe=bases[i],array=(key,n)=>recipe?.[key]?.flat()??new Array(n).fill(0)
        scalar(gen,'range',slopeRange[i])
        for(const key of ['gain','skew','slope','hue','gloss'])
          gl.uniform1fv(loc(gen,key+'[0]'),array(key,9))
        gl.uniform3fv(loc(gen,'ramp[0]'),array('ramp',36))
        gl.uniform3fv(loc(gen,'rough'),array('rough',3))
        gl.uniform3fv(loc(gen,'axis'),array('axis',3))
        scalar(gen,'follow',recipe?.follow??0)
        scalar(gen,'seed',100+i*977)
        scalar(gen,'layer',i)
        maps.forEach((t,k)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+k,t,0,i))
        gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('tile target')
        gl.drawArrays(gl.TRIANGLES,0,3)
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      maps.forEach((t,k)=>{gl.activeTexture(gl.TEXTURE0+k);gl.bindTexture(gl.TEXTURE_2D_ARRAY,t);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)})
 const decode=src=>Uint8Array.from(atob(src),v=>v.charCodeAt(0))
 const previous=shader(vertex,material)
 const current=shader(vertex,material.replace('#version 300 es','#version 300 es\n#define WITH_ZINC'))
 // Exact full-resolution direct-light comparisons on the deck and
 // on two elevated test planes in the working zone. Every positive
 // reach must behave like the unmodified production function.
 const strip=drawings.find(row=>row.phase==='night'&&row.lod===2).settings
 const vs='#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(v*2.-1.,0.,1.);}'
 const fs=lib=>'#version 300 es\nprecision highp float;precision highp int;uniform float y;out vec4 pixel;'+lib+
    'void main(){vec2 xz=vec2(gl_FragCoord.xy/vec2(256.,128.)-.5)*vec2(24.,26.);'+
    'vec3 p=vec3(xz.x,y,xz.y),n=normalize(vec3(-.19,.94,.43)),v=normalize(vec3(-3.81,1.72,2.49));'+
    'vec3 direct=lampsAt(p,n,v,vec3(.327,.221,.086),vec3(.082,.077,.059),.227,false);'+
    'pixel=vec4(direct/(vec3(1.)+direct),1.);}'
 const a0=shader(vs,fs(previousLamp)),a1=shader(vs,fs(lampsGLSL))
 gl.viewport(0,0,256,128)
 function sample(p,y,split,down=true){
   gl.useProgram(p)
   scalar(p,'lamps',1);scalar(p,'y',y)
   const f=strip.lampFrom.slice(),q=strip.lampTo.slice()
   f[3]=Math.abs(f[3])*(split?-1:1)
   q[3]=Math.abs(q[3])*(down?-1:1)
   gl.uniform4fv(loc(p,'lampFrom[0]'),f)
   gl.uniform4fv(loc(p,'lampTo[0]'),q)
   gl.uniform3fv(loc(p,'lampColor[0]'),strip.lampColor)
   gl.drawArrays(gl.TRIANGLES,0,3)
   const pixels=new Uint8Array(256*128*4)
   gl.readPixels(0,0,256,128,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   if(gl.getError()!==gl.NO_ERROR||!pixels.some(x=>x>0&&x<255))throw Error('failed control plane')
   return pixels
 }
 let controls=0,changed=0
 const level=strip.lampFrom[1]
 for(const [y,flag,down] of [[0,true,true],[1.54,true,true],[level-4.95,true,true],
   [level-3.14,false,false],[level-.62,false,true],[level-.67,true,true]]){
   const prev=sample(a0,y,false,down),next=sample(a1,y,flag,down)
   const interior=flag&&y>level-4.9
   for(let i=0;i<prev.length;i+=4){
     const differ=prev[i]!==next[i]||prev[i+1]!==next[i+1]||prev[i+2]!==next[i+2]
     if(differ&&!interior)throw Error('control plane changed '+[y,flag,down,i])
     if(differ)changed++
     if(!interior)controls++
   }
 }
 if(changed<520)throw Error('split probe insensitive '+changed)
 gl.viewport(0,0,w,h)
 const photos=[],tests=[]
 gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS)
 gl.viewport(0,0,w,h);gl.clearColor(.021,.029,.031,.5)
 for(const drawing of drawings){
   const a=gl.createBuffer(),b=gl.createBuffer()
   gl.bindBuffer(gl.ARRAY_BUFFER,a)
   gl.bufferData(gl.ARRAY_BUFFER,decode(drawing.mesh),gl.STATIC_DRAW)
   const index=decode(drawing.idx)
   gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)
   ;[3,3,3,4,2].forEach((size,i)=>{
     gl.enableVertexAttribArray(i)
     gl.vertexAttribPointer(i,size,gl.FLOAT,false,60,[0,12,24,36,52][i])
   })
   for(const [view,[eye,target,fov,key,sun]] of drawing.views.entries()){
    for(const exposure of drawing.phase==='night'?[1.18,2.9]:[1.12]){
      function draw(p,mask){
        gl.useProgram(p);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
        number(p,'grainMap',0);number(p,'finishMap',1);number(p,'masked',mask)
        const rows=drawing.settings
        scalar(p,'lamps',rows.lamps)
        const geo=rows.lampFrom.slice()
        if(p===previous||mask===1)geo[3]=Math.abs(geo[3])
        gl.uniform4fv(loc(p,'lampFrom[0]'),geo)
        gl.uniform4fv(loc(p,'lampTo[0]'),rows.lampTo)
        gl.uniform3fv(loc(p,'lampColor[0]'),rows.lampColor)
        gl.uniform4f(loc(p,'citySun'),0,drawing.h,0,drawing.gain)
        gl.uniform2f(loc(p,'meter'),exposure,drawing.ambient)
        gl.uniform4fv(loc(p,'portDust'),dust);gl.uniform3fv(loc(p,'sun'),sun)
        gl.uniform3fv(loc(p,'eye'),eye);gl.uniform3fv(loc(p,'aim'),target)
        gl.uniform2f(loc(p,'lens'),h/w/Math.tan(.5*fov),1/Math.tan(.5*fov))
        gl.drawElements(gl.TRIANGLES,index.length/4,gl.UNSIGNED_INT,0)
        const pixels=new Uint8Array(w*h*4)
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
        const err=gl.getError()
        if(err)throw Error('readback '+err)
        return pixels
      }
      const old=draw(previous,0),applied=draw(current,0)
      // Same register as the affected light, with ordinary (positive)
      // reach. Upper metal may change, but every post pixel should
      // match exactly when it is lit by an unmarked strip.
      const control=draw(current,1)
      const {on,phase,lod}=drawing
      const name=['saddleGlare',theme,key,phase,lod,exposure].join('-')
      let bad=0,escaped=0,plate=0,steel=0,changed=0,lo=0,hi=0
      let oldHot=0,newHot=0,oldBeam=0,newBeam=0,peak=0,top=0,beam=0,shade=0,leaks=0,lift=0,blocked=0,oldShade=0
      let photo,ctx,img
      if(plates&&exposure===2.9&&(key==='hub'||key==='stem'||key==='collar')&&lod===2){
        photo=document.createElement('canvas');photo.width=w*2;photo.height=h
        ctx=photo.getContext('2d');img=ctx.createImageData(w*2,h)
      }
      for(let j=0;j<w*h;j++){
        const k=j*4,a=applied[k+3]
        if(!a||a!==old[k+3])bad++
        const prev=old[k+1],now=applied[k+1],delta=now-prev
        const drift=Math.max(Math.abs(old[k]-applied[k]),Math.abs(delta),Math.abs(old[k+2]-applied[k+2]))
        if(!on&&drift>0)leaks++
        if(a===159){
           beam++
           oldBeam+=prev;newBeam+=now
           if(prev>=219)oldHot++
           if(now>=219)newHot++
           if(prev>now+3)changed++
           if(now>prev+1)escaped++
           if(control[k]!==old[k]||control[k+1]!==old[k+1]||control[k+2]!==old[k+2])escaped++
           peak=Math.max(peak,now)
        }else if(a===207){
           steel++
           if(now>prev+3)lift++
           if(prev>now+2)blocked++
           if(prev<12)oldShade++
           if(now<12)shade++
           lo+=prev;hi+=now
           top=Math.max(top,delta)
        }else if(a>=221){
           plate++
           if(drift>0)escaped++
        }
        if(img){
          const write=4*((h-1-Math.floor(j/w))*2*w+j%w)
          for(let c=0;c<3;c++){
            img.data[write+c]=old[k+c]
            img.data[write+w*4+c]=applied[k+c]
          }
          img.data[write+3]=img.data[write+w*4+3]=255
        }
      }
      const avg=(n,d)=>+(n/Math.max(1,d)).toFixed(3)
      tests.push({name,phase,lod,key,exposure,on,bad,escaped,plate,steel,changed,oldHot,newHot,leaks,peak,beam,
        beamFrom:avg(oldBeam,beam),beamTo:avg(newBeam,beam),blocked,shade,oldShade,lift,
        from:avg(lo,steel),to:avg(hi,steel),top})
      if(img){
        ctx.putImageData(img,0,0)
        photos.push([name,photo.toDataURL('image/jpeg',.966).split(',')[1]])
      }
    }
   }
   gl.deleteBuffer(a);gl.deleteBuffer(b)
 }
 return {photos,tests,controls,changed}
 },{drawings,theme,vertex,material,dust:climate[theme],substance,bases,size,slopeRange,plates:process.env.PLATES==='1',previousLamp,lampsGLSL})
 console.log(theme,'exact controls',result.controls,'centre pixels corrected',result.changed)
 for(const [name,img] of result.photos)writeFileSync(name+'.jpg',Buffer.from(img,'base64'))
 for(const test of result.tests){
   const t=test,errors=[]
   const insist=(condition,why)=>{if(!condition)errors.push(why)}
   insist(!t.bad&&!t.escaped&&!t.leaks,'bad value, daylight, unrelated light or lens changed')
   if(t.phase==='night'){
     if(t.key==='hub'||t.key==='stem'||t.key==='collar'){
       insist(t.beam>200,'missed post')
       insist(t.changed>t.beam*.022&&t.beamTo<t.beamFrom-2,'retained white stripe')
       if(t.oldHot>200)insist(t.newHot<t.oldHot*.72,'retained clipping at the throat')
       if(t.lod){
         insist(t.steel>1200&&t.lift>t.steel*.17&&t.to>t.from+1.96,'missing shoulder relief')
         insist(t.top<155&&t.to<t.from+45,'excessive shoulder relief')
       }
     }
   }
   console.log(JSON.stringify({...t,errors}))
   proof.push(t)
   if(errors.length)flags.push([t.name,errors])
 }
}
}finally{await browser.close()}
writeFileSync('saddleGlare.json',JSON.stringify({proof,flags},null,2))
console.log('metered views',proof.length,'failures',flags.length,flags)
if(flags.length)process.exitCode=1
