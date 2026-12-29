import {Buffer} from '@babylonjs/core/Buffers/buffer'
import {Constants} from '@babylonjs/core/Engines/constants'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial'
import type {BaseTexture} from '@babylonjs/core/Materials/Textures/baseTexture'
import {Vector2,Vector3,Vector4} from '@babylonjs/core/Maths/math.vector'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Scene} from '@babylonjs/core/scene'
import rings from '../../../../../worlds/rings.json' with {type:'json'}
import type {Loosened,Triple} from '../simulation/schema.ts'
import {along,levels,outlines,row,sorted} from './drift.ts'
import {starrySky} from './stars.ts'

// A flight through the rings of a planet: every piece near the ship as a body of
// its own, the same rings as a sheet further out, and the planet with its clouds.
// All of it is one recipe, `gravity_cosmos::debris`, so the sheet has the bands and
// gaps that the pieces have.

export type RingAsk={kind:'pieces',from:Triple,sight:number,time_s:number,loosened?:string}|
 {kind:'shape',outline:number,level:number}|{kind:'cover',count:number}|{kind:'planet',width:number}
export type RingAnswer={ask:RingAsk,rows:Float32Array}|{ask:RingAsk,corners:Float32Array}|
 {ask:RingAsk,pixels:Uint8Array}|{ask:RingAsk,fault:string}

/** Towards the sun, on the axes that do not turn. The rings lie in x and y. */
export const ringSun:Triple=[.3,.78,.42].map((v,_,a)=>v/Math.hypot(...a)) as Triple
/** Pieces are listed as far as this many times the largest radius of their size. */
const sight=150
const modulo=(v:number,by:number)=>v-by*Math.floor(v/by)
const {largest_m,thick_m,inner_m,outer_m}=rings.look,R=rings.radius_m

// Sunlight on ice and rock, shared by the sheet and the pieces.
const light=`
const vec3 ice=vec3(.80,.74,.66),stone=vec3(.21,.18,.155);
vec3 film(vec3 l){
  vec3 v=pow(1.-exp(-2.3*max(l,vec3(0.))),vec3(1./2.2));
  return mix(v,v*v*(3.-2.*v),.55);
}
// How much sun is left at a place, in radii from the middle of the planet.
float sunlit(vec3 p){
  float far=dot(p,sun);
  return far>0.?1.:smoothstep(.997,1.004,length(p-sun*far));
}
`
const skyVertex=`
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 sight;
void main(){
  sight=position;
  gl_Position=worldViewProjection*vec4(position,1.);
  gl_Position.z=gl_Position.w;
}`
const skyFragment=`
precision highp float;
varying vec3 sight;
uniform vec3 eye,axis,prime,sun,cameraAxis;
uniform vec4 sheet; // inner and outer edge and half the height in radii, height of the eye over the middle
uniform vec2 below; // how far the eye has come over the rings, in metres along and out, modulo one tile
uniform vec3 along;
uniform sampler2D noiseMap,ringCover,planetMap;
${starrySky}
${light}
float coverAt(float r){
  float t=(r-sheet.x)/(sheet.y-sheet.x);
  return t>0.&&t<1.?textureLod(ringCover,vec2(t,.5),0.).r:0.;
}
// Light of the planet, and how much of the sky it covers.
vec4 globeLook(vec3 d,float pixel,out float far){
  float b=dot(eye,d),c=dot(eye,eye)-1.,h=b*b-c;
  far=1e9;
  // The distance of the closest place from the edge, over the size of a pixel.
  float miss=sqrt(max(0.,dot(eye,eye)-b*b));
  float on=b<0.?smoothstep(1.,-1.,(miss-1.)/(pixel*-b)):0.;
  if(on<=0.)return vec4(0.);
  far=-b-sqrt(max(0.,h));
  vec3 n=normalize(eye+d*far),side=cross(axis,prime);
  vec3 q=vec3(dot(n,prime),dot(n,side),dot(n,axis));
  vec2 uv=vec2(atan(q.y,q.x)/6.2831853+.5,asin(clamp(q.z,-1.,1.))/3.1415927+.5);
  vec3 tone=textureLod(planetMap,uv,0.).rgb;
  tone*=tone;
  float day=dot(n,sun),rim=max(0.,-dot(n,d));
  // The rings throw their shadow on the clouds.
  float up=dot(sun,axis),t=-dot(n,axis)/up;
  float shade=t>0.?1.-coverAt(length(n+sun*t)):1.;
  float lit=pow(max(0.,smoothstep(-.06,1.,day)),.8)*mix(.25,1.,shade);
  // Rings shine on the night side.
  float glow=.012*smoothstep(.3,-.2,day)*(1.-.6*abs(q.z));
  return vec4(tone*(lit*(.35+.65*pow(rim,.35))+glow),1.)*on;
}
// Single pieces, one in most cells of a grid, as round points with a hard edge. q counts
// cells, which repeat after round_. fore is the way of sight in the sheet, low how
// flat it is seen, and dot_ the size of a pixel in cells. 0 on average.
float specks(vec2 q,float round_,vec2 fore,float low,float dot_){
  vec2 cell=floor(q),in_=q-cell;
  float most=0.;
  for(float y=-1.;y<=1.;y++)for(float x=-1.;x<=1.;x++){
    vec2 id=mod(cell+vec2(x,y),round_);
    float size=hash(id+7.7);
    vec2 off=vec2(x,y)+vec2(hash(id+.5),hash(id+31.3))-in_;
    float deep=dot(off,fore),far=length(vec2(deep*low,dot(off,vec2(-fore.y,fore.x))));
    // Few are large, as with the pieces themselves.
    float wide=.05+.17*size*size*size;
    most=max(most,(.45+.55*hash(id+3.1))*(1.-smoothstep(wide-.5*dot_,wide+.5*dot_,far)));
  }
  return most-.07;
}
// The sheet beyond the pieces. A slab, because the eye may be inside it.
vec4 sheetLook(vec3 d,float until,float pixel){
  float dn=dot(d,axis),half_=sheet.z,h=sheet.w;
  // Keep both the slab and its grain finite on a parallel ray through the midplane.
  float slope=abs(dn)<1e-8?1.:dn,crossing=-h/slope;
  float a=(-half_-h)/slope,b=(half_-h)/slope;
  if(abs(dn)<1e-8){a=abs(h)<half_?-1e9:1e9;b=1e9;}
  float near=max(0.,min(a,b)),end=min(max(a,b),until);
  // The steps are the same beside the planet and in front of it, or its edge would show.
  // They lie between the places where the way of sight enters and leaves the outer edge.
  vec3 from_=eye-axis*h,way_=d-axis*dn;
  float vv=max(1e-9,dot(way_,way_)),ov=dot(from_,way_)/vv,in2=ov*ov-(dot(from_,from_)-sheet.y*sheet.y)/vv;
  if(in2<=0.)return vec4(0.);
  near=max(near,-ov-sqrt(in2));
  float last=min(max(a,b),-ov+sqrt(in2));
  end=min(end,last);
  if(end<=near)return vec4(0.);
  float unit=${(1/R).toExponential(6)};
  float first=max(near,8.*unit);
  if(end<=first)return vec4(0.);
  vec3 sum=vec3(0.);
  // Countless pieces, as points that melt away with distance. They are taken once, in the
  // middle of the slab: at every step they would draw ripples.
  vec3 outward=cross(along,axis);
  float deep=clamp(crossing,first,end),low=max(.03,abs(dn));
  vec2 flat_=vec2(dot(d,along),dot(d,outward)),q=(below+flat_*deep/unit)/3.5;
  float wide=deep/unit*pixel/3.5,level=clamp(log2(max(wide*9.,.06)),-4.,3.99),step_=exp2(-floor(level));
  vec2 fore=normalize(flat_+1e-6);
  float grain=mix(specks(q*step_,4096.*step_,fore,low,wide*step_),specks(q*step_*.5,2048.*step_,fore,low,wide*step_*.5),fract(level));
  // A way that never crosses the middle has none.
  grain*=smoothstep(8.*unit,16.*unit,crossing)*smoothstep(.03,.12,abs(dn))*(1.-smoothstep(1.,2.,wide));
  float clear=1.,from=first,steps=last/first>1.02?14.:1.,grow=pow(last/first,1./steps);
  for(float i=0.;i<14.;i++){
    if(i>=steps||clear<.004||from>=end)break;
    float to=min(from*grow,end),t=sqrt(from*to);
    vec3 p=eye+d*t;
    float r=length(p-axis*dot(p,axis)),cover=coverAt(r);
    if(cover>0.){
      // Close by, only the sizes that are no longer drawn one by one.
      float left=clamp(1.-log2(${(sight*largest_m).toFixed(1)}*unit/t)/8.,0.,1.);
      float thick=-log(1.-min(.996,cover))*left*(to-from)/(2.*half_);
      float stops=1.-exp(-thick);
      // Seen from the dark side, only what comes through.
      float same=sign(h)*sign(dot(sun,axis));
      float through=mix(.62*(1.-cover)+.08,1.,.5+.5*same*smoothstep(0.,1.,abs(h)/half_));
      // Pieces hide their own shadows when the sun is behind the eye.
      // Pieces near the lit face shade those below. From afar only the top is seen.
      float up=(h+dn*t)/half_*sign(dot(sun,axis));
      through*=mix(1.,mix(.2,1.,smoothstep(-.8,.9,up)),exp(-t/(60.*half_)));
      through*=max(0.,1.+2.4*grain);
      float back=max(0.,dot(d,-sun));
      float bright=(.3+.35*pow(back,8.)+.3*pow(max(0.,-dot(d,-sun)),6.))*through;
      vec3 tone=mix(ice*vec3(.8,.66,.5),ice,smoothstep(.15,.95,cover))*(.75+.5*texture2D(noiseMap,vec2(r*90.,.37)).r);
      sum+=clear*stops*tone*bright*mix(.015,1.,sunlit(p));
      clear*=1.-stops;
    }
    from=to;
  }
  // From outside, its far edge is a line: soften that over a pixel.
  float edge=abs(h)>half_?smoothstep(-.6*pixel,.6*pixel,-dn*sign(h)-.6*pixel):1.;
  return vec4(sum,1.-clear)*edge;
}
void main(){
  vec3 d=normalize(sight);
  float pixel=max(.000001,length(dFdy(d))),angular=length(d-sun),far;
  vec4 globe=globeLook(d,pixel,far),ring=sheetLook(d,far,pixel);
  // Its light is scattered on the way through the ring, and shows no edge.
  vec3 lit=ring.rgb+globe.rgb*pow(1.-ring.a,2.5);
  float open=(1.-ring.a)*(1.-globe.a);
  vec3 color=film(lit)+cosmos(d,pixel)*open*.55;
  float streak=abs(dot(d-sun,cameraAxis));
  vec3 fire=vec3(1.,.93,.8)*(.05*exp(-angular*5.)+.25*exp(-angular*25.)+.95*exp(-angular*90.));
  fire+=vec3(1.,.8,.6)*exp(-streak*550.)*exp(-angular*7.)*.2;
  // From here the sun is small.
  fire+=vec3(5.)*(1.-smoothstep(.0035-pixel,.0035+pixel,angular));
  color+=fire*open*(1.-.5*ring.a);
  color+=vec3((hash(gl_FragCoord.xy)-.5)*.006);
  gl_FragColor=vec4(color,1.);
}`

const pieceVertex=`
precision highp float;
attribute vec3 position,normal;
attribute vec4 place,motion,turning,kind;
uniform mat4 viewProjection;
uniform vec3 east,north,axis,shift;
uniform float since,deep;
varying vec3 vNormal,vAt,vOwn,vOwnNormal;
varying vec4 vKind;
varying float vOpen;
vec3 turned(vec3 v,vec3 k,float a){float c=cos(a);return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c);}
vec3 shown(vec3 v){return east*v.x+north*v.y+axis*v.z;}
void main(){
  float a=kind.x+turning.w*since;
  vec3 middle=shown(place.xyz+motion.xyz*since)+shift;
  // Each size ends at its own distance. There the sheet has taken over.
  float size=${largest_m.toFixed(3)}*exp2(ceil(log2(place.w/${largest_m.toFixed(3)})-.001));
  float grown=kind.w>1.5?1.:1.-smoothstep(.8,.98,length(middle)/(${sight.toFixed(1)}*size));
  vNormal=shown(turned(normal,turning.xyz,a));
  vAt=middle+shown(turned(position,turning.xyz,a))*place.w*grown;
  vOwn=position*place.w;vOwnNormal=normal;
  // Those above keep the light from those below.
  vOpen=mix(.3,1.,smoothstep(-14.,12.,dot(vAt,axis)+deep));
  vKind=vec4(kind.y,motion.w,kind.w>1.5?kind.w-2.:kind.w,place.w);
  gl_Position=viewProjection*vec4(vAt,1.);
}`
const pieceFragment=`
precision highp float;
varying vec3 vNormal,vAt,vOwn,vOwnNormal;
varying vec4 vKind;
varying float vOpen;
uniform vec3 sun,axis,eyeAt,planetWay;
uniform float day,planetLight;
uniform sampler2D noiseMap;
${light}
float grain(vec2 p){return texture2D(noiseMap,p*(1./256.)).r;}
// The same on all sides of a piece, without stretching.
float skin(vec3 p,vec3 w){return w.x*grain(p.yz)+w.y*grain(p.zx+37.)+w.z*grain(p.xy+71.);}
void main(){
  vec3 n=normalize(vNormal),d=normalize(vAt-eyeAt);
  if(dot(n,d)>0.)n=-n;
  vec3 w=abs(vOwnNormal);w/=w.x+w.y+w.z;
  vec3 p=vOwn+vKind.z*100.;
  float far=length(vAt-eyeAt),wide=far*.0012;
  float coarse=skin(p*2.6/max(.3,vKind.w)*3.,w),mid=skin(p*9.,w),fine=skin(p*47.,w);
  float seen1=1.-smoothstep(.02,.12,wide),seen2=1.-smoothstep(.004,.02,wide);
  float rough=coarse+.6*(mid-.5)*seen1+.45*(fine-.5)*seen2;
  // Pits and grit tilt the surface.
  vec3 px=dFdx(vAt),py=dFdy(vAt);
  float high=.05*vKind.w*coarse+.035*mid*seen1+.007*fine*seen2;
  vec3 r1=cross(py,n),r2=cross(n,px);
  float det=dot(px,r1);
  vec3 lean=sign(det)*(dFdx(high)*r1+dFdy(high)*r2);
  n=normalize(abs(det)*n-lean*step(1e-12,abs(det)));
  float dirt=smoothstep(.35,.85,coarse+.35*(vKind.y-.5));
  // Clean ice is a little blue, most has the tan of the ring.
  vec3 own=mix(ice*vec3(1.05,.98,.88),ice*vec3(1.,1.04,1.1),smoothstep(.72,.95,vKind.z));
  vec3 tone=mix(stone*(.6+.8*vKind.y),mix(own,ice*vec3(.72,.58,.43),dirt*.8),vKind.x)*(.62+.6*rough);
  float day=day*vOpen,lit=max(0.,dot(n,sun))*day;
  // Ice lets some light in and out again beside the edge of the shade.
  float soft=.12*vKind.x*max(0.,.5+.5*dot(n,sun))*day;
  float glint=vKind.x*(1.-dirt)*.35*pow(max(0.,dot(reflect(d,n),sun)),28.)*day;
  // The rest comes from the planet and from all the ice around, in the plane.
  float around=.05*(1.-abs(dot(n,axis)))*day+.004;
  vec3 back=vec3(1.,.86,.62)*planetLight*max(0.,.25+.75*dot(n,planetWay));
  gl_FragColor=vec4(film(tone*(lit*1.15+soft+around+back)+glint),1.);
}`

/** Name of the node that goes round with the pieces near the ship. */
export const atRest='Ring at rest'
export function createRinged(scene:Scene,noise:BaseTexture){
 const engine=scene.getEngine()
 const material=new ShaderMaterial('Rings',scene,{vertexSource:skyVertex,fragmentSource:skyFragment},{
  attributes:['position'],uniforms:['worldViewProjection','eye','axis','prime','sun','cameraAxis','sheet','below','along'],samplers:['noiseMap','ringCover','planetMap'],
 })
 material.backFaceCulling=false;material.disableDepthWrite=true
 const solid=new ShaderMaterial('Ring pieces',scene,{vertexSource:pieceVertex,fragmentSource:pieceFragment},{
  attributes:['position','normal','place','motion','turning','kind'],
  uniforms:['viewProjection','east','north','axis','shift','since','deep','sun','eyeAt','planetWay','day','planetLight'],samplers:['noiseMap'],
 })
 solid.backFaceCulling=false
 for(const m of [material,solid]){m.setTexture('noiseMap',noise);m.onError=(_,why)=>console.error(why)}
 const texture=(data:Uint8Array,wide:number,high:number,format:number)=>{
  const t=new RawTexture(data,wide,high,format,scene,false,false,Constants.TEXTURE_BILINEAR_SAMPLINGMODE)
  t.wrapU=high>1?Constants.TEXTURE_WRAP_ADDRESSMODE:Constants.TEXTURE_CLAMP_ADDRESSMODE;t.wrapV=Constants.TEXTURE_CLAMP_ADDRESSMODE
  return t
 }
 let map=texture(new Uint8Array([190,170,130,255,190,170,130,255]),2,1,Constants.TEXTUREFORMAT_RGBA)
 material.setTexture('planetMap',map)
 let cover=texture(new Uint8Array(4),4,1,Constants.TEXTUREFORMAT_R)
 material.setTexture('ringCover',cover)
 const meshes:{mesh:Mesh,shape?:Buffer,buffer?:Buffer}[]=Array.from({length:outlines*levels},(_,i)=>{
  const mesh=new Mesh('Ring pieces '+i,scene)
  mesh.material=solid;mesh.isPickable=false;mesh.alwaysSelectAsActiveMesh=true;mesh.metadata={skipRadiance:true}
  mesh.setEnabled(false)
  return {mesh}
 })
 const worker=new Worker(new URL('./rings.worker.ts',import.meta.url),{type:'module'})
 const lists=new Worker(new URL('./rings.worker.ts',import.meta.url),{type:'module'})
 let waiting=false,shapes=0,drawn=-1,asked:{from:Triple,time_s:number}|undefined,shown:typeof asked
 const accept=({data}:MessageEvent<RingAnswer>)=>{
  const {ask}=data
  if('fault' in data){console.error('The rings could not be made: '+data.fault);return}
  if('corners' in data&&ask.kind==='shape'){
   const m=meshes[ask.outline*levels+ask.level],{mesh}=m,count=data.corners.length/6
   const buffer=new Buffer(engine,data.corners,false,6)
   m.shape?.dispose();m.shape=buffer
   mesh.setVerticesBuffer(buffer.createVertexBuffer('position',0,3))
   mesh.setVerticesBuffer(buffer.createVertexBuffer('normal',3,3))
   mesh.setIndices(Uint32Array.from({length:count},(_,i)=>i),count)
   shapes++
  }else if('pixels' in data&&ask.kind==='cover'){
   const old=cover
   material.setTexture('ringCover',cover=texture(data.pixels,ask.count,1,Constants.TEXTUREFORMAT_R));old.dispose()
  }else if('pixels' in data&&ask.kind==='planet'){
   const old=map
   material.setTexture('planetMap',map=texture(data.pixels,ask.width,ask.width/2,Constants.TEXTUREFORMAT_RGBA));old.dispose()
  }else if('rows' in data&&ask.kind==='pieces'){
   waiting=false;shown=ask
   sorted(data.rows).forEach((rows,i)=>{
    const m=meshes[i],count=rows.length/row
    m.buffer?.dispose();m.buffer=undefined
    m.mesh.setEnabled(count>0)
    if(!count)return
    m.buffer=new Buffer(engine,rows,false,row,false,true)
    for(const [k,name] of ['place','motion','turning','kind'].entries())m.mesh.setVerticesBuffer(m.buffer.createVertexBuffer(name,4*k,4))
    m.mesh.forcedInstanceCount=count
   })
  }
 }
 worker.onmessage=lists.onmessage=accept
 const ask=(q:RingAsk,to=worker)=>to.postMessage(q)
 for(let level=0;level<levels;level++)for(let outline=0;outline<outlines;outline++)ask({kind:'shape',outline,level})
 ask({kind:'cover',count:4096});ask({kind:'planet',width:512});ask({kind:'planet',width:2048})
 const close=()=>{
  worker.onmessage=lists.onmessage=null
  worker.terminate();lists.terminate()
  // createVertexBuffer lends a view. Neither the position/normal nor the
  // four instance attributes own their interleaved backing buffer.
  for(const m of meshes){m.shape?.dispose();m.buffer?.dispose()}
 }
 scene.onDisposeObservable.addOnce(close)
 const v=()=>new Vector3(),[eye,axis,prime,east,north,shift,way,own]=[v(),v(),v(),v(),v(),v(),v(),v()]
 const sheet=new Vector4(),below=new Vector2()
 // Stays with the pieces while the ship moves, so that the picture can follow them from frame to frame.
 const rest=new TransformNode(atRest,scene);let before:{from:Triple,time_s:number}|undefined
 scene.onBeforeCameraRenderObservable.add(camera=>solid.setVector3('eyeAt',own.copyFrom(camera.globalPosition)))
 return {
  material,
  /** The ship at `from`, in metres from the planet on axes that do not turn, and the
   * middle of the planet as the eye sees it, in radii on the axes of the picture.
   * `project` gives east, up and south of the picture. */
  update(from:Triple,center:Vector3,time_s:number,project:(v:Triple)=>Triple,sun:Vector3,cameraAxis:Vector3,loosened?:Loosened){
   const shot=import.meta.env.DEV&&(window as unknown as {__from?:Triple}).__from
   if(shot)from=shot
   axis.set(...project([0,0,1]))
   const spin=2*Math.PI*time_s/13000
   if(shot)eye.set(...project(from)).scaleInPlace(1/R)
   else center.scaleToRef(-1,eye)
   material.setVector3('eye',eye).setVector3('axis',axis)
    .setVector3('prime',prime.set(...project([Math.cos(spin),Math.sin(spin),0]))).setVector3('sun',sun).setVector3('cameraAxis',cameraAxis)
   // The grain drifts with the rings, or it would stream past at the speed of the orbit.
   const far0=Math.hypot(from[0],from[1]),tile=3.5*4096,wrap=(v:number)=>modulo(v,tile)
   // A whole number of tiles for a whole turn, so that nothing jumps where the angle wraps.
   const ahead=Math.PI-modulo(Math.PI-Math.atan2(from[1],from[0])+time_s*Math.sqrt(rings.mu_m3_s2/rings.start_m**3),2*Math.PI)
   const gone=wrap(ahead/(2*Math.PI)*Math.round(2*Math.PI*rings.start_m/tile)*tile)
   material.setVector2('below',below.set(gone,wrap(far0))).setVector3('along',way.set(...project([-from[1]/far0,from[0]/far0,0])))
   material.setVector4('sheet',sheet.set(inner_m/R,outer_m/R,.5*thick_m/R,Vector3.Dot(eye,axis)))
   // A new list when a piece was hit, and before the ship has gone a fifth of the way
   // that the smallest are seen.
   const moved=asked?Math.hypot(...along(asked.from,time_s-asked.time_s).at.map((v,i)=>v-from[i])):Infinity
   if(!waiting&&shapes===outlines*levels&&(moved>3||Math.abs(time_s-asked!.time_s)>4||drawn!==(loosened?.turn??-1))){
    waiting=true;drawn=loosened?.turn??-1;asked={from:[...from],time_s}
    ask({kind:'pieces',from,sight,time_s,loosened:loosened?.text},lists)
   }
   if(before){
    const {at}=along(before.from,time_s-before.time_s),[x,y,z]=project([at[0]-from[0],at[1]-from[1],at[2]-from[2]])
    rest.position.addInPlaceFromFloats(x,y,z)
    // Far from zero its place would be rough.
    if(rest.position.length()>2000)rest.position.setAll(0)
   }
   before={from:[...from],time_s};rest.setEnabled(true)
   if(!shown)return
   const since=time_s-shown.time_s,{turn,at}=along(shown.from,since),[s,c]=[Math.sin(turn),Math.cos(turn)]
   const far=Math.hypot(...from),behind=from[0]*ringSun[0]+from[1]*ringSun[1]+from[2]*ringSun[2]
   const aside=Math.sqrt(Math.max(0,far*far-behind*behind))/R
   solid.setVector3('east',east.set(...project([c,s,0]))).setVector3('north',north.set(...project([-s,c,0]))).setVector3('axis',axis)
    .setVector3('shift',shift.set(...project([at[0]-from[0],at[1]-from[1],at[2]-from[2]]))).setFloat('since',since).setFloat('deep',from[2]).setVector3('sun',sun)
    .setFloat('day',behind>0?1:Math.min(1,Math.max(0,(aside-.997)/.007)))
    .setVector3('planetWay',way.set(...project(from)).scaleInPlace(-1/far)).setFloat('planetLight',.16*Math.max(0,.5+.5*behind/far))
  },
  hide(){rest.setEnabled(false);rest.position.setAll(0);before=undefined;for(const {mesh} of meshes)mesh.setEnabled(false);asked=shown=undefined;waiting=false},
 }
}
