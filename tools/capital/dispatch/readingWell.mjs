// GPU integration check of the filtering used on ordinary port glazing.
// The before control is frozen, the active source always comes from the app.
import {library} from '../terrace/load.mjs'
import {bench,save} from './chromeShelf.mjs'
import assert from 'node:assert/strict'
const {glassGLSL,roomLight}=await library('../light/rooms.ts')
const {interiorGLSL}=await library('glazing/interior.ts')
const before="\n#ifndef CITY_INTERIOR\n#define CITY_INTERIOR\n\n// Exact integral of a repeating strip through one pixel. The rescaled\n// period at a raking angle may be smaller than a pixel in one axis only.\nfloat baySpan(float x,float a,float b,float width){\n  float p=max(width,1e-5),len=max(b-a,0.);\n  // Reduce the coordinate first to keep narrow cuts precise on long walls.\n  vec2 edge=fract(x)+vec2(-.5*p,.5*p);\n  vec2 s=len*floor(edge)+clamp(fract(edge)-a,0.,len);\n  return clamp((s.y-s.x)/p,0.,1.);\n}\nfloat bayStrip(float x,float a,float b,float width){\n  float p=max(width,1e-5);\n  return clamp((min(x+.5*p,b)-max(x-.5*p,a))/p,0.,1.);\n}\n\n// Conserve a row's projected intensity without resolving individual\n// rooms. A sheltered wing and a service floor can still have different\n// demand. Blend at the boundaries before either block goes subpixel.\nfloat bayCircuit(vec2 uv,vec2 px,vec2 style){\n  vec2 period=vec2(9.+7.*style.x,4.+5.*style.y);\n  vec2 q=uv/period+style*2.;\n  vec2 area=px/period;\n  float left=baySpan(q.x,.18,.72,area.x);\n  float upper=baySpan(q.y,.32,.71,area.y);\n  return 1.+.24*(left-.54)+.43*(upper-.39)+.41*(style.y-.5);\n}\n\n// First positive exit from the room. The two unused planes are behind\n// the ray. A parallel component has infinite travel, without a 0/0.\nvec3 bayExit(vec2 o,vec3 room,vec2 slope){\n  vec2 remain=mix(o,room.xy-o,step(vec2(0.),slope));\n  vec2 run=remain/max(abs(slope),vec2(1e-7));\n  float depth=min(room.z,min(run.x,run.y));\n  return vec3(clamp(o+slope*depth,vec2(0.),room.xy),depth);\n}\n\n// An overhead light, a shelving run and a work surface occupy independent\n// depths. The projecting shelf disappears behind the return at an oblique\n// angle. A foreshortened fixture contributes only the area it still covers.\nvec3 bayView(vec2 from,vec3 extent,vec3 inward,vec2 pixel,vec3 sky,vec3 source,vec3 key){\n  vec3 room=max(extent,vec3(.04));\n  vec2 o=clamp(from,vec2(.003),room.xy-.003);\n  vec2 px=max(pixel,vec2(.001));\n  float relative=max(px.x/room.x,px.y/room.y);\n  float flatness=smoothstep(.23,.71,relative);\n  vec2 slope=inward.xy/max(.025,inward.z);\n  // A low observer sees a larger fraction of lit ceilings. Preserve\n  // their projected area when the individual lights go subpixel. Side\n  // walls occlude part of the run before it can reach the rear wall.\n  // Integrating a block also integrates the random depth of its\n  // rooms. Taking the last room's dimensions would sparkle on a pan.\n  vec2 crossing=slope*mix(room.z/room.xy,vec2(1.05,1.78),flatness);\n  float returnWall=min(1.,abs(crossing.x));\n  float upper=clamp(1.08*crossing.y-.057,0.,1.)/(1.+.54*abs(crossing.x));\n  float lower=clamp(-crossing.y,0.,1.);\n  vec3 mean=sky*(.043+.014*lower)+source*(.265-.032*returnWall-.024*lower+.79*upper);\n  if(flatness>=1.)return mean;\n  vec3 q=bayExit(o,room,slope);\n  vec3 uvw=q/room;\n  vec2 edge=min(q.xy,room.xy-q.xy);\n  float panel=step(room.z-.001,q.z);\n  float horizontal=(1.-panel)*step(edge.y,edge.x);\n  float ceiling=horizontal*step(.5,uvw.y);\n  float floorHit=horizontal-ceiling;\n  float sideWall=1.-horizontal-panel;\n\n  // Rear wall, painted end and carpet have different reflectances.\n  // Contact darkening remains visible at the two rear vertical corners.\n  float along=mix(q.x,q.z,sideWall);\n  float wallWidth=mix(px.x,px.x/max(abs(slope.x),.09),sideWall);\n  float corner=min(mix(edge.x,room.z-q.z,sideWall),edge.y);\n  float joint=mix(.52,1.,smoothstep(0.,.53,corner));\n  float bay=mix(1.61,2.95,key.y);\n  float pool=baySpan(along/bay,.17,.84,(wallWidth+.51)/bay);\n  float head=room.y-q.y;\n  float wash=.126+(.26+.38*pool)/(1.+.98*head*head);\n  float light=mix(wash*joint,.16+.079*pool,floorHit);\n  light=mix(light,.219+.21*key.x,ceiling);\n  vec3 finish=mix(vec3(.95,.9,.82),vec3(.6,.81,.93),key.x);\n  finish*=1.-.42*sideWall;\n  float daylight=(.32+.68*panel+.36*floorHit)/(.78+.29*q.z*q.z);\n  vec3 result=finish*(sky*daylight*.39+source*light);\n\n  // A wall wash and the actual luminous strip, both integrated along\n  // the panel. The light on the ceiling is broken up by open service\n  // ducts where a full ceiling tile would otherwise appear.\n  float end=baySpan(along/bay,.16,.81,wallWidth/bay);\n  float rail=bayStrip(head,.208,.318,px.y)*end;\n  float strip=baySpan(q.z/1.86,.43,.554,px.y/max(.04,abs(slope.y))/1.86);\n  float ceilingRun=baySpan(q.x/bay,.147,.76,px.x/bay);\n  result+=source*(rail*(1.-horizontal)*1.46+ceiling*strip*ceilingRun*8.35);\n  result+=source*floorHit*.11*ceilingRun;\n\n  // Preserve the six uses of paneRoom. Their silhouettes and depths\n  // survive after the furniture's small parts fall below one pixel.\n  // Meeting tables, low seats and bare rooms do not inherit desk rows.\n  bool office=key.z<.46;\n  bool control=key.z>=.72&&key.z<.8;\n  bool store=key.z>=.8&&key.z<.88;\n  if(office||store){\n    float shelf=store?min(1.62,.48*room.z):max(.1,room.z-.51);\n    vec2 rear=o+shelf*slope;\n    float screen=baySpan(rear.x/bay,.09,.89,px.x/bay);\n    float height=store?min(2.53,room.y-.27):room.y*(.412+.252*key.y);\n    float shelfMask=bayStrip(rear.y,.04,height,px.y)*screen*step(shelf,q.z);\n    vec2 pitch=store?vec2(.62,.62):vec2(.278,.407);\n    float boxes=baySpan(rear.x/pitch.x,.09,.79,px.x/pitch.x)*baySpan(rear.y/pitch.y,.086,.87,px.y/pitch.y);\n    vec3 shelving=mix(vec3(.035,.041,.045),vec3(.186,.115,.083),boxes);\n    result=mix(result,(source+.12*sky)*shelving,shelfMask);\n  }\n  if(office||control){\n    // The screen and its base stand forward of the shelf. Look through\n    // the gap below the screen to see the return on either side.\n    float front=min(.48*room.z,1.25+.5*key.y);\n    vec2 bench=o+front*slope;\n    float y=min(room.y*.359,.735),pitch=1.5+.35*key.x;\n    float desk=baySpan(bench.x/pitch,.04,.931,px.x/pitch);\n    float top=desk*bayStrip(bench.y,y-.116,y,px.y);\n    float cabinet=baySpan(bench.x/pitch,.053,.325,px.x/pitch)*bayStrip(bench.y,.05,y-.1,px.y);\n    float display=baySpan(bench.x/pitch,.39,.762,px.x/pitch)*bayStrip(bench.y,y+.103,y+.497,px.y);\n    float show=step(front,q.z);\n    vec3 readout=mix(vec3(.036,.245,.315),vec3(.393,.139,.035),step(.72,key.x));\n    if(control){\n      float board=panel*bayStrip(q.x,.08*room.x,.92*room.x,px.x)*bayStrip(q.y,1.13,2.37,px.y);\n      float screen=baySpan(q.x/1.3,.027,.973,px.x/1.3)*baySpan((q.y-1.13)/.62,.049,.951,px.y/.62);\n      result=mix(result,(.025+1.9*screen*readout)*source,board);\n    }\n    result=mix(result,.038*source+.012*sky,show*max(max(cabinet,top),display));\n    result+=readout*source*display*show*step(.248,key.z);\n  }else if(key.z<.60){\n    // One suspended bar above a central table. Chairs are closer than\n    // the table and occlude its leading edge.\n    float z=.52*room.z,x=room.x*.5,w=min(room.x*.32,1.9);\n    vec2 table=o+z*slope;\n    float alongTable=bayStrip(table.x-x,-w,w,px.x)*step(z,q.z);\n    float lamp=alongTable*bayStrip(table.y,room.y-.95,room.y-.88,px.y);\n    float cap=alongTable*bayStrip(table.y,.7,.774,px.y);\n    result=mix(result,source*.096,cap)+source*lamp*8.4;\n    float front=max(.04,z-.86);\n    vec2 chair=o+front*slope;\n    float backs=bayStrip(chair.x-x,-w,w,px.x)*baySpan((chair.x-x)/.72,.16,.84,px.x/.72);\n    float seats=step(front,q.z)*backs*bayStrip(chair.y,.408,.936,px.y);\n    result=mix(result,source*vec3(.048,.039,.037),seats);\n  }else if(key.z<.72){\n    float z=.45*room.z,x=room.x*(.2+.25*key.x);\n    vec2 seat=o+z*slope;\n    float sofa=bayStrip(seat.x-x,-.17,2.07,px.x)*bayStrip(seat.y,.1,.84,px.y);\n    float lamp=bayStrip(seat.x-x,2.22,2.47,px.x)*bayStrip(seat.y,1.44,1.64,px.y);\n    result=mix(result,source*vec3(.112,.076,.054),sofa*step(z,q.z));\n    result+=source*vec3(3.,2.4,1.65)*lamp*step(z,q.z);\n  }\n  return mix(result,mean,flatness);\n}\n#endif\n"
const original=glassGLSL.replace(interiorGLSL,before+interiorGLSL.slice(interiorGLSL.indexOf('// A cable'),interiorGLSL.indexOf('// An overhead'))).replace('inside=baySuite(','inside=bayView(').replace('},key,plan);','},key);').replace(',key,plan);',',key);')
assert.notEqual(original,glassGLSL)
const make=shader=>`precision highp float;
precision highp int;
#define PORT_FACE
#define DIFFUSE
#define PANES
`+shader+`
uniform vec2 cellSize, footprint, incidence, centre;
uniform float radial, seed, day;
out vec4 colour;
in vec2 vUV;
void main(){
 vec2 wall=gl_FragCoord.xy*footprint+centre;
 vec2 id=floor(wall/cellSize);
 vec2 slope=incidence+radial*(vUV-.5);
 vec3 d=normalize(vec3(slope,1.));
 vec4 sun=vec4(.73,.44,-.523,day*1.6);
 vec4 fall=vec4(0.);
 Pane p=paneAt(wall-cellSize*id,cellSize,id,80.,seed,d,sun,vec3(.057,.071,.074),footprint,fall,day);
 colour=vec4(p.glow,p.kind);
}`
const report=await bench(async page=>page.evaluate(({controls})=>{
 const {program,draw,colour,pixels,picture,discard,gl}=globalThis.lab
 const shaders=controls.map(program)
 const frames=[],images={}
 const r=x=>Math.round(x*1e6)/1e6
 const value=(b,i)=>.213*b[i]+.715*b[i+1]+.072*b[i+2]
 function inspect(b,w,h){
    let peak=0,s=0,s2=0,burn=0,dark=0,edges=0,isolated=0,horizontal=0
    for(let i=0;i<b.length;i+=4){
      const v=value(b,i)
      if(!(v>=0&&v<50&&b[i+3]>=1&&b[i+3]<=2))throw Error('unbounded '+[v,i,b[i+3]])
      peak=Math.max(peak,v);s+=v;s2+=v*v;burn+=v>.21;dark+=v<.001
      if(i>=4*w&&i% (4*w)>0){
        edges+=Math.abs(v-value(b,i-4*w));horizontal+=Math.abs(v-value(b,i-4))
        if(v>.18&&value(b,i-4)<.031&&value(b,i-4*w)<.031&&value(b,i+4)<.031&&value(b,i+4*w)<.031)isolated++
      }
    }
    let n=w*h
    return [s/n,Math.sqrt(s2/n-s*s/n/n),peak,burn/n,dark/n,edges/n,horizontal/n,isolated].map(r)
 }
 const diff=(x,y)=>{
  let mean=0,peak=0,n=x.length*.25
  for(let i=0;i<x.length;i+=4){
   const v=Math.abs(value(x,i)-value(y,i))
   mean+=v;peak=Math.max(peak,v)
  }
  return [r(mean/n),r(peak)]
 }
 for(const [name,px,gaze,step,seed,day,radial,w=320,h=156] of [
  ['lobby',.032,[.102,.163],[2.4,3.6],22,0,.21],
  ['change',.083,[.062,.27],[2.4,3.6],22,0,.212],
  ['street',.126,[.18,.376],[2.4,3.6],23,0,.38,692,315],
  ['frost',.262,[.01,.20],[2.4,3.6],28,0,.29,458,238],
  ['cross',.185,[-.71,.48],[1.7,3.5],13,0,.21],
  ['skyline',.421,[-.07,.244],[1.35,3.3],9,0,.14],
  ['below',.168,[.1,-.16],[2.4,3.6],15,0,.18],
  ['office',.143,[.061,.09],[2.4,3.6],18,.44,.19],
  ['down',.13,[.04,.568],[1.6,2.6],23,0,.35],
  ['plane',.4,[.65,0],[1.7,3.5],44,0,.0],
  ['merged',2.91,[.03,.13],[1.7,3.5],22,0,.12]
 ]){
   const target=colour(w,h),pp=[px*Math.sqrt(1+gaze[0]*gaze[0]),px*Math.sqrt(1+gaze[1]*gaze[1])]
   const read=(which,origin=[.003,.012],incidence=gaze)=>pixels(draw(shaders[which],target,{},{
     cellSize:step,footprint:pp,centre:origin,incidence,seed,day,radial
   }))
   const a=read(0),b=read(1)
   const shift=[gaze[0]+.00145,gaze[1]+.00111]
   const k={name,px,old:inspect(a,w,h),now:inspect(b,w,h),change:diff(a,b),
     driftOld:diff(a,read(0,undefined,shift)),drift:diff(b,read(1,undefined,shift))}
   frames.push(k)
   if(['street','frost','down','cross','change'].includes(name)){
     const q=new Uint8Array(w*h*4*2)
     let j=0
     for(const c of [b,a])for(let i=0;i<c.length;i+=4){
       for(let d=0;d<3;d++){
        const x=.006+5.3*c[i+d]
        q[j++]=Math.round(255*Math.pow(x/(1+x),1/2.2))
       }
       q[j++]=255
     }
     images[name]=picture(w,2*h,q)
   }
   discard(target)
 }
 return {frames,images}
},{controls:[make(original),make(glassGLSL)]}))
save('glazing',report)
console.log('mean, deviation, peak, fraction >.21, fraction <.001, vertical step, horizontal step, isolated')
for(let t of report.frames){
 console.log(t.name,t.px,JSON.stringify(t.old),JSON.stringify(t.now),t.change,'drift',t.driftOld,t.drift)
 if(t.name==='merged'||t.name==='lobby')assert.deepEqual(t.change,[0,0])
}
