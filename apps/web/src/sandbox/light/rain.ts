import { wetFinish } from '../citykit/roadlights/streetReturn'
import { readRoadLoad, roadWater, roadPowder } from '../citykit/mobility/motor/flowSnow'
import { cityWeatherShader } from '../citykit/glazing/rainShadow'
import { apronWater } from '../urban/pavement/runoff'
import { streetRime } from '../urban/pavement/rime'
import { camera, heatedFloorKind, portCoverage } from './glsl'
import { bankLimit, sheets } from './ledger'
import { restless } from './motion'
import { deposits, liquids, type Deposit, type Liquid } from './matter'
import { sheetRead, snowNoise, snowRead } from './snow'
import { traversal } from './trace'
import { rainReceiver } from '../renderer/rainGround.ts'
import foundations from '../urban/admiralty/foundations.json' with { type: 'json' }

const [gateX, gateZ, deckY, gateCos, gateSin] = foundations.ice.axis.map(v => v.toFixed(1))

/** What the weather does to surfaces and to the air in front of the lens.
 * All values come from the simulation, so a seek shows the same state. */
export type Weather = {
  /** Water held by the ground, 0 dry to 1 soaked. It outlasts the rain. */
  wet: number
  /** Free water in millimetres and continuous snow depths in metres,
   * before stepping them for the snow sheets. */
  waterMm: number
  lying: number
  seasonal: number
  /** Rate of the falling rain, mm per hour. */
  rain: number
  /** Settled snow, metres, and falling snow, mm per hour of water. */
  snowDepth: number
  /** Snow that lies deeper on higher land: its depth, and the heights in the scene
   * at which it begins and at which all of it lies, metres. */
  pack: [number, number, number]
  snowfall: number
  /** Wind over the site, metres per second, in site axes. */
  wind: [number, number, number]
  time: number
  /** Of the air at the ground, kelvin. */
  temperature: number
  /** Hoar frost on cold open metal, 0 to 1. */
  hoar: number
  /** Snow lying on the ship, metres, and water on it, 0 to 1. */
  shipSnow: number
  shipWet: number
  /** Where the wind blows to that lays the snow, a unit vector east and south. */
  blow: [number, number]
  /** Lanes are ploughed as in the frozen port (1) or the others (0). -1 is wild land. */
  yard: number
  /** What settles and what rains on this world. */
  deposit: Deposit
  liquid: Liquid
  /** Height of the sea and how far its wash reaches above that, metres in the
   * scene. Land in between stays wet. A reach of 0 means no shore. */
  tide: [number, number]
}
export const calmWeather = (): Weather => ({
  wet: 0,
  waterMm: 0,
  lying: 0,
  seasonal: 0,
  rain: 0,
  snowDepth: 0,
  pack: [0, 0, 1],
  snowfall: 0,
  wind: [0, 0, 0],
  time: 0,
  temperature: 288,
  hoar: 0,
  shipSnow: 0,
  shipWet: 0,
  blow: [0.917, 0.399],
  yard: 0,
  deposit: deposits.snow,
  liquid: liquids.water,
  tide: [0, 0],
})

const head = `
precision highp float;
precision highp int;
in vec2 vUV;
`
/** Height of the first roof under the sky, traced once from above. */
export const roofShader =
  head +
  'layout(location=0) out vec4 outColor;' +
  traversal +
  String.raw`
uniform vec4 plan;
void main(){
  vec3 o=vec3(plan.x+vUV.x*plan.z,900.,plan.y+vUV.y*plan.w);
  Hit h=castRay(o,vec3(.0003,-1.,.0002),1000.);
  outColor=vec4(h.solid<0?-50.:900.-h.t,0.,0.,1.);
}`

export const shelter = portCoverage + String.raw`
bool roofPresent=true;
uniform sampler2D roof;
uniform vec4 plan;
// Weights of three neighbours. The cells of the map are wider than a pipe, and
// plain steps from one to the next would draw stairs along every edge.
vec3 spread(float f){f-=.5;return vec3(.5*(.5-f)*(.5-f),.75-f*f,.5*(.5+f)*(.5+f));}
float open(vec3 site){
  if(!roofPresent)return 1.;
  ivec2 size=textureSize(roof,0);
  vec2 q=(site.xz-plan.xy)/plan.zw*vec2(size),i=floor(q);
  if(any(lessThan(i,vec2(1.)))||any(greaterThan(i,vec2(size)-2.)))return 1.;
  vec3 a=spread(q.x-i.x),b=spread(q.y-i.y);
  float s=0.;
  for(int y=0;y<3;y++)for(int x=0;x<3;x++)
    s+=a[x]*b[y]*(1.-smoothstep(.25,.9,texelFetch(roof,ivec2(i)+ivec2(x-1,y-1),0).r-site.y));
  return s;
}
// The same for rain on a face with normal n. A hull that climbs away from here is
// no roof, and water clings to it for a while where it turns under.
float rained(vec3 site,vec3 n){
  if(!roofPresent)return 1.;
  ivec2 size=textureSize(roof,0);
  vec2 cell=plan.zw/vec2(size);
  float side=length(n.xz);
  if(side>.05)site.xz+=n.xz/side*(min(1.,side*1.5)*(.35+.6*max(cell.x,cell.y))+1.6*max(0.,-n.y));
  vec2 climb=-n.xz/max(n.y,.3),q=(site.xz-plan.xy)/cell,i=floor(q);
  if(any(lessThan(i,vec2(1.)))||any(greaterThan(i,vec2(size)-2.)))return 1.;
  vec3 a=spread(q.x-i.x),b=spread(q.y-i.y);
  float s=0.,loose=.35*length(climb)*max(cell.x,cell.y);
  for(int y=0;y<3;y++)for(int x=0;x<3;x++){
    vec2 d=(i+vec2(x,y)-.5-q)*cell;
    float over=texelFetch(roof,ivec2(i)+ivec2(x-1,y-1),0).r-site.y-max(0.,dot(climb,d));
    s+=a[x]*b[y]*(1.-smoothstep(.25+loose,.9+2.*loose,over));
  }
  return s;
}
`
/** Nearly every pixel in a view across open water can be either sky, foam or
 * liquid. They carry their own weather. A return in a long fragment shader
 * need not keep a driver from running that shader under an empty mask.
 *
 * Test the current material byte of every pixel of a small square in its
 * vertex instead. Mixed squares, even a single pixel of hull, run the same
 * weather shader as a full draw. It uses gl_FragCoord and explicit LODs, never
 * derivatives over a primitive edge. The last squares overlap so their
 * centres stay in clip space on non-multiple target sizes. */
export const weatherTile = 8
const ownWeather = `kind==0||(kind>3&&kind!=${heatedFloorKind})`
export const weatherVertex = `
precision highp float;
precision highp int;
uniform sampler2D surfaceMeta;
uniform vec2 full;
uniform float weatherTiles;
varying vec2 vUV;
void main(){
  int i=gl_VertexID;
  if(weatherTiles<.5){
    gl_PointSize=1.;
    // Same four corners and winding as EffectRenderer's indexed quad.
    vUV=vec2(i==0||i==3?1.:0.,i<2?1.:0.);
    gl_Position=vec4(vUV*2.-1.,0.,1.);
    return;
  }
  const int side=${weatherTile};
  ivec2 size=ivec2(full);
  int wide=(size.x+side-1)/side;
  ivec2 origin=min(ivec2(i%wide,i/wide)*side,size-side);
  bool draw=false;
  for(int y=0;y<side&&!draw;y++){
    for(int x=0;x<side;x++){
      int kind=int(texelFetch(surfaceMeta,origin+ivec2(x,y),0).a*255.+.5)&7;
      if(!(${ownWeather})){draw=true;break;}
    }
  }
  gl_PointSize=float(side);
  vUV=(vec2(origin)+.5*float(side))/full;
  gl_Position=draw?vec4(vUV*2.-1.,0.,1.):vec4(4.,4.,0.,1.);
}
`

/** Copy the three raw RGBA8 attachments before overwriting exposed squares.
 * The target is already bound for drawing. Keep the source sampler-only at
 * draw time and restore both framebuffer bindings and attachment selections. */
export function copyWeather(gl: WebGL2RenderingContext, source: WebGLFramebuffer, target: WebGLFramebuffer, w: number, h: number) {
  const a = gl.COLOR_ATTACHMENT0
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
  for (let i = 0; i < 3; i++) {
    gl.readBuffer(a + 1 + i)
    gl.drawBuffers([i === 0 ? a : gl.NONE, i === 1 ? a + 1 : gl.NONE, i === 2 ? a + 2 : gl.NONE])
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
  }
  gl.readBuffer(a)
  gl.drawBuffers([a, a + 1, a + 2])
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target)
}

/** Only select a cheaper way to submit the exact same receiver fragments.
 * The support sensor says water is above terrain under the craft. The sea
 * sheet sets tide while in view and clears it when disabled. */
export function rainPoints(
  weather: Pick<Weather, 'yard' | 'tide'>, overWater: boolean, w: number, h: number,
) {
  if (!overWater || weather.yard >= -.5 || (weather.tide[0] === 0 && weather.tide[1] === 0)) return 0
  if (w < weatherTile || h < weatherTile) return 0
  return Math.ceil(w / weatherTile) * Math.ceil(h / weatherTile)
}

/** Rewrites normal, colour, roughness, and the share of light of every surface
 * the weather reached, whatever material drew it. Later stages read the result. */
export const soakShader =
  head +
  `layout(location=0) out vec4 outNormal;
layout(location=1) out vec4 outBase;
layout(location=2) out vec4 outMeta;` +
  camera +
  cityWeatherShader +
  shelter +
  snowNoise +
  snowRead +
  sheetRead +
  rainReceiver +
  String.raw`
uniform highp sampler2D depthMap;
uniform sampler2D surfaceNormal,surfaceBase,surfaceMeta;
uniform vec2 full;
uniform mat4 toSite,toShip,toCoat;
uniform vec4 fall;       // wet, rain mm/h, open snow depth m, seconds
uniform vec4 pile;       // shares of that depth: everywhere, high up, and the heights between
uniform vec4 chill;      // hoar frost, ship snow in m, wet hull, apron datum offset
uniform vec3 tide;       // sea level, reach of the wash above it, bend of the planet
// How far the drawn ground has sunk with the planet.
float fallen(vec3 at){return dot(at.xz,at.xz)*tide.z;}
uniform vec4 stream;
uniform vec3 sunward;
uniform vec4 shipSheet,coatSheet;
uniform vec4 liquid;      // soaked reflectance, gloss
uniform float ice,most,yard;
uniform vec2 snowWind;
// Low wind-cut ridges persist beyond the simulated bed. Value and both
// derivatives come from the same four samples, in metres on the site.
vec3 bankSlope(vec2 p){
  vec2 i=floor(p),f=fract(p);
  vec2 t=f*f*f*(f*(f*6.-15.)+10.),d=30.*f*f*(1.-f)*(1.-f);
  float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),h=hash(i+1.);
  vec2 s=vec2(mix(b-a,h-c,t.y),mix(c-a,h-b,t.x));
  return vec3(s*d,mix(mix(a,b,t.x),mix(c,h,t.x),t.y));
}
vec3 windRelief(vec2 p,float distanceM){
  float broad=stays(42.,distanceM);
  if(broad<=0.)return vec3(0.);
  vec2 wind=dot(snowWind,snowWind)>.01?normalize(snowWind):vec2(1.,0.);
  mat2 axes=mat2(wind,vec2(-wind.y,wind.x));
  vec2 w=p*axes;
  // Larger banks keep their slope in the light after a lip and its
  // self-shadow merge into one pixel. The last shape leaves the mean tone.
  vec3 billow=bankSlope(w*vec2(.029,.056));
  vec3 drift=vec3(axes*(billow.xy*vec2(.009,.018)),(billow.z-.5)*.39)*broad;
  float large=stays(22.2,distanceM),small=stays(8.33,distanceM);
  if(large<=0.)return drift;
  vec2 bend=vec2(value(p*.068+9.),value(p*.107+17.));
  vec3 swell=bankSlope(w*vec2(.117,.284)+bend*1.3);
  mat2 twist=mat2(.9272,.3746,-.3746,.9272);
  vec3 crest=bankSlope((w*twist)*vec2(.27,.79)+bend*2.7);
  vec2 dip=large*swell.xy*vec2(.023,.063)+twist*(small*crest.xy*vec2(.027,.081));
  return drift+vec3(axes*dip,large*(swell.z-.5)*.59+small*(crest.z-.5)*.41);
}
// Rings from drops that landed in a cell at different times.
vec2 rings(vec2 p,float t,float amount,vec3 weights){
  vec2 sum=vec2(0.);
  for(int k=0;k<3;k++){
    if(weights[k]<=0.)break;
    vec2 q=p*(2.6+float(k)*1.1)+float(k)*7.7,c=floor(q);
    float h=hash(c+.5),beat=t*(1.1+.5*h)+h*9.;
    vec2 centre=.25+.5*vec2(hash(c+floor(beat)*1.7),hash(c+floor(beat)*2.3+4.));
    if(hash(c+floor(beat)*3.1)>amount)continue;
    vec2 d=fract(q)-centre;float r=length(d),age=fract(beat);
    float edge=min(1.,4.*(.5-max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))));
    float w=sin(clamp((r-age*.52)*46.,-6.283,3.1416))*(1.-age)*(1.-age)*edge;
    sum+=weights[k]*d/max(r,.02)*w;
  }
  return sum;
}
// Drops that stand on paint: how the nearest one leans away from its top, and
// its height, 0 beside it. They keep to cells in space, so they need no map.
vec4 beads(vec3 at,vec3 g,float size,float amount){
  vec3 q=at/size,c=floor(q);
  float a=hash(c.xy+c.z*17.31),b=hash(c.yz+c.x*9.73+3.),d=hash(c.zx+c.y*13.57+7.);
  if(fract(a*7.7+b*3.1)>amount)return vec4(0.);
  vec3 off=q-c-.5-.36*(vec3(a,b,d)-.5);
  // Seen from above the paint each is round, whichever way the paint faces.
  // One far from the paint shrinks, or it would end in a line where its cell does.
  float far=dot(off,g),radius=(.12+.2*fract(d*5.3))*sqrt(max(0.,1.-far*far/.0484));
  if(radius<.02)return vec4(0.);
  off-=g*far;
  float t=length(off)/radius;
  return t<1.?vec4(off/radius,sqrt(1.-t*t)):vec4(0.);
}
// Water that has found its way down: its height, 0 between the runs, and how far
// it leans to the side. Runs wander, swell and end, and some lanes stay empty.
vec2 rivulet(float lane,float along,float size,float amount){
  float q=lane/size,id=floor(q),own=hash(vec2(id,size*91.)),way=along/size;
  float middle=.5+.5*(smoothed(vec2(way*.33,id*7.31))-.5)+.12*(smoothed(vec2(way*1.3,id*5.7+40.))-.5);
  float wide=mix(.05,.15,smoothed(vec2(way*.5-fall.w*.6,id*3.7+80.)));
  float there=smoothstep(.5,.6,own*.55+.45*smoothed(vec2(way*.08+own*40.,id*5.1))+.3*(amount-.5));
  float x=(q-id-middle)/wide;
  return abs(x)<1.?vec2(1.-x*x,x*(1.-x*x)*2.)*there:vec2(0.);
}
vec2 rivulets(float lane,float along,float px,float amount){
  vec2 sum=vec2(0.);
  if(px<.024)sum=rivulet(lane,along,.17,amount)*(1.-smoothstep(.01,.024,px));
  if(px<.009)sum+=rivulet(lane+.37,along,.062,amount)*(1.-sum.x)*(1.-smoothstep(.004,.009,px));
  return sum;
}
vec3 spot(ivec2 q){return worldAt((vec2(q)+.5)/full,metres(texelFetch(depthMap,q,0).r));}
// The flat face under a pixel, without the relief its material painted on.
vec3 face(ivec2 p,vec3 P,vec3 N,vec3 V){
  // With distance, one depth step grows quadratically. A normal computed
  // across single pixels then tips from one step to another. Return to the
  // authored slope before the stairs show in snow, roofs or wet pavement.
  float steps=length(P-observer[3].xyz)*6e-8/clip.x*full.y/(2.*lens.y);
  if(steps>=.08)return N;
  ivec2 top=ivec2(full)-1;
  vec3 a=spot(min(p+ivec2(1,0),top))-P,b=P-spot(max(p-ivec2(1,0),ivec2(0)));
  vec3 c=spot(min(p+ivec2(0,1),top))-P,d=P-spot(max(p-ivec2(0,1),ivec2(0)));
  vec3 x=dot(a,a)<dot(b,b)?a:b,y=dot(c,c)<dot(d,d)?c:d;
  vec3 g=cross(x,y);float k=dot(g,g);
  if(k<1e-16)return N;
  g*=inversesqrt(k);if(dot(g,V)<0.)g=-g;
  return normalize(mix(N,g,smoothstep(.6,.7,dot(g,N))*(1.-smoothstep(.02,.08,steps))));
}
// The form of a surface: its normals averaged over a hand's breadth, so that
// neither facets nor painted seams show through what lies on it.
vec3 broad(ivec2 p,vec3 N,float px,int code){
  int r=int(clamp(.09/px,1.,9.));
  vec3 sum=N;ivec2 top=ivec2(full)-1;
  for(int i=0;i<8;i++){
    ivec2 d=ivec2((i&1)*2-1,(i>>1&1)*2-1)*(i<4?r:max(1,r/2));
    if(i>=4)d=i==4?ivec2(r,0):i==5?ivec2(-r,0):i==6?ivec2(0,r):ivec2(0,-r);
    vec3 m=normalOf(texelFetch(surfaceNormal,clamp(p+d,ivec2(0),top),0));
    float w=smoothstep(.75,.93,dot(m,N));
    sum+=m*w;
  }
  return normalize(sum);
}
// Share of open sky a few steps around a place with something above it, 0 to 1.
float beside(highp sampler2D heights,vec2 t,float y,float texel,bool wraps,float turn_,float above){
  // The higher the roof, the further in it snows.
  float under=0.,wide=clamp(above*.6,1.,6.);ivec2 size=textureSize(heights,0);
  for(int i=0;i<9;i++){
    float a=turn_+2.4*float(i),far=(.3+2.5*float(i)/9.)*wide/texel;
    ivec2 k=ivec2(floor(t+far*vec2(cos(a),sin(a))));
    k=wraps?k&(size-1):clamp(k,ivec2(0),size-1);
    under+=texelFetch(heights,k,0).r>y+.6?1.:0.;
  }
  return 1.-under/9.;
}
// The height near a place that fits a surface best. At a rim the nearest texel
// can already belong to what lies below it.
float fitting(highp sampler2D heights,vec2 t,float y){
  ivec2 k=ivec2(floor(t)),size=textureSize(heights,0)-1;
  float best=texelFetch(heights,clamp(k,ivec2(0),size),0).r;
  for(int i=0;i<4;i++){
    ivec2 d=i==0?ivec2(1,0):i==1?ivec2(-1,0):i==2?ivec2(0,1):ivec2(0,-1);
    float h=texelFetch(heights,clamp(k+d,ivec2(0),size),0).r;
    if(abs(h-y)<abs(best-y))best=h;
  }
  return best;
}
// How far clods may shift an edge on a hull: by the change of its slope over a
// step, so that tight curves tear and flat plates keep or lose their snow whole.
// Then how steep it is there, across the facets of its mesh. s: its own slope.
vec2 hangOn(highp sampler2D bed_,vec2 uv,float e,vec2 s){
  vec2 a=textureLod(bed_,uv+vec2(e,0.),0.).ba,b=textureLod(bed_,uv-vec2(e,0.),0.).ba;
  vec2 c=textureLod(bed_,uv+vec2(0.,e),0.).ba,d=textureLod(bed_,uv-vec2(0.,e),0.).ba;
  vec2 mean=.25*(a+b+c+d);
  float same=1.-smoothstep(.25,.6,length(mean-s));
  return vec2(clamp(.25+1.1*max(length(a-b),length(c-d)),.3,1.5),length(mix(s,mean,same)));
}
// The same for the site, from its heights five metres either way. Where these
// jump, a wall or an eave is near, and the surface speaks for itself.
vec2 hangOver(highp sampler2D heights,vec2 at,float texel,vec2 s){
  if(dot(s,s)<.02)return vec2(.3,length(s));
  int r=int(5./texel+.5);
  ivec2 t=ivec2(floor(at/texel)),m=textureSize(heights,0)-1;
  float c=texelFetch(heights,t&m,0).r,run=float(r)*texel;
  vec2 up=(vec2(texelFetch(heights,(t+ivec2(r,0))&m,0).r,texelFetch(heights,(t+ivec2(0,r))&m,0).r)-c)/run;
  vec2 down=(c-vec2(texelFetch(heights,(t-ivec2(r,0))&m,0).r,texelFetch(heights,(t-ivec2(0,r))&m,0).r))/run;
  up=mix(up,s,smoothstep(.4,.8,abs(up-s)));down=mix(down,s,smoothstep(.4,.8,abs(down-s)));
  return vec2(.3,length(.5*(up+down)));
}
// The frost apron and its coarse approach mesh share a single heat
// footprint. Heat diffuses beyond the copper loops. The last few metres
// are broken by world-fixed patches of packed snow and meltwater.
float apronHeat(vec2 p,float px){
  vec2 q=mat2(${gateCos},${gateSin},-${gateSin},${gateCos})*(p-vec2(${gateX},${gateZ}));
  q.x=abs(q.x);
  if(q.x>337.||q.y<159.||q.y>539.)return -1.;
  vec2 aim=q-vec2(196.,356.);
  float loop=min(length(aim)-111.7,abs(aim.x)-33.);
  loop=min(loop,min(q.x-30.,abs(q.y-191.)-11.));
  loop=min(loop,max(abs(q.x-96.)-6.5,q.y-239.));
  vec2 id=abs(q-vec2(141.62,516.05))-vec2(17.8,15.4);
  loop=min(loop,max(id.x,id.y));
  float broken=6.2*(smoothed(p*.147)-.5)+3.6*(smoothed(p*.54+5.)-.5);
  broken+=1.4*(value(p*1.9)-.5)*(1.-smoothstep(.2,1.,px));
  float spread_=3.2+min(2.,px*.54);
  return 1.-smoothstep(-spread_,spread_,loop+broken);
}
${streetRime}
${apronWater}
Snow mergeSnow(Snow coarse,Snow fine,float k){
  return Snow(mix(coarse.cover,fine.cover,k),mix(coarse.deep,fine.deep,k),
    mix(coarse.crust,fine.crust,k),normalize(mix(coarse.n,fine.n,k)),
    mix(coarse.sun,fine.sun,k),mix(coarse.ao,fine.ao,k),mix(coarse.at,fine.at,k));
}
vec2 facePlane(vec3 p,vec3 n){vec3 w=abs(n);return w.x>w.y&&w.x>w.z?p.zy:w.y>w.z?p.xz:p.xy;}
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  outNormal=texelFetch(surfaceNormal,p,0);
  outBase=texelFetch(surfaceBase,p,0);
  vec4 meta=texelFetch(surfaceMeta,p,0);
  // Restore kind and physical metal before any exit, including distant
  // foliage. Static soil is already stained and carries only its pool.
  int receiver=rainReceiver(meta);
  outMeta=meta;
  int code=int(meta.a*255.+.5),kind=code&7;
  ${readRoadLoad(restless)}
  // A liquid brings its own ripples, foam and ice.
  // Deep snow has done all this for itself.
  if(${ownWeather})return;
  // The heated bit on a road instance is the indoor display contract.
  // Static heated pavement can still get wet. A roof vehicle and a
  // parked roadside car retain the normal exposed material codes.
  if(code==${restless*8+heatedFloorKind})return;
  // The low bit on static heated stock distinguishes a dry room from
  // an open, snow-melted approach. Keep its original specular response.
  if(code==${heatedFloorKind}&&(int(meta.r*255.+.5)&1)!=0)return;
  // Ice in the airstream belongs exclusively to the moving hull.
  // Preserve the original attributes of every other dry fragment.
  if(code/8!=1&&fall.z<=0.&&fall.x<=.01&&chill.x<=0.&&tide.y<=0.)return;
  float depth=metres(texelFetch(depthMap,p,0).r);
  bool far=depth>9000.&&stays(42.,depth)<=0.;
  if(far&&(kind==3||fall.z<=0.||kind==${heatedFloorKind}))return;
  float px=depth*lens.y*2./full.y;
  vec3 P=worldAt((vec2(p)+.5)/full,depth),N=normalOf(outNormal);
  // Most fragments below a high seasonal line need no weather work.
  // Use exactly the same curved datum that later computes the cover.
  if(code/8!=1&&pile.x<=0.&&fall.x<=.01&&chill.x<=0.&&tide.y<=0.&&P.y+fallen(P)<=pile.z)return;
  vec3 site=(toSite*vec4(P,1.)).xyz;
  // Swept lanes, sheltered decks and paved port surfaces retain their
  // exposure, even when seen from orbit.
  if(far&&yard>-.5&&all(lessThan(abs(site.xz-plan.xy-.5*plan.zw),.5*plan.zw)))far=false;
  if(far){
    // Only the snow on the land still shows from here.
    vec3 g=mat3(toSite)*N;
    float share=max(pile.x,pile.y*smoothstep(pile.z,pile.w,P.y+fallen(P)));
    float lies=smoothstep(-.1,.12,deposit[2].x-length(g.xz)/max(g.y,.2))*step(.25,g.y)*smoothstep(.0,.25,share-.125*(1.-share));
    if(lies<=0.)return;
    vec3 base=outBase.rgb*outBase.rgb,tone=mix(deposit[0].rgb*mix(vec3(1.),sqrt(base+.02),.55),deposit[0].rgb,smoothstep(.0,.014,fall.z*share*lies));
    outBase=vec4(sqrt(clamp(mix(base,tone,lies),0.,1.)),mix(outBase.a,deposit[0].a,lies));
    outMeta=vec4(meta.r*(1.-lies),mix(meta.gb,vec2(1.),smoothstep(.2,.95,lies)),float((lies>.6?4:kind)+code/8*8)/255.);
    return;
  }
  vec3 V=normalize(observer[3].xyz-P);
  float distanceM=length(observer[3].xyz-P);
  mat3 turn=mat3(toSite);
  vec3 n=turn*N;
  // 1 is the ship, higher numbers are vehicles that move about on the site.
  int body=code/8;
  bool ship=body==1,rides=body>1;
  // Wild terrain already carries a filtered slope on its continuous surface.
  // Reconstructing a plane from single-pixel depth steps quantizes distant
  // slopes into stripes and exposes every incoming triangle in the snow.
  // A future roof cannot shelter the earlier survey or cut a dry
  // rectangle through its snow. The survey still has its own deck heat.
  roofPresent=commissioned(vec2(p));
  bool wild=yard<-.5&&!ship&&!rides;
  vec3 albedo=outBase.rgb*outBase.rgb;
  float rough=outBase.a,metal=meta.r;

  // Which axes this surface lives in, and whether anything lies above it.
  vec3 gw=N,at=site;mat3 axes=turn;
  int sheet=0;          // 1 ship, 2 parked solid, 3 near, 4 wide
  float skyline=-200.,gap=0.,shade=1.;
  // The heated inlay can still get wet. Keep markings visible even when
  // the elevation sheets omit an enclosed shaft or its moving doors.
  bool deiced=kind==${heatedFloorKind};
  float heat=deiced?1.:0.;
  if(yard>.5&&!ship&&!rides&&n.y>.88&&abs(site.y-chill.w-${deckY})<.24+min(.55,px*.1)){
    float loops=apronHeat(site.xz,px);
    if(loops>=0.){
      heat=loops;
      if(deiced&&heat<1.)kind=1;
      deiced=heat>=1.;
      // Wet worn areas still catch reflections under a clearing sky.
      float stain=.64*smoothed(site.xz*.101+3.)+.36*value(site.xz*.48);
      float moist=heat*smoothstep(.0,.05,fall.z)*smoothstep(.21,.75,stain);
      albedo*=1.-moist*.20;
      rough=mix(rough,max(.24,rough*.64),moist);
    }
  }
  float fineMix=0.,wideMix=0.;
  // The angled screens on moving vehicles have a heated laminate.
  // PortMetal writes .069 for this glass, with one UNORM8 step of
  // tolerance here. Let the water film below and the bonded rim in
  // vehicleFinish remain visible. A .35 dusting otherwise changes the
  // screen from glazing to opaque bodywork at the .30 coverage limit.
  bool heatedScreen=body==${restless}&&kind==2&&n.y>.09&&abs(rough-.069)<.004;
  bool settled=fall.z>0.&&kind!=3&&!deiced&&!heatedScreen;
  bool frosty=roadLoad<0.&&!deiced&&!heatedScreen&&(chill.x>0.||ice>0.);
  if(settled||frosty){
    if(!wild&&roadLoad<0.)gw=face(p,P,N,V);
    if(ship){
      at=(toShip*vec4(P,1.)).xyz;axes=mat3(toShip);
      if(shipSheet.w>.5){
        vec2 uv=(at.xz-shipSheet.xy)/shipSheet.z;
        skyline=fitting(shipHeights,uv*vec2(textureSize(shipHeights,0)),at.y);
        sheet=1;
      }
    }else{
      if(coatSheet.w>.5&&roofPresent){
        vec3 q=(toCoat*vec4(P,1.)).xyz;
        vec2 uv=(q.xz-coatSheet.xy)/coatSheet.z;
        if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
          float h=fitting(coatHeights,uv*vec2(textureSize(coatHeights,0)),q.y);
          if(h>-150.&&q.y>-1.&&q.y>h-1.){at=q;axes=mat3(toCoat);skyline=h;sheet=2;}
          else if(h>-150.&&q.y>-3.){
            // Ground under its wings: flakes drift in from the side, but not far.
            shade=beside(coatHeights,uv*vec2(textureSize(coatHeights,0)),q.y,coatSheet.z/float(textureSize(coatHeights,0).x),false,6.2831853*hash(site.xz),h-q.y);
            shade=smoothstep(.05,.5,shade);
          }
        }
      }
      // A level snow sheet cannot follow wild, sloping ground.
      if(sheet==0&&yard>-.5&&roofPresent){
        // A layer reaches 2.4 m along the view and another 1.6 towards
        // the sun. Include distortion (up to 3.3 texels), filtering and
        // its .6-pixel slope samples before accepting an entire footprint.
        vec3 lensSite=(toSite*observer[3]).xyz;
        lensSite.y-=site.y;
        fineMix=nearSnow(site.xz,lensSite);
        wideMix=wideSnow(site.xz,lensSite);
        if(fineMix>0.&&holdsSnow(nearTiles,site.xz,NEARPIECE,max(5.1,.3+.6*px))){
          ivec2 t=ivec2(floor(site.xz/${sheets.near.texel}));
          sheet=3;skyline=texelFetch(nearHeights,t&${sheets.near.size - 1},0).r;
        }else if(wideMix>0.&&holdsSnow(wideTiles,site.xz,WIDEPIECE,max(6.,2.+.6*px))){
          ivec2 t=ivec2(floor(site.xz/${sheets.wide.texel}));
          sheet=4;skyline=texelFetch(wideHeights,t&${sheets.wide.size - 1},0).r;
        }
      }
    }
  }
  else if(ship){
    // Water runs along the hull and flies with it.
    at=(toShip*vec4(P,1.)).xyz;axes=mat3(toShip);
  }
  vec3 g=axes*gw;
  // Whether something is above depends on the true face, the snow on the form.
  vec3 form=g;
  if(settled&&sheet>0&&sheet<3){
    vec2 dip=sheet==1?textureLod(shipBed,(at.xz-shipSheet.xy)/shipSheet.z,0.).ba:textureLod(coatBed,(at.xz-coatSheet.xy)/coatSheet.z,0.).ba;
    form=normalize(vec3(-dip.x,1.,-dip.y));
  }else if(settled&&!wild&&roadLoad<0.)form=normalize(axes*broad(p,N,px,code));
  // At a rim the sheet also holds the slope of what lies below it.
  form=normalize(mix(g,form,smoothstep(.86,.95,dot(form,g))));
  if(sheet==3&&settled&&skyline>-150.&&at.y-skyline>.14&&g.y>.8){
    // A footing below open ground is not what the snow lies on.
    ivec2 t=ivec2(floor(site.xz/${sheets.near.texel}));
    for(int i=0;i<4;i++){
      ivec2 d=ivec2((i&1)*2-1,(i>>1)*2-1)*40;
      if(texelFetch(nearHeights,(t+d)&${sheets.near.size - 1},0).r<=-150.){skyline=-200.;break;}
    }
  }
  bool blind=sheet>2&&skyline<=-150.;
  gap=skyline>-150.?at.y-skyline:0.;
  // Within a texel a slope climbs by this much.
  float cell=sheet==1?shipSheet.z/float(textureSize(shipHeights,0).x):sheet==2?coatSheet.z/float(textureSize(coatHeights,0).x):.06;
  float slack=.14+(.06+cell)*length(g.xz)/max(g.y,.3);

  // A wide texel can straddle an edge, so it needs more play.
  if(sheet==4)slack=1.2+.6*length(g.xz)/max(g.y,.3);
  bool below=sheet>2&&!blind&&gap<-slack;
  // The ground and low plinths have a thickness of their own, also under a roof.
  bool low=sheet>2&&!rides&&site.y<1.2&&g.y>.3&&gap<.3;
  // One wide texel cannot tell a pipe from the ground beneath it.
  bool vague=sheet==4&&!blind&&abs(gap)>.3+.6*length(g.xz)/max(g.y,.3);
  if(below&&settled){
    float open_=sheet==3?beside(nearHeights,site.xz/${sheets.near.texel},site.y,${sheets.near.texel},true,6.2831853*hash(site.xz),-gap):
      beside(wideHeights,site.xz/${sheets.wide.texel},site.y,${sheets.wide.texel},true,6.2831853*hash(site.xz),-gap);
    // Oblique rays admit drifts along the drip line. A deep wide sheet
    // still needs the overhead shelter test below, even far from the lens.
    shade*=smoothstep(.05,.5,open_);
  }
  float reach=ship?smoothstep(-.7,.05,n.y):rained(site,n)*smoothstep(-.7,-.05,n.y);
  // A dry bay stays dry even when the berth atlas has ended. Do not
  // extrapolate one flat level to another in a stack of streets.
  vec2 ward=vec2(1.,-2000.);
  vec4 walk=vec4(0.);
  vec3 seams=vec3(0.);
  float wetness=ship?chill.z:fall.x;
  float dripEdge=2000.;
  if(!ship&&distanceM<124.){
    bool pavement=!rides&&(kind==1||deiced)&&g.y>.86&&sheet!=2&&
                  ((yard>.5&&settled)||(wetness>.12&&yard>-.5));
    ward=streetWeather(P,pavement,walk,dripEdge);
  }
  ward.x=mix(ward.x,1.,smoothstep(72.,124.,distanceM));
  // Heat and exposure to the sky still govern falling and settled
  // snow. Liquid reaches only the open side of a real shop canopy.
  float rainAccess=ward.x;
  if(walk.z>0.&&wetness>.12)
    apronWater(site.xz,walk,ward.y,dripEdge,distanceM,px,wetness,rainAccess,seams);
  reach*=rainAccess;
  // The wash keeps a ragged band above the water wet, whatever the weather.
  float above=P.y+fallen(P)-tide.x;
  bool washed=!ship&&tide.y>0.&&above<1.4*tide.y;
  bool openGround=wild&&!washed&&!settled&&!frosty;
  if(receiver==63&&openGround)return;
  ${roadWater}
  if((wetness>.01||washed)&&reach>0.){
    float owned=washed?0.:receiver<0?float(-receiver)/127.:min(1.,float(receiver)/63.);
    vec3 plain=albedo,authored=N;
    float finish=rough,pool=0.;
    bool pavedFilm=false;
    if(owned<1.){
      float level=smoothstep(.9,.985,n.y);
      float broad=value(at.xz*.071)*.6+value(at.xz*.23)*.28+value(at.xz*.9)*.12;
      float fine=value(at.xz*3.1+at.y*2.)*.6+value(at.xz*11.)*.4;
      // Open, porous places dry first. Hollows keep their water longest.
      float dry=.55*broad+.45*fine;
      float damp=clamp(wetness*1.75-dry*.75,0.,1.)*reach;
      if(washed)damp=max(damp,1.-smoothstep(.45,1.,above/tide.y+.5*(broad-.5)+.25*(fine-.5)));
      // Water leaves a wall in runs from its top edge, so it is never evenly wet.
      float steep=1.-smoothstep(.35,.8,g.y);
      float across=steep>0.?dot(at.xz,normalize(vec2(-g.z,g.x)+1e-4)):0.;
      float runs=steep>0.?smoothed(vec2(across*1.7,at.y*.11))*.5+smoothed(vec2(across*7.,at.y*.31+3.))*.5:0.;
      // While it rains a closed film runs down.
      damp*=mix(1.,smoothstep(.28,.58,runs),(ship?0.:steep)*.8*(1.-.65*smoothstep(0.,6.,fall.y)));
      // Hulls and walls are painted or sealed. Open ground drinks.
      float porous=ship?0.:smoothstep(mix(.4,.66,steep),mix(.82,.95,steep),rough)*(1.-metal);
      // On paint and metal the film gathers in runs down the slope. They are darker
      // and smoother than the thin film between them, and they dry last.
      float sealed=1.-porous,slide=length(g.xz),run=.5;
      if(sealed>.01&&slide>.05){
        // Lanes keep to the axes of the ship or the site. Lanes across the slope of
        // each pixel would bend into rings on a curved hull.
        vec2 d=abs(g.xz)/slide;
        float turned=smoothstep(.62,.78,d.x),share=smoothstep(.12,.4,slide),along=-at.y+.25*(at.x+at.z)*(1.-slide);
        vec3 trails=vec3(0.);
        if(turned<1.)trails.xy+=rivulets(at.x,along,px,damp)*(1.-turned);
        if(turned>0.)trails.xz+=rivulets(at.z,along,px,damp)*turned;
        float seen=share*(1.-smoothstep(.02,.06,px));
        run=mix(.5,max(trails.x,.4*smoothstep(.35,.75,broad+.3*(fine-.5))),seen);
        damp*=mix(1.,run,sealed*(1.-smoothstep(.5,.95,wetness)));
        // A run is round, so it catches light from the side.
        N=normalize(N+(vec3(trails.y,0.,trails.z)*axes)*.55*seen*sealed*min(1.,damp*2.));
      }
      float grey=dot(albedo,vec3(.3,.6,.1));
      // Water in the pores traps light: darker and a little more saturated.
      vec3 soaked=mix(vec3(grey),albedo,1.18)*mix(vec3(.86),liquid.rgb,porous);
      albedo=mix(albedo,max(soaked,vec3(0.)),damp);
      // Paint and metal carry a film with a sheen, darker for the light it traps.
      albedo*=1.-(.22+.26*run)*damp*sealed*(1.-metal);
      // Rough ground only darkens. It turns to a mirror where water stands.
      float sheen=mix(min(rough,liquid.a*mix(1.5,.35,run)),mix(.62,.36,smoothstep(.35,.75,broad+.3*(fine-.5))),porous);
      // The leaves of a spray share a normal but point every way, so they never
      // mirror the sky together.
      if(kind==3)sheen=max(sheen,.52);
      rough=mix(rough,min(rough,sheen),damp);
      // Between the runs water stands on paint and metal in drops.
      if(sealed>.3&&kind!=3&&px<.012){
        float many=.95*sealed*min(1.,damp*2.5)*(1.-.6*run);
        for(int i=0;i<3;i++){
          float size=i==0?.045:i==1?.029:.017,seen=1.-smoothstep(.1,.26,px/size);
          if(seen<=0.)continue;
          vec4 drop=beads(at+float(i)*3.7,g,size,many);
          if(drop.w<=0.)continue;
          N=normalize(N+(drop.xyz*axes)*.85*seen);
          rough=mix(rough,.04,seen);
          // Each is a small lens: dark at its rim, bright in the middle.
          albedo*=mix(1.,.62+.5*drop.w,seen*(1.-metal));
        }
      }
      // Water runs down walls in threads.
      if(level<.5&&fall.y>0.){
        float lane=across*23.+1.3*(smoothed(vec2(across*3.,at.y*.9))-.5);
        float thread=smoothstep(.56,.72,value(vec2(lane,at.y*.35+fall.w*1.3)))*smoothstep(.02,.004,px);
        rough=mix(rough,.05,thread*damp*.8);
        // A bead of water bends the light to both sides.
        vec3 side=normalize(vec3(-g.z,0.,g.x)+1e-5);
        N=normalize(N+(side*axes)*(value(vec2(lane+.35,at.y*.35+fall.w*1.3))-value(vec2(lane-.35,at.y*.35+fall.w*1.3)))*1.1*thread*damp);
      }
      if(!ship&&(kind==1||deiced)){
        // Low places fill first, with a shore as uneven as the ground.
        float low=1.-(smoothed(at.xz*.083)*.5+smoothed(at.xz*.31+5.)*.3+smoothed(at.xz*1.3)*.13+fine*.07);
        // Soil and grass drink, and only their hollows stand in water.
        vec2 plot=(site.xz-plan.xy)/plan.zw;
        bool built=all(greaterThan(plot,vec2(0.)))&&all(lessThan(plot,vec2(1.)))&&textureLod(roof,plot,0.).r>-40.;
        float fill=mix(.95,built?.565:.69,smoothstep(.12,.95,wetness));
        pool=smoothstep(fill,fill+.045,low)*level*reach*step(.05,wetness)*(1.-owned);
        if(owned==0.){
${wetFinish}          pavedFilm=paving;
        }
      }
    }
    if(owned>0.){
      if(receiver<0){
        // A waxy leaf sheds fresh drops faster than soil. Keep its own
        // normal, the exposure to rain above it and its broad highlight.
        float up=clamp(.25+.75*n.y,0.,1.);
        float drops=reach*(.58*fall.x+.42*smoothstep(0.,5.,fall.y))*(.72+.28*up);
        plain*=mix(vec3(1.),vec3(.59,.65,.58),drops);
        float wax=clamp(.625-.085*up+.16*(finish-.58),.54,.625);
        finish=mix(finish,wax,drops);
      }else if(receiver>63){
        // Only resolved standing water gets a level normal and rings.
        pool=float(receiver-63)/63.*reach*smoothstep(.67,.98,n.y);
      }
      albedo=mix(albedo,plain,owned);
      rough=mix(rough,finish,owned);
      N=owned>=1.?authored:normalize(mix(N,authored,owned));
      if(receiver==-127&&openGround){
        outBase=vec4(sqrt(max(albedo,vec3(0.))),rough);
        return;
      }
    }
    if(pool>0.){
      // Wind keeps open water from being a perfect mirror.
      vec2 w=at.xz*3.1+fall.w*vec2(.9,.5);
      float near=1.-smoothstep(.02,.12,px);
      vec3 flat_=normalize(vec3((smoothed(w)-.5)*.05*near,1.,(smoothed(w+37.)-.5)*.05*near));
      float film=.05;
      if(fall.y>0.){
        // The widest splash has a radius of .52 cells. Fine impacts
        // leave first, keeping their share of specular roughness.
        float hit=clamp(fall.y/14.,.08,1.);
        vec3 drops=vec3(stays(1.04/2.6,distanceM),stays(1.04/3.7,distanceM),stays(1.04/4.8,distanceM));
        if(drops.x>0.){
          vec2 r=rings(site.xz,fall.w,hit,drops);
          flat_=normalize(flat_+vec3(-r.x*.16,0.,-r.y*.16));
        }
        film+=.016*sqrt(hit)*max(0.,1.-dot(drops,drops)/3.);
      }
      N=pavedFilm?normalize(mix(N,flat_*turn,pool)):normalize(normalize(mix(n,flat_,pool))*turn);
      rough=mix(rough,film,pool);
      albedo*=mix(1.,.62,pool);
    }
  }

  Snow o;o.cover=0.;o.sun=1.;o.ao=1.;o.deep=0.;o.crust=0.;o.n=g;o.at=at.xz;
  float share=ship?chill.y/max(fall.z,.001):max(pile.x,pile.y*smoothstep(pile.z,pile.w,P.y+fallen(P)));
  share*=shade*ward.x;
  ${roadPowder}
  if(settled&&share>.02){
    vec3 v=axes*V,l=axes*sunward;
    bool groundOnly=(sheet==0||(below||vague)&&!low)&&!ship;
    bool fringe=sheet>=3&&wideMix<1.;
    Snow background=o;
    if(groundOnly||fringe){
      // Too far for a sheet, or not laid out yet: the same rules, without depth.
      float bare=!wild&&site.y<1.8?lanes(site.xz,yard).x:0.;
      vec4 grit=grainAt(at.xz,px);
      // Past the scale of the clods a pixel covers several kinds of ground.
      float spread_=smoothstep(.08,1.4,px);
      float slope=spread_>=1.?deposit[2].x:mix(limit(at.xz),deposit[2].x,spread_);
      float edge=.11+.13*spread_;
      float hold=smoothstep(-edge,edge,slope-length(form.xz)/max(form.y,.2)+.1*(grit.b-.5));
      o.cover=hold*(1.-.93*bare)*smoothstep(.16,.34,g.y)*smoothstep(.0,.25,share-.25*(1.-share)*grit.b);
      o.deep=fall.z*share*hold;o.n=form;
      if(wild){
        // A fraction of a thin seasonal pack leaves rock and tussocks
        // exposed. Break up the snow line with broad, world-fixed banks.
        float bank=mix(smoothed(at.xz*.021),smoothed(at.xz*.057+5.),.35);
        float relief=.047+.079*bank+.09*(1.-clamp(form.y,0.,1.));
        o.cover*=smoothstep(.001,relief,o.deep);
        // Join the orbital snow line before the detailed pass ends.
        if(depth>4500.){
          float high=smoothstep(4500.,9000.,depth);
          float lies=smoothstep(-.1,.12,slope-length(g.xz)/max(g.y,.2))*step(.25,g.y)*smoothstep(.0,.25,share-.125*(1.-share));
          o.cover=mix(o.cover,lies,high);
          o.deep=mix(o.deep,fall.z*share*lies,high);
        }
      }
      if(fringe&&!groundOnly){
        Snow blank=background;
        background=o;
        o=blank;
      }
    }
    if(!groundOnly){
    if(g.y>.3&&!rides&&(abs(gap)<=slack||blind||low)){
      vec2 lean=-form.xz/max(form.y,.25);
      const vec4 TOP=vec4(1.,0.,0.,0.);vec4 pick=low?vec4(0.,0.,0.,1.):TOP;
      if(sheet==1)layer(shipBed,TOP,hangOn(shipBed,(at.xz-shipSheet.xy)/shipSheet.z,.6/shipSheet.z,lean),share,shipSheet.xy,shipSheet.z,at,form,v,l,px,most*share,o);
      else if(sheet==2)layer(coatBed,TOP,hangOn(coatBed,(at.xz-coatSheet.xy)/coatSheet.z,.6/coatSheet.z,lean),1.,coatSheet.xy,coatSheet.z,at,form,v,l,px,most,o);
      else{
        // Resolve both resolutions only in the narrow transition band.
        Snow fine=o;
        if(sheet==3)layer(nearBed,pick,hangOver(nearHeights,at.xz,${sheets.near.texel},lean),share,vec2(0.),NEAR,at,form,v,l,px,most*share,fine);
        if(sheet==4||(fineMix<1.&&holdsSnow(wideTiles,site.xz,WIDEPIECE,max(6.,2.+.6*px)))){
          layer(wideBed,pick,hangOver(wideHeights,at.xz,${sheets.wide.texel},lean),share,vec2(0.),WIDE,at,form,v,l,px,most,o);
          if(sheet==3)o=mergeSnow(o,fine,fineMix);
        }else o=fine;
        if(blind)o.cover*=smoothstep(.2,.7,open(site+n*.3));
      }
    }else if(g.y>.3&&(gap>slack||rides)){
      // Small parts that the sheet does not know. What drives about on the
      // site has no axes here, so its dusting carries no pattern.
      bool plain=rides||sheet==3;
      vec4 grit=plain?vec4(0.,0.,.5,0.):grainAt(at.xz,px);
      float lie=smoothstep(-.1,.12,limit(at.xz)-length(g.xz)/max(g.y,.2)+.1*(grit.b-.5));
      o.deep=.5*most/${bankLimit.toFixed(1)}*lie*share;
      o.cover=lie*(plain?.35:smoothstep(.2,.5,grit.b+share*.4));
      o.n=normalize(g-vec3(grit.r,0.,grit.g)*.25);
    }else if(g.y<=.3&&sheet==3){
      // The foot of a wall behind a bank.
      vec2 away=normalize(g.xz+1e-5)*${sheets.near.texel},q=at.xz+away*3.;
      float foot=texelFetch(nearHeights,ivec2(floor(q/${sheets.near.texel}))&${sheets.near.size - 1},0).r;
      if(foot<-150.||foot>1.2&&at.y<1.2)foot=0.;
      vec4 pick=at.y<1.2?vec4(0.,0.,0.,1.):vec4(1.,0.,0.,0.);
      // Two texels of the sheet can still lie in the wall itself.
      float s=dot(textureLod(nearBed,(q-away*.5)/NEAR,0.)+textureLod(nearBed,(q+away*.5)/NEAR,0.)+textureLod(nearBed,(q+away*1.5)/NEAR,0.),pick)/3.;
      vec4 grit=grainAt(vec2(at.x+at.z,at.y),px);
      float over=foot+s-at.y+.03*(grit.b-.5);
      if(foot<at.y+.2&&over>-.2){
        o.cover=smoothstep(-.012-px,.012+px,over);o.deep=max(0.,over);
        o.n=normalize(vec3(g.xz*.75,1.).xzy);o.ao=.8;
      }
    }
    if(g.y<=.3&&g.y>-.2&&sheet>2&&o.cover<=0.&&!rides){
      // Snow on a roof grows out over its rim and hangs down in a thick lip.
      vec2 out_=normalize(g.xz+1e-5);
      float t_=sheet==3?${sheets.near.texel}:${sheets.wide.texel.toFixed(1)},wide_=sheet==3?NEAR:WIDE;
      vec2 in_=at.xz-out_*max(.22,1.6*t_);
      ivec2 c=ivec2(floor(in_/t_));
      float top=sheet==3?texelFetch(nearHeights,c&${sheets.near.size - 1},0).r:texelFetch(wideHeights,c&${sheets.wide.size - 1},0).r;
      float down=top-at.y;
      if(down>-.05&&down<1.2&&top>1.2){
        float s=sheet==3?textureLod(nearBed,in_/wide_,0.).r:textureLod(wideBed,in_/wide_,0.).r;
        float side=dot(at.xz,vec2(-out_.y,out_.x));
        float hang=min(.8,s*1.5)*(.35+.9*smoothed(vec2(side*.7,top))+.5*smoothed(vec2(side*2.9,top+7.)));
        vec4 grit=grainAt(vec2(side,at.y),px);
        float over=hang-down+.03*(grit.b-.5);
        o.cover=smoothstep(-.01-px,.01+px,over)*smoothstep(.02,.06,s);
        o.deep=max(0.,over);o.at=vec2(side,at.y);
        // Round from the top to the underside, which sees no sky.
        float u=clamp(down/max(hang,.02),0.,1.);
        o.n=normalize(vec3(out_.x,.9-1.5*u,out_.y)+vec3(grit.r,0.,grit.g)*.2);
        o.ao=o.cover>.5?1.-.45*u*u:mix(1.,.55,smoothstep(-.3,.0,over)*smoothstep(.05,.2,s));
      }
    }
    if(fringe)o=mergeSnow(background,o,wideMix);
    }
  }
  // At a covered deck the sheet may resolve a rim or a lower layer before
  // it resolves the roof. Apply shelter once to every static fallback too.
  // Fitted coats have their own exposure. Roving bodies are not in the roof.
  if(o.cover>0.&&!wild&&!ship&&!rides&&sheet!=2){
    float exposed=(1.-heat)*smoothstep(.1,.8,open(site+n*.3));
    o.cover*=exposed;
    o.deep*=exposed;
    o.ao=mix(1.,o.ao,exposed);
    o.sun=mix(1.,o.sun,exposed);
    if(yard>.5&&walk.z>0.&&o.cover>0.)
      trackedSnow(o,heat,walk,ward.y,site.xz,distanceM,px);
  }
  if(o.cover>0.){
    vec3 tone=mix(deposit[0].rgb,deposit[1].rgb,o.crust*.8);
    float banks=stays(8.1,distanceM),grains=stays(1.3,distanceM);
    if(roadLoad<0.&&banks>0.)tone*=1.+.13*banks*(smoothed(o.at*.37)-.5)+.07*grains*(smoothed(o.at*2.3)-.5);
    // Keep wind relief visible from a ship on the exposed upper apron
    // and around a port where deep drifts hand off to this surface.
    float relief=sheet==0?1.:sheet>=3?1.-wideMix:0.;
    if((yard>.5||wild)&&!ship&&!rides&&relief>0.&&g.y>.7&&deposit[2].w>0.){
      float amount=deposit[2].w*relief*smoothstep(.02,.16,o.deep)*smoothstep(.7,.95,g.y);
      vec3 bank=windRelief(site.xz,distanceM)*amount;
      o.n=normalize(o.n-vec3(bank.x,0.,bank.y));
      tone*=1.+.14*bank.z;
      o.ao*=1.+min(0.,.31*bank.z);
    }
    // The last centimetre lets the ground through.
    tone=mix(tone*mix(vec3(1.),sqrt(albedo+.02),.55),tone,smoothstep(.0,.014,o.deep));
    N=normalize(mix(axes*N,o.n,o.cover)*axes);
    albedo=mix(albedo,tone,o.cover);
    rough=mix(rough,deposit[0].a*(1.-.2*o.crust),o.cover);
    metal*=1.-o.cover;
    if(o.cover>.6)kind=4;else if(kind==2&&o.cover>.3)kind=1;
    // Single crystals turn a facet to the lens.
    if(roadLoad<0.&&deposit[1].a>0.&&px<.006){
      vec4 facet=textureLod(snowGrain,o.at/.31,0.);
      float lit=step(1.-deposit[1].a,facet.a)*(1.-smoothstep(.002,.006,px))*o.cover;
      rough=mix(rough,.16,lit);
      N=normalize(N+lit*.5*((facet.xyz*2.-1.)*axes));
    }
  }
  outMeta.g=mix(meta.g,1.,smoothstep(.2,.95,o.cover))*o.sun;
  // Seams under a full cover must not shade it.
  outMeta.b=mix(meta.b,1.,smoothstep(.2,.95,o.cover))*o.ao;

  // Hoar frost is a skin of fine needles, not a layer. It dulls gloss and pales
  // dark metal, most along seams and rims that cool first. Snow hides it.
  if(!ship&&frosty&&chill.x>0.&&kind!=3&&sheet!=4&&!(sheet==3&&gap>slack)){
    vec2 q=facePlane(at,g);
    float lod=log2(max(1.,px*1024./.5));
    vec4 fern=textureLod(frostFern,q/.5,lod);
    // A second reading, far larger and turned, breaks up the tile.
    vec2 far_=vec2(.6*q.x-.8*q.y,.8*q.x+.6*q.y)/3.7;
    float zone=textureLod(frostFern,far_,max(2.,log2(max(1.,px*1024./3.7)))).a*.4+.6*value(q*.9+7.);
    float rim=smoothstep(.08,.5,1.-meta.b);
    // It starts at edges and seams and creeps inwards as the cold lasts.
    float grown=(1.-heat)*chill.x*(.45+.75*rim+.35*zone+.15*max(0.,g.y));
    // Close by one sees single needles, from further off only how dense they are.
    float close=1.-smoothstep(.0012,.005,px);
    float there=mix(smoothstep(.15,1.,grown),smoothstep(-.25,.25,grown-2.4*(1.-fern.a)),close);
    float k=(1.-o.cover)*mix(there*.22,.06*grown+there*(.06+.6*fern.b),close);
    albedo=mix(albedo,vec3(.70,.755,.79),k);
    // Needles are clear ice with white ridges: dull, with a broken shine.
    rough=mix(rough,mix(.6,mix(.34,.7,fern.b),close),min(1.,there*.8)*(1.-o.cover));
    if(px<.009){
      vec2 tilt=(fern.rg*2.-1.)*.55*there*(1.-o.cover)*close;
      vec3 w=abs(g),bump=w.x>w.y&&w.x>w.z?vec3(0.,tilt.y,tilt.x):w.y>w.z?vec3(tilt.x,0.,tilt.y):vec3(tilt,0.);
      N=normalize(N-bump*axes);
    }
    metal*=1.-.8*k;
  }
  if(ship&&ice>0.&&meta.g>0.){
    // In flight, drops freeze where the air meets the hull head on.
    vec3 ln=normalize(axes*N);
    float head_=pow(max(0.,dot(g,stream.xyz)),2.2);
    float rim=smoothstep(.06,.5,1.-meta.b);
    float grown=clamp(ice*110.,0.,1.6);
    // Feathers point into the wind, so their grain is drawn out along it.
    vec3 a=normalize(stream.xyz+1e-4),b=normalize(cross(g,a)+1e-4);
    vec2 q=vec2(dot(at,a)*mix(.8,2.4,head_),dot(at,b)*2.4);
    vec4 grit=grainAt(q,px*2.4);
    float close=1.-smoothstep(.004,.04,px);
    float body=grown*(1.35*head_+.42*rim)-.30-.55*mix(.5,1.-grit.b,close);
    float crust=smoothstep(-.03-px,.10+px,body);
    // Around it a glaze that is seen by its gloss alone.
    float glaze=clamp(grown*(.55*head_+.35*rim+.22),0.,1.)*(1.-crust);
    float hoar=grown*.10*mix(.5,smoothstep(.45,.75,grit.b),close)*(1.-crust);
    albedo=mix(albedo*(1.-.12*glaze),vec3(.62,.68,.72),hoar);
    rough=mix(rough,.10+.25*grit.b,glaze*.7);
    albedo=mix(albedo,vec3(.70,.76,.80)*(.72+.42*grit.b),crust);
    rough=mix(rough,.52,crust);metal*=1.-crust;
    ln=normalize(ln-(a*grit.r+b*grit.g)*(.12*glaze+.45*crust)*close);
    N=normalize(ln*axes);
  }
  outMeta.r=metal;
  outMeta.a=float(kind+body*8)/255.;
  outBase=vec4(sqrt(clamp(albedo,0.,1.)),clamp(rough,.02,1.));
  vec2 oct=clamp(octEncode(N)*.5+.5,0.,1.)*65535.;
  vec2 hi=floor(oct/256.),lo=oct-hi*256.;
  outNormal=vec4(hi,floor(lo))/255.;
}`
