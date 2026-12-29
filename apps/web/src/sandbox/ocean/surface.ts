import { detailGLSL } from '../view/detail.ts'
import { surfaceOutputs } from '../light/glsl'
import { curve } from '../land/curve'
import { airflowGLSL } from '../particles/airflow'
import { footing } from '../land/footing'
import { rimWidth } from '../land/morph'
import { bathymetrySource } from './bathymetry'
import { openWater } from './coast.ts'
import { iceGLSL, iceLook } from './ice'
import { lakeCount, lakeEdge } from './lake'
import { heightRange, patches, slopeRange } from './cascades'
import { patternSize } from './pattern'
import { span } from './wash'
import { swellCount, tileSize } from './waves'
import { sheet, patchLift } from './sheet.ts'

// The sea as the light pipeline sees it. This shader decides shape, colour and
// foam, and hands them over. It never lights itself.

export { sheet }
// From one vertex, take a radial step to the next ring and one segment
// along that ring. Even the diagonally opposite neighbour is this close.
const ratio = Math.exp(Math.log1p(sheet.reach / sheet.inner) / sheet.rings)
const neighbour = Math.ceil(1000 * (ratio - 1 + ratio * 2 * Math.sin(Math.PI / sheet.segments))) / 1000

const shared = `
precision highp float;
precision highp int;
uniform vec4 swells[${swellCount}];
uniform vec4 seaState;     // seconds, frame number, wind m/s, 1 while exhaust has marked the water
uniform vec3 washOrigin;   // of this place in the map of those marks, 1/metres
uniform vec4 stir;         // exhaust on the water now: middle, radius, strength
uniform sampler2D washMap; // pressure of the exhaust, foam it left
uniform vec2 airflow;
uniform vec4 impact;
uniform vec2 contactPoint;
uniform float roller;      // m, swell from far storms on an open coast
uniform vec4 surf;         // period s, height m, gravity, seconds foam lasts
uniform vec4 patchAt[3];
uniform sampler2D long_,middle_,fine_;
uniform highp sampler2D coast;
${bathymetrySource}
${footing}
uniform float seaLevel;    // height of the still water on the site, metres
uniform vec4 contactBand;  // full survey origin, full/visible width (zero if absent), contact weight
// Depth to the ground as it is drawn. The survey behind it is coarser, and its
// shore would lie metres away from the one that is seen.
float shoreDepth(vec2 at){
  vec2 p=at+shoreOrigin;
  if(shelfBox.w==0.)return 100.;
  // The atlas extends beyond the shelf. When both run out the seabed
  // rests at the zero-height datum in open water.
  float base=seaLevel>0.?seaLevel:100.,share=0.;
  if(edgeDistance(p,shelfBox)>0.){
    float rim=edgeDistance(p,shallowsBox);
    bool close=shallowsBox.w>0.&&rim>0.;
    float detail=close?depthHere(shallowsTexture,shallowsSampler,p,shallowsBox):0.;
    // A new survey can arrive before its supporting tiles. Use the
    // ground mesh's actual feather only when both origins agree.
    if(close&&contactBand.z>0.&&all(equal(shallowsBox.xy,contactBand.xy))){
      share=contactBand.w*smoothstep(0.,${rimWidth},.5-(.5-rim)*contactBand.z);
      base=detail;
    }else{
      base=depthHere(shelfTexture,shelfSampler,p,shelfBox);
      if(close)base=mix(base,detail,smoothstep(0.,.09,rim));
      if(base>30.||(close&&rim>.045))return base;
    }
  }
  if(share>=1.)return base;
  return mix(seaLevel-drawnGround(p,seaLevel-base),base,share);
}
varying vec3 location;
varying vec3 worldPoint;
varying vec4 blow;
uniform vec4 ice;          // share of the surface under ice, its growth per metre, thickness in metres
float iced(vec2 chart){return clamp(ice.x+dot(chart,ice.yz),0.,1.);}
float saturate(float x){return clamp(x,0.,1.);}
float hash(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float value(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float front(vec2 p,float age){
  vec2 d=p-contactPoint-airflow*(.054*age);
  float radius=length(d);
  float bend=sin(dot(d,vec2(.21,.37))+.13*age)+.48*sin(dot(d,vec2(.57,-.28))-.39*age);
  return radius-3.1-6.7*age+bend*(.43+.137*age);
}
float wake(vec2 p,float age){
  return exp(-abs(front(p,age))*.35)*smoothstep(0.,.21,age)*exp(-age*.39);
}
// Turned and shifted copies on a triangular lattice, so a patch never repeats.
vec4 copyOf(texture2D waveTex,sampler waveFilter,vec2 d,vec2 cell,vec2 dx,vec2 dy,float lod,float anis){
  vec3 h=fract(mod(cell.xyx,4093.)*vec3(.1031,.1939,.1271));
  h+=dot(h,h.yzx+27.87);
  vec3 r=fract((h.xxy+h.yxx)*h.zyx);
  vec2 t=normalize(vec2(1.,(r.z-.5)*.7));
  mat2 turn=mat2(t.x,t.y,-t.y,t.x);
  vec2 uv=turn*vec2(d.x+.5*d.y,.8660254*d.y)+r.xy;
  vec4 s=vec4(0.);
  if(anis<1.)s=textureLod(sampler2D(waveTex,waveFilter),uv,lod);
  if(anis>0.)s=mix(s,textureGrad(sampler2D(waveTex,waveFilter),uv,turn*dx,turn*dy),anis);
  s.rgb-=.5019607843;
  s.rg=s.rg*turn;
  return s;
}
// Slope east and south, height in metres, foam.
vec4 patchwork(texture2D waveTex,sampler waveFilter,int i,float metres,vec2 p,vec2 dx,vec2 dy,vec2 footprint){
  // The jitter of the temporal filter averages what this keeps too sharp.
  vec2 uv=p/metres;dx*=.55/metres;dy*=.55/metres;
  vec2 skew=vec2(uv.x-.577350269*uv.y,1.154700538*uv.y)+patchAt[i].xy;
  vec2 f=fract(skew),cell=floor(skew)+patchAt[i].zw;
  float top=step(1.,f.x+f.y);
  vec3 w=vec3(abs(1.-f.x-f.y),mix(f,1.-f.yx,top));
  // All three turns preserve the lengths of the footprint axes.
  // The mesh requests the original gradients for solver displacement.
  float lod=footprint.x,anis=footprint.y;
  w*=w;
  vec4 a=copyOf(waveTex,waveFilter,f-top,cell+top,dx,dy,lod,anis),
    b=copyOf(waveTex,waveFilter,f-vec2(1.,0.),cell+vec2(1.,0.),dx,dy,lod,anis),
    c=copyOf(waveTex,waveFilter,f-vec2(0.,1.),cell+vec2(0.,1.),dx,dy,lod,anis);
  vec3 sum=(w.x*a.rgb+w.y*b.rgb+w.z*c.rgb)*inversesqrt(dot(w,w));
  float foam=(w.x*a.a+w.y*b.a+w.z*c.a)/(w.x+w.y+w.z);
  return vec4(sum.rg*${(slopeRange * 255) / 127},sum.b*metres*${(heightRange * 255) / 127},foam);
}
// Swell travels in groups. Beyond the reach of the ship each wave swells and
// fades over some hundred metres, so the fixed set never shows its pattern.
vec2 groups(vec2 p){
  vec2 q=(p+shoreOrigin)*.0037;
  return 6.2831853*vec2(value(q)+.5*value(q*2.3+7.),value(q+31.)+.5*value(q*2.3+53.));
}
// The solver folds the chart origin and elapsed time into w.w. Both the
// mesh and each reflected slope must keep that phase. A bend scaled by
// distance from the ship would drag crests along with a passing ship.
float crestPhase(vec4 w,vec2 p){return dot(w.xy,p)+w.w;}
// Far off most of them give way to the wind sea, which holds waves of every
// length: a few long trains, seen at a flat angle, always end up as a weave.
float grouped(vec2 g,int i,float far){float a=float(i)*2.4;return (1.-.72*far)*(1.+.85*far*sin(1.6*(g.x*cos(a)+g.y*sin(a))+a));}
// Marks of exhaust. Their map has cells of a metre, so its outlines are bent and
// frayed here by more than that, and no footprint stays a circle.
vec2 marks(vec2 p){
  float far=length(p);
  if(seaState.w<=0.||far>${(span * 0.45).toFixed(1)})return vec2(0.);
  vec2 c=p+shoreOrigin,q=c*.21+seaState.x*vec2(.05,-.04);
  vec2 bend=5.*(vec2(value(q),value(q+31.))-.5)+2.6*(vec2(value(c*.83),value(c*.83+17.))-.5);
  bend*=smoothstep(0.,6.,far);
  // Old foam thins slowly at first, and is gone after about three lives.
  return pow(textureLod(washMap,(washOrigin.xy+p+bend)*washOrigin.z+.5,0.).rg,vec2(1.,.6))*(1.-smoothstep(${(span * 0.38).toFixed(1)},${(span * 0.45).toFixed(1)},far));
}
// Rings that run out from under the exhaust at the speed of real waves of their
// length. Lumps in the water bend them and gaps break them. Height and slope.
vec3 rings_(vec2 p){
  vec2 d=p-stir.xy;
  float r=length(d);
  if(stir.w<.01||r>14.*stir.z+30.)return vec3(0.);
  vec2 c=p+shoreOrigin;
  float bend=2.4*(value(c*.17)-.5)+1.1*(value(c*.47+9.)-.5),out_=r+bend,t=seaState.x;
  float near=smoothstep(.5*stir.z,1.6*stir.z,out_)*stir.w;
  vec3 sum=vec3(0.);
  for(int i=0;i<3;i++){
    float k=i==0?.95:i==1?1.73:3.1;
    float a=near*exp(-max(0.,out_-stir.z)*(.016+.013*k))*smoothstep(.12,.55,value(c*(.13+.09*float(i))+float(i)*19.-d/max(r,.1)*t*.35))*.42/k;
    float w=k*out_-mod(sqrt(surf.z*k)*t,6.2831853)+2.2*float(i);
    sum+=a*vec3(sin(w),k*cos(w)*d/max(r,.1));
  }
  return sum;
}
uniform vec4 lake[${lakeCount}];    // crater lakes: middle and radius on the chart, 1 if there is one
float inLake(vec2 chart,int i){
  if(lake[i].w==0.)return 0.;
  return 1.-smoothstep(lake[i].z-${lakeEdge.toFixed(1)},lake[i].z,distance(chart,lake[i].xy));
}
// Share of the swell that is here. None gets into a crater, but around the ship
// the water stays where the solver has it.
float swayed(vec2 p,float lakeShare){
  return 1.-.94*lakeShare*smoothstep(14.,70.,length(p));
}
struct Shore{float seconds;vec2 toward;float fetch_,tall;};
float bilinear(vec4 corners,vec2 f){
  return mix(mix(corners.x,corners.y,f.x),mix(corners.z,corners.w,f.x),f.y);
}
Shore shoreAt(vec2 at,float sway){
  vec2 p=at+shoreOrigin;
  if(shelfBox.w==0.)return Shore(1e4,vec2(0.),1e6,surf.y);
  float rim=edgeDistance(p,shelfBox);
  if(rim<=0.)return Shore(1e4,vec2(0.),${openWater}.,0.);
  float n=shelfBox.w;
  vec2 a=clamp((p-shelfBox.xy)*shelfBox.z,0.,.999999)*4096.;
  vec2 x=fetchBed(shelfTexture,shelfSampler,axisCell(floor(a.x),n)).xy,z=fetchBed(shelfTexture,shelfSampler,axisCell(floor(a.y),n)).zw;
  vec2 g=min(vec2(n-1.0001),mix(vec2(x.x,z.x),vec2(x.y,z.y),fract(a)));
  ivec2 i=ivec2(floor(g));vec2 f=fract(g);
  // Each corner packs metres of fetch and fractional exposure in one float.
  // Split them before interpolation, and read each corner just once.
  vec4 nw=texelFetch(coast,i,0),ne=texelFetch(coast,i+ivec2(1,0),0);
  vec4 sw=texelFetch(coast,i+ivec2(0,1),0),se=texelFetch(coast,i+ivec2(1),0);
  vec4 corners=vec4(nw.w,ne.w,sw.w,se.w);
  vec3 c=mix(mix(nw.xyz,ne.xyz,f.x),mix(sw.xyz,se.xyz,f.x),f.y);
  float reach=bilinear(floor(corners),f),open=bilinear(fract(corners),f);
  // Waves of the wind here and swell from far away arrive as one surf.
  // Wind waves continue past the last surveyed cell. Release the
  // shelter of the coast and its measured breakers together. Keep the
  // measured travel time until the last crest has no amplitude.
  float measured=smoothstep(0.,.04,rim);
  float tall=sway*length(vec2(surf.y*min(1.,.18+sqrt(reach/9000.)),roller*open));
  return Shore(c.x,c.yz*measured,mix(${openWater}.,reach,measured),tall*measured);
}
// Length of the longest wave this wind has raised over this fetch
// (JONSWAP, Hasselmann et al. 1973).
float grown(float fetch_){
  float wind=max(1.,seaState.z);
  float w=22.*pow(surf.z*surf.z/(wind*max(8.,fetch_)),.333333);
  w=max(w,.87*surf.z/wind);
  return 6.2831853*surf.z/(w*w);
}
// Waves running up a beach. x: height, y: its change per second of travel,
// z: foam, w: sheet of water sliding up and down the sand.
vec4 breaker(vec2 at,Shore s,float depth){
  vec2 p=at+shoreOrigin;
  float beat=(seaState.x+s.seconds)/surf.x+.9*value(p*.013)+.35*value(p*.041);
  float n=floor(beat),a=beat-n-.5;
  float strength=.42+.62*value(p*.019+n*vec2(17.3,9.1));
  float most=max(surf.y,s.tall),tall=s.tall*strength;
  // It rises as the bed slows it, until it is too tall for its depth.
  float risen=tall*clamp(pow(2.*most/max(.02,depth),.25),1.,1.5);
  float high=min(risen,.78*max(0.,depth));
  // No crest breaks along its whole length at once.
  float broken=smoothstep(.62,.95,(risen*1.28+.3*tall*(value(p*.11+n*5.3)-.5))/max(.02,depth));
  // Fades into the open sea, where the other waves take over.
  float zone=1.-smoothstep(5.,14.,depth/max(.05,most));
  float ahead=mix(10.,46.,smoothstep(.2,.8,tall/max(.02,depth))),behind=mix(9.,6.,broken);
  float ends=smoothstep(.5,.3,abs(a));
  float w=(a<0.?exp(a*ahead):exp(-a*behind))*ends;
  float slope=(a<0.?ahead:-behind)*w/surf.x;
  float foam=broken*(a<0.?exp(a*mix(70.,24.,broken)):exp(-a*surf.x/surf.w))*strength;
  // A wave of a finger's height only wets the shore, it does not turn white.
  // The front of a tall one is a wall of froth, that thins to lace behind it.
  foam+=.75*broken*(a<0.?exp(a*24.):exp(-a*13.))*ends*smoothstep(.2,.6,tall);
  foam*=smoothstep(.06,.34,tall);
  float x=saturate(a*2.);
  float sheet=a<0.?0.:tall*1.5*4.*x*(1.-x)*sqrt(1.-x)*exp(-max(0.,depth)/max(.02,tall*.7));
  return vec4(high*w*zone,high*slope*zone,foam*zone,sheet);
}
`

export const vertexSource =
  shared +
  airflowGLSL +
  curve +
  `
attribute vec3 position;
uniform mat4 worldViewProjection,world;
// Above the highest possible contact there is no reason to carry a
// flat patch of wind sea along under the ship. The solver's support is
// at most 15 m and the 16 amplitudes sum to at most twice surf.y.
// Leave another metre of room and keep the contact surface when latched.
float clearOfHull(){
  float reach=16.+2.*surf.y;
  return impact.y>0.?0.:smoothstep(reach,reach+40.,impact.w);
}
// A vertex outside the picture may still hold up a visible triangle.
// Only skip the waves if the whole neighbourhood, including all possible
// displaced positions, lies beyond a single clip plane.
bool outOfView(vec2 p,float r){
  float side=(r+${sheet.inner}.)*${neighbour},inner=max(0.,r-side);
  // surf.y = twice the root sum of squared amplitudes. Sixteen swells
  // together reach at most 2.02 times that after grouping. The curl has
  // another factor .59*k, where k*gap < 3.14, and ends at 86 metres.
  float gap=inner*.031+.22;
  float width_=side+(inner<86.?4.*surf.y/gap:0.);
  // Both the breaking crest and its sheet lift by at most 1.56 times
  // (surf.y+roller). Allow the wash, jet rings and impact as well.
  float lift=1.+6.*surf.y+4.*abs(roller)+abs(stir.w)+abs(impact.y);
  if(gap<30.)lift+=${patchLift}.*(r+side>14.?1.:clearOfHull());
  vec4 centre=vec4(p.x,0.,p.y,1.);
  vec2 span=abs((world*centre).xz)+(abs(world[0].xz)+abs(world[2].xz))*width_+abs(world[1].xz)*lift;
  lift+=BEND*dot(span,span);
  vec4 c=worldViewProjection*centre;
  vec4 pad=(abs(worldViewProjection[0])+abs(worldViewProjection[2]))*width_+abs(worldViewProjection[1])*lift;
  if(!any(greaterThan(abs(c.xy),vec2(c.w+pad.w)+pad.xy)))return false;
  gl_Position=c;
  location=worldPoint=vec3(0.);
  blow=vec4(0.);
  return true;
}
void main(){
  vec2 plane=position.xz;
  float t=seaState.x,r=length(plane),gap=r*.031+.22;
  if(outOfView(plane,r))return;
  float y=0.;
  vec2 curl=vec2(0.);
  float mineral=0.;
  for(int i=0;i<${lakeCount};i++)mineral=max(mineral,inLake(plane+shoreOrigin,i));
  float far=smoothstep(60.,420.,r),sway=swayed(plane,mineral);
  vec2 set=groups(plane);
  for(int i=0;i<${swellCount};i++){
    vec4 w=swells[i];
    float k=length(w.xy);
    float fade=1.-smoothstep(1.7,3.14,k*gap);
    if(fade>0.&&w.z!=0.){
      w.z*=sway*grouped(set,i,far);
      float angle=crestPhase(w,plane);
      y+=fade*w.z*sin(angle);
      curl+=w.xy*w.z*fade*cos(angle);
    }
  }
  // Keep the exact surface of the solver where the ship can touch it.
  float away=smoothstep(14.,70.,r);
  float longAway=away+(1.-away)*clearOfHull();
  Shore s=shoreAt(plane,sway);
  float depth=shoreDepth(plane);
  float longest=grown(s.fetch_*(1.-.97*iced(plane+shoreOrigin)));
  vec2 e=vec2(gap,0.);
  if(longAway>0.&&gap<30.&&longest>8.)
    y+=longAway*patchwork(long_Texture,long_Sampler,0,${patches[0].metres}.,plane,e,e.yx,vec2(0.,1.)).z*smoothstep(8.,60.,longest)*(1.-smoothstep(9.,30.,gap));
  if(away>0.&&gap<2.6&&longest>1.)
    y+=away*patchwork(middle_Texture,middle_Sampler,1,${patches[1].metres},plane,e,e.yx,vec2(0.,1.)).z*smoothstep(1.,7.,longest)*1.4*(1.-smoothstep(.8,2.6,gap));
  float chop=smoothstep(4.,12.,r)*(1.-smoothstep(25.,86.,r));
  plane+=chop*.59*curl;
  if(depth<14.*max(surf.y,s.tall)+1.){
    y*=smoothstep(-.1,1.2,depth/max(.1,surf.y));
    vec4 b=breaker(plane,s,depth);
    y+=b.x*(1.-smoothstep(2.,9.,gap))+b.w;
  }
  float wash=min(1.,1.5*marks(plane).x);
  vec2 boil=plane+shoreOrigin;
  if(wash>0.)y+=.34*wash*(value(boil*.9+t*vec2(1.7,-1.2))+.5*value(boil*1.9-t*vec2(1.9,2.3))-.75)*smoothstep(.0,4.,r);
  if(stir.w>=.01&&gap<2.4)y+=rings_(plane).x*(1.-smoothstep(.8,2.4,gap));
  if(impact.y>0.)y+=impact.y*.55*wake(plane,impact.x)*cos(front(plane,impact.x)*1.38)*smoothstep(.0,3.,r);
  location=vec3(plane.x,y,plane.y);
  // Sea and shore sink together with the planet.
  vec3 sunk=location;
  sunk.y-=fall((world*vec4(location,1.)).xyz);
  worldPoint=(world*vec4(sunk,1.)).xyz;
  // Only what ships do to the air. Its own gusts are drawn in every pixel.
  vec3 above=worldPoint+vec3(0.,.5,0.);
  blow=vec4(airAt(above).xyz-airWind.xyz-airPlace.w*airGust(above),0.);
  blow.w=length(blow.xyz);
  gl_Position=worldViewProjection*vec4(sunk,1.);
}`

const share = (i: number) => {
  const { from, to } = patches[i]
  return `resolved(pixel,${from.toFixed(3)},${Math.log2(to / from).toFixed(4)})`
}

export const fragmentSource =
  shared +
  surfaceOutputs +
  detailGLSL +
  `
uniform vec3 cameraPosition,sun;
uniform float interiorDepth;
uniform vec3 absorbs,scatters,bed;
uniform vec3 lakeAbsorbs[${lakeCount}],lakeScatters[${lakeCount}],lakeBed[${lakeCount}];
uniform vec2 gustOrigin;
uniform vec4 body;         // slope variance of the three patches, relative index into the liquid
uniform float rain;
uniform sampler2D pattern;
float swell(vec2 p,float sway,out vec2 slope,out float crowd,out float before){
  float height=0.;slope=vec2(0.);crowd=0.;before=0.;
  float far=smoothstep(60.,420.,length(p));
  vec2 set=groups(p);
  for(int i=0;i<${swellCount};i++){
    vec4 w=swells[i];
    if(w.z==0.)continue;
    float angle=crestPhase(w,p),k=length(w.xy);
    float footprint=fwidth(angle),fade=exp(-.35*footprint*footprint);
    if(fade==0.)continue;
    w.z*=sway*grouped(set,i,far);
    float y=w.z*sin(angle)*fade;
    height+=y;slope+=w.z*cos(angle)*w.xy*fade;crowd+=y*k;
    // The same place 1.8 seconds ago: foam stays when its crest moves on.
    before+=w.z*k*fade*sin(angle+1.8*sqrt(surf.z*k));
  }
  return height;
}
${iceGLSL}${iceLook}
// A single trilinear lookup integrates a nearly round footprint. At
// grazing angles the water may occupy many more texels along the line
// of sight than across it. Ease into directional filtering in that case.
vec2 seaFilter(vec2 axes,float metres){
  float scale=.55*${tileSize}./metres;
  vec2 square=axes*scale*scale;
  float stretch=square.x/max(1.,square.y);
  float span=mix(.87*square.x,.43*square.x+.57*square.y,smoothstep(1.,9.,square.y));
  return vec2(.5*log2(max(1.,span)),smoothstep(25.,49.,stretch));
}
// Its slope can pass to roughness, but the whitecaps it carries are
// still there. The last mip measures their coverage in the current wind.
vec4 meanSea(texture2D bandTex,sampler bandFilter){
  return vec4(0.,0.,0.,textureLod(sampler2D(bandTex,bandFilter),vec2(.5),12.).a);
}
// Share of a patch's slope that pixels of this size can still show.
float resolved(float pixel,float from,float octaves){return saturate(log2(2.2/(pixel*from))/octaves);}
vec2 rings(vec2 p,float t,float amount,vec3 weights){
  vec2 sum=vec2(0.);
  for(int k=0;k<3;k++){
    if(weights[k]<=0.)break;
    vec2 q=p*(2.3+float(k)*1.3)+float(k)*7.7,c=floor(q);
    float h=hash(c+.5),beat=t*(1.2+.5*h)+h*9.;
    if(hash(c+floor(beat)*3.1)>amount)continue;
    vec2 centre=.3+.4*vec2(hash(c+floor(beat)*1.7),hash(c+floor(beat)*2.3+4.));
    vec2 d=fract(q)-centre;float r=length(d),age=fract(beat);
    sum+=weights[k]*d/max(r,.02)*sin(clamp((r-age*.4)*50.,-9.42,3.1416))*(1.-age)*(1.-age)*(1.-smoothstep(.3,.5,max(abs(fract(q.x)-.5),abs(fract(q.y)-.5))));
  }
  return sum;
}
// A value-noise octave tends to .5 as more cells fall within a pixel.
// Filter it before applying a contrast curve, including the distant bed.
float grains(vec2 at,float footprint){
  if(footprint>=.6)return .5;
  return mix(value(at),.5,smoothstep(.12,.6,footprint));
}
// Expected coverage of a whitecap after its two scales of breakup fall
// inside a pixel. Fit to the mean of saturate(amount * breakup - .1).
float brokenFoam(float amount){
  return max(0.,.69*min(amount,.55)-.056);
}
void main(){
  vec3 toEye=cameraPosition-worldPoint;
  float dist=max(length(toEye),.001);
  vec3 v=toEye/dist;
  vec2 p=location.xz,chart=p+shoreOrigin;
  float still=shoreDepth(p);
  // Depth seeding needs only the opaque shelf interior. Above 1.5 m of
  // still water there are no shoreline lumps. Above .06 m of actual water
  // the last-centimetre dither cannot expose ground even without foam or ice.
  if(interiorDepth>0.){
    if(!(still>1.75&&still+location.y>.25))discard;
    gl_FragColor=vec4(0.);
    return;
  }
  float t=seaState.x,wind=seaState.z;
  // What the water here takes from light and sends back. The sea keeps its own.
  vec3 takes=absorbs,sends=scatters,floor_=bed;
  float mineral=0.;
  for(int i=0;i<${lakeCount};i++){
    float w=inLake(chart,i);
    if(w==0.)continue;
    takes=mix(takes,lakeAbsorbs[i],w);sends=mix(sends,lakeScatters[i],w);floor_=mix(floor_,lakeBed[i],w);
    mineral=max(mineral,w);
  }
  vec2 px=dFdx(p),py=dFdy(p);
  // Eigenvalues of the two derivatives give the squared footprint
  // along its longest and shortest axes, irrespective of roll.
  vec2 square=vec2(dot(px,px),dot(py,py));
  float trace_=square.x+square.y,span_=length(vec2(square.x-square.y,2.*dot(px,py)));
  vec2 axes=.5*vec2(trace_+span_,max(0.,trace_-span_));
  float pixel=max(length(px),length(py));
  // Trilinear filtering with four taps along the longer side of the pixel.
  pixel=max(.6*min(length(px),length(py)),pixel*.3);

  float sway=swayed(p,mineral),across=px.x*py.y-px.y*py.x;
  Shore s=shoreAt(p,sway);
  vec2 fall_=vec2(dFdx(still),dFdy(still));
  // How steeply the ground goes down here, metres per metre.
  float slant=clamp(length(vec2(fall_.x*py.y-fall_.y*px.y,fall_.y*px.x-fall_.x*py.x))/max(1e-9,abs(across)),.004,1.);
  // The ground is drawn in flat faces of some metres. Its small hollows and
  // humps are here, or the water would end along straight lines.
  if(still<1.5){
    float lumps=.5*value(chart*.31)+.3*value(chart*1.07+5.)+.2*value(chart*3.3+11.);
    still-=min(.34,2.6*slant+.05)*lumps*(1.-smoothstep(.2,1.5,still));
  }
  float depth=still+location.y;
  float icy=iced(chart),longest=grown(s.fetch_*(1.-.97*icy));

  // Gusts darken the water in cat's paws. Films gathered in rows along the
  // wind calm it. Both reach the horizon, where single waves no longer show.
  vec2 down=wind>.2?airflow/wind:vec2(.8,.6);
  vec2 moving=p+gustOrigin;
  float gust=value(moving*.0017)*.5+value(moving*.0061+3.)*.32+value(moving*.021+9.)*.18;
  vec2 row=vec2(dot(chart,down),dot(chart,vec2(-down.y,down.x)));
  float bent=value(chart*.0043)*3.+value(chart*.017)*.8;
  float film=0.;
  if(wind>1.5&&wind<17.){
    film=value(vec2(row.x*.0031,row.y*.019+bent))*.6+value(vec2(row.x*.011,row.y*.061+bent*2.))*.4;
    film+=.2*(grains(chart*.11,pixel*.11)-.5)+.12*(grains(chart*.47,pixel*.47)-.5);
    film=smoothstep(.44,.92,film)*smoothstep(1.5,3.,wind)*(1.-smoothstep(11.,17.,wind));
  }
  float rough_=mix(.55,1.5,smoothstep(.25,.75,gust));
  // Air dragged along by a ship that passes low is a gust of its own: ripples
  // rise under it within a second and break up the films.
  float puff=smoothstep(.4,5.,blow.w);
  float ruffle=rough_*(1.-.72*film*(1.-puff))*(1.+1.5*puff);

  vec2 slope;float crowd,before;
  float level=swell(p,sway,slope,crowd,before);
  float a0=smoothstep(8.,60.,longest),a1=1.65*smoothstep(1.,7.,longest)*mix(1.,rough_,.45),a2=1.45*smoothstep(.02,.6,longest)*ruffle;
  vec4 w0=vec4(0.),w1=vec4(0.),w2=vec4(0.);
  if(pixel<40.)w0=patchwork(long_Texture,long_Sampler,0,${patches[0].metres}.,p,px,py,seaFilter(axes,${patches[0].metres}.))*vec4(a0,a0,a0,1.);
  if(pixel>33.)w0=mix(w0,meanSea(long_Texture,long_Sampler),smoothstep(33.,40.,pixel));
  if(longest<30.){
    float lively=mix(.6,1.45,smoothstep(.15,.85,.4*value(row*vec2(.02,.05)+bent)+.35*value(moving*.09+5.)+.25*value(moving*.27+9.)));
    a1*=mix(lively,1.,smoothstep(6.,30.,longest));a2*=mix(lively,1.,smoothstep(6.,30.,longest));
  }
  if(pixel<6.){
    // Bent and uneven, or a small water shows one ripple all over.
    vec2 stray=4.6*vec2(value(chart*.037),value(chart*.037+17.))+1.5*vec2(value(chart*.13),value(chart*.13+17.));
    w1=patchwork(middle_Texture,middle_Sampler,1,${patches[1].metres},p+.6*w0.xy+stray,px,py,seaFilter(axes,${patches[1].metres}))*vec4(a1,a1,a1,1.);
  }
  if(pixel>4.5)w1=mix(w1,meanSea(middle_Texture,middle_Sampler),smoothstep(4.5,6.,pixel));
  if(pixel<.7)w2=patchwork(fine_Texture,fine_Sampler,2,${patches[2].metres},p+.1*w1.xy,px,py,seaFilter(axes,${patches[2].metres}))*vec4(a2,a2,a2,1.);
  if(pixel>.5)w2=mix(w2,meanSea(fine_Texture,fine_Sampler),smoothstep(.5,.7,pixel));
  // Short ripples ride on the crests and are stretched thin in the troughs.
  w2.xy*=1.+clamp(1.6*(crowd+w0.z*.08+w1.z*.6),-.5,.7);
  slope+=w0.xy+w1.xy+w2.xy;
  // What a pixel cannot show, it spreads.
  float hidden=body.x*a0*a0*(1.-${share(0)})+body.y*a1*a1*(1.-${share(1)})+body.z*a2*a2*(1.-${share(2)});

  float damp=smoothstep(-.1,1.2,still/max(.1,surf.y));
  // Ice takes the short waves out of the water between the floes.
  slope*=mix(.25,1.,damp)*(1.-.65*icy);
  vec4 wave=vec4(0.);
  if(still<14.*max(surf.y,s.tall)+1.){
    wave=breaker(p,s,still);
    // Over a flat a wave spends itself long before it reaches dry land.
    // The banks of its creeks are steep, so the slope is that over forty metres.
    vec2 landward=s.toward/max(1e-4,length(s.toward));
    float shoal=smoothstep(.016,.004,(shoreDepth(p-40.*landward)-still)/40.);
    wave*=vec4(1.,1.,mix(1.,.25*smoothstep(.08,.6,still),shoal),1.-shoal);
    // Its crest breaks up into short pieces there, or the crests would draw the
    // lines of a map around every bank.
    vec2 q=p+shoreOrigin;
    wave.xy*=mix(1.,smoothstep(.45,.66,.6*value(q*.024+.013*t)+.4*value(q*.09-.02*t)),shoal);
    slope+=wave.y*s.toward;
  }

  // Exhaust, the wake of the ship and rain.
  vec2 marked=marks(p);
  float wash=min(1.,1.5*marked.x),age=impact.x,splash=0.;
  float gale=blow.w*blow.w/(blow.w*blow.w+90.);
  slope+=w2.xy*(1.8*wash+1.6*gale)-blow.xz/max(1.,length(blow.xz))*.07*gale;
  if(pixel<1.5)slope+=rings_(p).yz;
  if(wash>.004&&pixel<1.){
    // The water boils under the exhaust: lumps of all sizes that never settle.
    vec2 q=chart*1.3+t*vec2(1.9,-1.3),r=chart*3.7-t*vec2(2.6,3.1);
    slope+=wash*(.62*(vec2(value(q),value(q+43.))-.5)+.5*(vec2(value(r),value(r+43.))-.5));
  }
  if(impact.y>0.){
    splash=wake(p,age)*impact.y;
    slope-=(p-contactPoint)/max(.01,length(p-contactPoint))*.57*splash*sin(front(p,age)*1.38);
  }
  hidden+=.02*gale+.06*wash;
  if(rain>0.){
    // A ring reaches .4 cells in radius. Move its unresolved slope
    // variance into the reflection as each of the three pitches fades.
    float hit=saturate(rain/14.);
    vec3 drops=vec3(stays(.8/2.3,dist),stays(.8/3.6,dist),stays(.8/4.9,dist));
    if(drops.x>0.)slope+=.3*rings(chart,t,.12+.8*hit,drops);
    hidden+=.006*sqrt(hit)*max(0.,1.-dot(drops,drops)/3.);
  }

  vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
  vec2 fp=chart+.35*slope;
  vec2 grainX=dFdx(fp),grainY=dFdy(fp);
  bool under=v.y<0.&&dot(n,v)<0.;
  if(under){
    // From below, light arrives only through the window overhead.
    vec3 out_=refract(-v,-n,1./body.w);
    vec3 deep=.33*sends/(takes+sends);
    lumenSurface(-n,deep+.25*step(.5,dot(out_,out_))*exp(-takes*dist),.4,0.,.6,1.,1.,0.);
    gl_FragColor=vec4(0.);
    return;
  }
  // Keep slope derivatives and the underwater exit common. Only open
  // water needs foam, refraction and the bed beneath the ice.
  float packRim=0.;
  if(icy>0.){
    Pack pack=seeIce(chart,v,sun,down,pixel);
    if(pack.on>.5){
      lumenSurface(pack.n,pack.tone,pack.rough,0.,pack.sun,pack.ao,1.,0.);
      gl_FragColor=vec4(0.);
      return;
    }
    packRim=pack.under;
  }
  // Lean a face that a filtered slope turned away just far enough to be seen.
  n=normalize(n+v*max(0.,.02-dot(n,v)));

  // Foam: crests of the wind sea, of the swell now and shortly ago, surf,
  // the engine and the splash.
  float force=smoothstep(4.,16.,wind);
  float ridge=max(smoothstep(.2,.42,crowd+.5*w0.z*.1),.75*smoothstep(.2,.42,before));
  float torn=.7*w0.a+1.05*w1.a+.35*w2.a*smoothstep(.02,.3,w1.a+.6*w0.a);
  // Only a tall crest makes foam without holes.
  torn=min(torn,.19+.13*ridge+.6*w0.a);
  float foam=torn*mix(.62,1.4,ridge)*smoothstep(4.,40.,longest)+.45*ridge*force*(.3+w1.a+.3*gust);
  // In a gale the wind draws old foam out into rows.
  // Average the *coverage*, not the noise going into its threshold. The
  // latter would turn white streaks into featureless dark water at altitude.
  float blendRows=smoothstep(.32,1.85,pixel);
  float strength=.36*smoothstep(13.,24.,wind)*(.5+gust);
  float cap=.44+.22*ridge,baseFoam=1.35*foam,lines=.178;
  if(strength>0.&&blendRows<1.){
    float rows=value(vec2(row.x*.017+bent,row.y*.23+bent*7.))*.6+value(vec2(row.x*.09,row.y*.9+bent*9.))*.4;
    lines=mix(smoothstep(.52,.8,rows),lines,blendRows);
  }
  float seaFoam=min(baseFoam+strength*lines,cap);
  foam=seaFoam;
  // Eddies gather the froth of the surf in some places and tear it in others.
  if(wave.z>0.){
    float eddies=.6*grains(chart*.31+.5*wave.y*s.toward,.31*pixel)+.4*grains(chart*1.1+t*.05,1.1*pixel);
    foam=max(foam,wave.z*mix(.35+1.5*eddies,1.25,smoothstep(.7,1.2,wave.z)));
  }
  float churn=0.;
  if(impact.y>0.){
    float len=max(.01,dot(contactPoint,contactPoint)),h=clamp(dot(p,contactPoint)/len,0.,1.);
    churn=impact.y*exp(-age*.32)*exp(-length(p-h*contactPoint)/(5.+2.4*age));
  }
  foam=max(foam,max(1.15*splash+.8*churn,max(1.05*marked.y*(1.-.12*smoothstep(.45,1.,wash)),.55*gale*gale)));
  // Right under it the water is white with bubbles.
  foam=max(foam,1.05*smoothstep(.12,.6,wash));
  // A line of froth marks the edge of the sheet on the sand.
  // It is a hand wide, and small waves leave gaps in it.
  if(wave.w>0.&&depth<.07){
    float ashore=depth/slant,scraps=.6*value(chart*.43+t*.02)+.4*value(chart*2.3);
    foam=max(foam,.75*smoothstep(.0,.02,wave.w)*smoothstep(.7,.1,ashore)*smoothstep(.07,.015,depth)*smoothstep(.62-.5*smoothstep(.1,.8,surf.y),.75-.4*smoothstep(.1,.8,surf.y),scraps));
  }
  // A cliff leaves a wave no beach to run up. It strikes the rock, and the
  // backwash churns the water white for some metres around, in turns.
  float wall=smoothstep(.45,1.3,slant)*smoothstep(.12,.7,s.tall);
  if(wall>.01){
    // The bank of a creek is steep too, but no wave gets there.
    wall*=smoothstep(1.2,3.,shoreDepth(p-8.*s.toward/max(1e-4,length(s.toward))));
    float off_=max(0.,still)/slant,beat=t/surf.x+1.3*value(chart*.027)+.4*value(chart*.11);
    float struck=.5+.5*sin(6.2831853*beat),lace=.5*value(chart*.37+t*.06)+.3*value(chart*1.3-t*.09)+.2*value(chart*4.1);
    foam=max(foam,wall*exp(-off_/(1.2+(1.5+2.6*struck)*s.tall))*(.55+.6*struck)*(.35+1.3*lace));
  }
  if(surf.w<.1)foam*=.15;
  float meanBubble=pixel>.9?textureLod(pattern,vec2(.5),12.).a:0.;
  vec4 weave=vec4(meanBubble),wide=vec4(0.);
  float bubble=0.;
  // Keep directional filtering for the two layers shaping a whitecap.
  // Fine bubbles share one trilinear footprint. Area captures the
  // orientation of both derivatives and extent limits the sharpening
  // as a patch goes edge-on.
  float extent=dot(grainX,grainX)+dot(grainY,grainY);
  float area=abs(grainX.x*grainY.y-grainX.y*grainY.x);
  float grainLod=.5*log2(max(1e-10,.16*extent+.45*area))+${Math.log2(patternSize)}.;
  if(pixel<1.6){
    mat2 spin=mat2(.8,.6,-.6,.8)*.61;
    weave=mix(textureGrad(pattern,fp*.23,grainX*.23,grainY*.23),textureGrad(pattern,spin*fp,spin*grainX,spin*grainY),.38);
    weave.a=mix(weave.a,meanBubble,smoothstep(.9,1.6,pixel));
    if(pixel<.9){
      mat2 turn=mat2(.6,-.8,.8,.6)*.047;
      wide=textureGrad(pattern,turn*chart+.02*slope,turn*px+.05714*(grainX-px),turn*py+.05714*(grainY-py));
    }
  }
  // Froth: bubbles of all sizes, drawn out in streaks where exhaust drives it.
  float grain=.5,open=0.;
  // A frothy crest can cross several branches within one pixel quad.
  // Use the gradients from the unbroken surface for all bubble samples.
  float frothDetail=smoothstep(.04,.08,foam)*(1.-smoothstep(.27,.4,pixel));
  if(frothDetail>0.){
    float streak=.5;
    float driven=max(gale,wash);
    if(driven>.03){
      // Two sets of lumps slide outwards in turns, each smeared along its way.
      vec2 along=blow.xz*.1+wash*(p-stir.xy)/max(.5,length(p-stir.xy));
      along/=max(.01,length(along));
      streak=0.;
      float strand=0.;
      for(int k=0;k<2;k++){
        float phase=fract(t*1.3+.5*float(k)),share_=1.-abs(2.*phase-1.);
        vec2 q=chart-along*phase*4.5+float(k)*37.;
        streak+=share_*(.24*(value(q*2.1)+value((q+along*.3)*2.1)+value((q+along*.6)*2.1))
          +.14*(value(q*9.)+value((q+along*.09)*9.)));
        for(int j=0;j<4;j++)strand+=.25*share_*value((q+along*float(j)*.75)*1.9+61.);
      }
      streak=.5+(streak-.5)*1.5;
      // Only right around the jet the froth closes. Further out it is torn into
      // strands with dark water between them, wider the weaker the wind.
      open=smoothstep(.05,.4,driven)*(1.-smoothstep(250.,1500.,blow.w*blow.w))*smoothstep(.7,.3,strand);
    }
    mat2 twist=mat2(.6,.8,-.8,.6)*1.9;
    bubble=textureLod(pattern,fp*.83,grainLod+log2(.83)).a;
    grain=.5*bubble+.3*textureLod(pattern,twist*fp,grainLod+log2(1.9)).a
      +.2*textureLod(pattern,fp.yx*4.3,grainLod+log2(4.3)).g;
    grain=mix(grain,.45*grain+.65*streak,smoothstep(.1,.6,driven));
    grain=mix(.5,grain,frothDetail*(1.-smoothstep(.1,.4,pixel)));
    open*=frothDetail;
  }
  float need=.12+.9*mix(weave.r,wide.r,.35)+.55*(.5-grain)+.62*open;
  float plain=smoothstep(.12,.9,pixel);
  // From afar a whitecap is a torn line along its crest, not a spot.
  float afar=brokenFoam(foam);
  if(strength>0.&&blendRows>0.&&surf.w>=.1){
    // The wind mask has mean .178 and second moment .121. A two-point
    // average captures both, including caps saturated by the swell.
    float lo=brokenFoam(min(baseFoam,cap));
    float hi=brokenFoam(min(baseFoam+.683*strength,cap));
    afar=mix(afar,mix(lo,hi,.26),blendRows*(1.-smoothstep(.0,.1,foam-seaFoam)));
  }
  if(blendRows<1.){
    float torn_=.5*value(row*vec2(.55,.15)+bent)+.5*value(row*vec2(.19,.05)+7.);
    afar=mix(saturate(foam*mix(.05,1.9,smoothstep(.4,.72,torn_))-.1),afar,blendRows);
  }
  float cover=mix(smoothstep(need-.1,need+.12,foam),mix(afar,saturate(foam*.95-.06),saturate(2.*foam-1.2)),plain);
  float thick=cover*mix(.45+.55*weave.a,1.,saturate(foam-.7));

  // Colour from below. Bubbles under old foam turn the water milky.
  vec3 back=sends+vec3(.05,.062,.06)*foam*foam*(1.-exp(-depth));
  vec3 fade=takes+back,deep=.33*back/(takes+back);
  vec3 ray=refract(-v,n,1./body.w);
  float down2=max(.3,-ray.y);
  vec3 column=deep;
  float clear=exp(-min(80.,depth*(1./down2+1.15)*min(fade.r,min(fade.g,fade.b))));
  if(clear>.004&&still<60.){
    // The bed, where the bent ray meets it.
    vec2 at=p+ray.xz/down2*min(depth,12.);
    float below=max(.0,shoreDepth(at)+location.y);
    below=mix(depth,below,step(.0,below));
    vec2 b=at+shoreOrigin;
    float grain=.45*grains(b*.9,pixel*.9)+.33*grains(b*3.7,pixel*3.7)+.22*grains(b*17.,pixel*17.)*(1.-plain);
    vec3 ground=floor_*(.62+.6*grain);
    // Ripple marks lie across the way the waves come in.
    if(pixel<.2&&depth>.1){
      vec2 toward=s.toward/max(1e-4,length(s.toward));
      float ridges=.5+.5*sin(dot(b,toward)*27.+19.*value(b*.33)+9.*value(b*1.3)+3.*value(b*4.1));
      ground*=mix(1.,.9+.16*ridges*smoothstep(.35,.65,value(b*.21+5.)),(1.-smoothstep(.02,.2,pixel))*smoothstep(.1,.4,depth));
    }
    // The finest weed beds close up into the larger ones. Widen the
    // threshold by the variance that no longer fits in the picture.
    if(below>.3&&mineral<1.){
      vec3 keep=1.-smoothstep(vec3(1.8,.5,.18),vec3(8.,2.7,.9),vec3(pixel));
      vec3 part=vec3(.5,.3,.2);
      // Broad beds follow two oblique currents. Bend the finer runs
      // with the slower one, so the last visible spots cannot line up
      // on the chart axes. Its footprint includes this displacement.
      // The runs finish before the bending field starts to blur.
      float bank=grains(mat2(.00145,-.00182,.00068,.00354)*b+vec2(17.3,4.8),pixel*.0042)-.5;
      float run=grains(mat2(.0032,.0057,-.00786,.0035)*b+vec2(1.1,-.9)*bank+9.7,pixel*.021)-.5;
      // Retain mean coverage after reducing the variance at the threshold.
      float weed=.5045+.016*keep.x+.154*bank+.096*run;
      if(keep.x>0.){
        // Each smaller stand has its own direction. Bend them with
        // the larger beds, then reuse their shape in the finest fronds.
        vec2 stand=mat2(.017,.009,-.011,.015)*b+vec2(2.1*run,1.7*bank);
        float leaf=value(stand)-.5;
        vec2 weedy=mat2(.026,-.023,.020,.019)*b+vec2(1.4*leaf-2.1*run,1.7*bank+1.1*leaf);
        weed+=keep.x*(.23*leaf+.36*(value(weedy)-.5));
        if(keep.y>0.)weed+=.3*keep.y*(value(b*.13+3.*weedy)-.5);
        if(keep.z>0.)weed+=.2*keep.z*(value(b*.61)-.5);
      }
      float width=sqrt(.0121+.23*dot(part*part,1.-keep*keep));
      ground*=mix(1.,.5,smoothstep(.61-width,.61+width,weed)*smoothstep(.3,1.6,below)*(1.-mineral));
    }
    // What goes down steeply is rock.
    ground=mix(ground,vec3(.42,.4,.36)*dot(ground,vec3(.33)),smoothstep(.35,.8,slant));
    // At the edge it is the wet sand of the beach. Deeper, light that the water
    // scatters back fills the gaps between the grains.
    ground*=mix(1.,.6,smoothstep(.1,.22,floor_.g)*(1.-smoothstep(.0,.8,below)));
    // Ripples gather sunlight into a moving net. It is sharp near its focus,
    // blurs and fades below, and is bright only where the ripples suit it.
    float light=1.;
    if(plain<1.){
      float blurred=log2(1.5+abs(below-.6)*2.2);
      vec2 cp=b*1.05+.09*vec2(value(b*.7),value(b*.7+9.))+sun.xz*below*.25;
      float one=texture2D(pattern,cp+t*vec2(.036,.022),blurred).b,two=texture2D(pattern,cp.yx*1.27-t*vec2(.029,.041),blurred).b;
      float net=min(one,two);net*=sqrt(net);
      float uneven=smoothstep(.2,.8,.55*value(b*.31+t*.11)+.45*value(b*1.1-t*.17));
      light+=(net*24./(1.+net*4.)-.9)*.3*(.08+.92*uneven*uneven)*smoothstep(.03,.4,below)*exp(-.3*below)*(1.-plain);
    }
    vec3 through=exp(-min(vec3(60.),fade*below*(1./down2+1.15)));
    column=deep*(1.-through)+ground*light*through;
  }
  // Thin crests let the sun through towards the eye.
  float toward_=pow(saturate(dot(-v.xz,sun.xz)/max(.05,length(sun.xz))),3.);
  float crest=saturate(.28*level+.5*w0.z*.3+w1.z*.9+.5*wave.x/max(.1,s.tall));
  vec3 glow=exp(-takes*7.)*(sends/(sends.r+sends.g+sends.b))*crest*toward_*(.35+2.*max(0.,dot(n.xz,v.xz)))*.13*max(0.,sun.y+.15);

  float facing=(body.w-1.)/(body.w+1.);
  facing*=facing;
  float rough=pow(2.*(hidden+.00012+.0004*ruffle),.25);
  // Grains of froth shade each other and round off the waves below them.
  if(cover>.02&&frothDetail>0.){
    float detail_=frothDetail*smoothstep(.02,.08,cover);
    vec2 e=vec2(max(.012,.3*pixel),0.);
    // Thick froth has no windows, only lumps and hollows.
    thick=mix(thick,cover*(.62+.5*grain),detail_*saturate(1.6*foam-.7));
    // Use the same footprint at all three points of the height
    // difference. A different filter at the centre adds a false tilt.
    float c=textureLod(pattern,fp*.23,grainLod+log2(.23)).a+.4*bubble;
    vec2 relief=vec2(
      textureLod(pattern,(fp+e)*.23,grainLod+log2(.23)).a+.4*textureLod(pattern,(fp+e)*.83,grainLod+log2(.83)).a-c,
      textureLod(pattern,(fp+e.yx)*.23,grainLod+log2(.23)).a+.4*textureLod(pattern,(fp+e.yx)*.83,grainLod+log2(.83)).a-c);
    // It fills the ripples it lies on, and light seeps from lump to lump: only
    // steep slopes turn from a low sun, and softly.
    vec2 tilt=n.xz/max(n.y,.001);
    float weight=cover*detail_;
    tilt*=mix(1.,1./(1.+length(tilt)*7.),weight*saturate(1.6*foam-.4));
    tilt-=relief*(.012/e.x)*weight;
    n=normalize(vec3(tilt.x,1.,tilt.y));
  }
  // Froth of the surf is fresh: small bubbles, that shade each other little.
  float fresh=smoothstep(.1,.7,wave.z);
  vec3 white=mix(vec3(.76,.79,.79),vec3(.88,.9,.9),fresh)*mix(.62+.2*fresh,1.,thick)*mix(1.,mix(.3+1.1*smoothstep(.12,.8,grain),.74+.4*smoothstep(.12,.7,grain),fresh),smoothstep(.02,.3,cover));
  float film2=smoothstep(0.,.06,depth);
  float veil=saturate(thick*1.15);
  if(icy>0.){
    // Under the rim the ice goes on and shines through; brash calms the lead.
    column=mix(column,vec3(.05,.17,.19),.7*packRim*packRim);
  }
  // The last centimetres dissolve, so the real ground shows through.
  float dither=fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*mod(seaState.y,64.),vec2(.06711056,.00583715))));
  if(shelfBox.w>0.&&max(film2,veil*step(.0,depth))<=dither)discard;
  bool froth=veil+.5*(dither-.5)>.36;
  lumenSurface(n,mix(column,white,veil),mix(clamp(rough,.09,.62),.88,veil),froth?0.:facing,1.,mix(1.,.8+.2*thick,cover),froth?6.:5.,0.);
  gl_FragColor=vec4(pow(glow*(1.-veil),vec3(1./2.2)),0.);
}`
