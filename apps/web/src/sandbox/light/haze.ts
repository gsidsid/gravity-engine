import { Constants } from '@babylonjs/core/Engines/constants'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { camera, response } from './glsl'
import { RADIUS } from '../simulation/body'
import { candelaOf, EMBER, Hearth, Kindling, placeEmbers } from './embers'
import type { Web } from './web'
import { advance, type Slices } from '../view/slices'
import { cityWeatherShader, cityWeatherUniforms } from '../citykit/glazing/rainShadow'
import { dusk } from '../citykit/roadlights/afterDark'
import { daylight as shares } from '../sky/daylight'

/** What the air between the lens and a lamp is like. */
export type Air = {
  /** Distance at which a dark object fades from sight, metres. */
  sight_m: number
  /** Cloud cover and falling weather, 0 to 1. */
  cloud: number
  precipitation: number
  /** Sine of the sun's height, and its strength against the one on Earth. */
  sunHeight: number
  sunshine: number
  /** How far forward the grains in the air scatter, 0 to 1. Drops and flakes
   * are much larger than light waves and scatter mostly ahead. */
  forward: number
}

const thickness = new WeakMap<Scene, { value: number }>()
/** Share of light that ground air takes per metre, as in throughAir. Decals that
 * are drawn after the haze must fade by it themselves. */
export function thicknessOf(scene: Scene) {
  let air = thickness.get(scene)
  if (!air) thickness.set(scene, (air = { value: 0 }))
  return air
}
/** From the numbers that the frame carries, on or off, wetness and sight in
 * kilometres, and the colour of the fog, which tells dusty air from fair. */
export function thicknessFor([on, wet, sight]: readonly number[], tint: { r: number; b: number }) {
  const ease = (from: number, to: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - from) / (to - from)))
    return t * t * (3 - 2 * t)
  }
  const fair = ease(4, 20, sight),
    murk = (3.9 + (1.35 - 3.9) * fair) / sight
  const dull = 0.072 + murk,
    clean = 0.012 + 0.35 * murk + 0.0169
  return on * (dull + (clean - dull) * fair * (1 - ease(0.05, 0.2, tint.r - tint.b)) + 0.09 * wet) * 0.001
}

/** Light on level ground under a clear or covered sky, lux. Clear sky after the
 * IES daylight formulas, cloud after Kasten and Czeplak, twilight as a fall of
 * a factor of ten for each 2.8 degrees below the horizon. */
export function daylight({ sunHeight, sunshine, cloud, precipitation }: Air) {
  const h = Math.max(-1, Math.min(1, sunHeight)), degrees = (Math.asin(h) * 180) / Math.PI
  const clear = h > 0
    ? 133000 * Math.exp(-0.21 / Math.max(0.03, h)) * h + 800 + 15500 * Math.sqrt(h)
    : 800 * Math.pow(10, Math.max(-6, degrees) * 0.36)
  return clear * sunshine * (1 - 0.75 * Math.pow(cloud, 3.4)) * (1 - 0.7 * precipitation)
}
/** How bright the scene is drawn against a clear morning, and what a candela is
 * worth in it. The eye opens as the light falls, so a dusk ten times darker
 * looks half as bright, and a lamp ten times brighter beside it. The sky is
 * drawn with the same curve. */
export function adaptation(air: Air, under = 1, local = 1) {
  const { sun, sky, beam } = shares(air.sunHeight, air.cloud, air.precipitation, air.sight_m * 0.001)
  const open = Math.min(40, Math.pow(sky, -0.72))
  // Broken cloud leaves the light of today's pictures, a closed deck does not.
  const deck = Math.max(1 - Math.pow(air.cloud, 6), Math.min(1, beam) * 0.15) * (1 - 0.8 * air.precipitation)
  // The cockpit and hull share the column still overhead. Optical depth
  // scales with the remaining thickness, so transmission rises to one at
  // the top. Lamps on the ground always use the full column.
  const depth = under * local
  const through = depth === 1 ? deck : Math.pow(deck, depth)
  const gain = (v: number) => local === 1 ? v : 1 + (v - 1) * local
  const shown = Math.max(0.02, Math.pow(sky, 0.28)) * (1 - 0.35 * air.precipitation)
  const real = daylight(air) / (115000 * Math.max(0.2, air.sunHeight))
  const lamp = Math.min(24, Math.max(1, shown / Math.max(1e-6, real)))
  return {
    /** Factors for the direct sun, red, green and blue. */
    sun: sun.map((c) => gain(c * open) * through) as [number, number, number],
    /** For surfaces and haze that were drawn for daylight. */
    shown: gain(shown),
    /** Scene light per cd/m². */
    lamp: lamp / 17900,
    /** How much a lamp dazzles the lens: fully by day, no more after dark. */
    glare: Math.min(1, 1 / lamp),
    /** For windows and lamp light drawn to be seen by day, where they are
     * stronger than true. */
    kindled: gain(Math.pow(lamp, 0.6)),
    /** The eye opens further for dark ground beside a lamp than for the picture
     * as a whole: one gain for all light of lamps on what stands around them. */
    ground: Math.pow(lamp, 0.7),
  }
}

// A lamp in clear air has a small local skirt of spray and exhaust.
// When the entire street is already full of suspended water the same
// droplets are in the measured extinction. Let that column take over
// instead of multiplying it by the full clear-air enhancement again.
function streetHalo(sigma: number, night: number, wet: number) {
  // Clear to about 2 km meteorological visibility. Blend by optical
  // depth across a 16 m street above that point. Neither the surveyed
  // sight distance nor the power reaching a receiver is changed.
  const excess = Math.max(0, 16 * sigma - .031)
  const spray = .02 / (.02 + excess)
  return 1 + night * (3.1 + 1.06 * wet) * spray
}

const sources = String.raw`
uniform highp sampler2D embers;
uniform mat4 siteToWorld;
uniform float chartCurve;
uniform vec4 beam;       // extinction per metre, forward share, scene units per candela, faintest halo
uniform float clock;
struct Ember{vec3 at;float power;vec3 color;float radius;vec3 axis;float beat;};
Ember emberAt(int i){
  int w=textureSize(embers,0).x/3;
  ivec2 p=ivec2((i%w)*3,i/w);
  vec4 a=texelFetch(embers,p,0),b=texelFetch(embers,p+ivec2(1,0),0),c=texelFetch(embers,p+ivec2(2,0),0);
  Ember e;
  e.at=(siteToWorld*vec4(a.xyz,1.)).xyz;e.power=a.w*beam.z;
  // Chart lamps carry the radius sign through both the static light
  // tree and the moving table. Street lamps already arrive in world space.
  if(b.a<0.)e.at.y-=dot(e.at.xz,e.at.xz)*chartCurve;
  e.color=b.rgb;e.radius=abs(b.a);e.axis=mat3(siteToWorld)*c.xyz;e.beat=c.w;
  // The same beat as the lamps on the ground.
  float level=1.;
  if(e.beat>2.5)level=.72+1.02*pow(max(0.,cos((e.beat-3.)*18.84956+clock*9.)),9.);
  else if(e.beat>1.5)level=.89+.145*cos(clock*3.);
  else if(e.beat>.5)level=.28+.82*pow(max(0.,cos(clock*4.+(e.beat-1.)*12.56637)),8.);
  e.power*=level;
  return e;
}
`
/** Render pixels per halo pixel, each way. */
export const COARSE = 4
/** Phase function of the grains summed over the angle seen from a lamp, and the
 * same times the angle, for a forward and a wide lobe. */
function sums() {
  const n = 256,
    data = new Float32Array(n * 4),
    phase = (mu: number, g: number) => (0.0795775 * (1 - g * g)) / Math.pow(1 + g * g - 2 * g * mu, 1.5)
  const fine = 16,
    step = Math.PI / ((n - 1) * fine)
  const total = [0, 0, 0, 0]
  for (let i = 1; i < n; i++) {
    for (let k = 0; k < fine; k++) {
      const a = -Math.PI / 2 + ((i - 1) * fine + k + 0.5) * step
      ;[0.82, 0.2].forEach((g, j) => {
        const p = phase(-Math.sin(a), g) * step
        total[j * 2] += p
        total[j * 2 + 1] += p * a
      })
    }
    data.set(total, i * 4)
  }
  return data
}

const vertexHead = `
precision highp float;
precision highp int;
precision highp sampler2D;
uniform highp sampler2D depthMap;
uniform vec2 full;
`
const seen = String.raw`
// How much of the source shows past the things in front of it. A wide ring of
// samples lets it fade behind an edge instead of going out.
float showing(vec2 uv,float depth,float ring){
  float sum=0.,all=0.;
  for(int i=0;i<12;i++){
    float a=2.39996*float(i),r=ring*sqrt((float(i)+.5)/12.);
    vec2 p=uv+r*vec2(cos(a)*full.y/full.x,sin(a));
    if(any(lessThan(p,vec2(0.)))||any(greaterThanEqual(p,vec2(1.))))continue;
    all+=1.;
    sum+=step(depth*.985-.6,metres(texelFetch(depthMap,ivec2(p*full),0).r));
  }
  return all>0.?sum/all:1.;
}
`

/** Light that the air around a source sends to the lens. */
const haloVertex = vertexHead + camera + sources + seen + cityWeatherShader + String.raw`
flat out vec3 vAt,vLight,vAxis;
flat out vec4 vSpan;     // radius, reach, share that shows, distance
flat out float downlight,carry;
uniform float streetAir,streetDew;
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 eye=observer[3].xyz,to=e.at-eye;
  vec3 v=to*mat3(observer);            // view axes: x right, y up, -z ahead
  float d=length(to);
  float lost=exp(-.45*beam.x*d);
  // Distance from the source at which its halo is no longer worth drawing.
  float reach=beam.x*e.power*lost*.55/beam.w;
  reach=min(reach,min(4./beam.x,900.));
  // A shielded street optic lights a volume below the fixture even
  // when the lamp itself is hidden by the beam's steel fascia.
  downlight=e.beat<0.?streetAir:0.;
  // Condensed spray in the light fan. Retain bare point emitters
  // (runway studs, tail markers) and isolate the local street table.
  float aperture=smoothstep(.124,.264,e.radius);
  float throwShare=downlight>0.?1.:aperture*(1.-smoothstep(.35,.81,e.axis.y));
  carry=throwShare*streetAir*(.34+.66*streetDew);
  if(streetAir>0.){
    float span=clamp(1.66*sqrt(max(e.power,0.)),0.,31.);
    // The width of an open fascia or transom matters in rain.
    // Preserve small marker and tail optics as discrete points.
    float exposed=mix(.34,.65,smoothstep(.13,.65,e.radius));
    float cone=downlight>0.?1.+.18*carry:exposed+.29*carry;
    reach=min(38.,max(reach,span*cone*streetAir));
  }
  vSpan=vec4(max(.05,e.radius),reach,1.,d);
  vAt=e.at;vLight=e.color*e.power;vAxis=e.axis;
  vec2 corner=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  if(reach<.4||v.z>reach){gl_Position=vec4(2.,2.,2.,1.);return;}
  // Screen frustum against the reach sphere in view space. A lamp
  // beside the eye can cross the near plane while hundreds of metres
  // to one side. Avoid a full-screen cover for every such lamp.
  if(streetAir>0.){
    vec2 slope=abs(lens.xy)*(1.+abs(lens.zw));
    if(any(greaterThan(abs(v.xy)+min(v.z,0.)*slope,reach*sqrt(1.+slope*slope)))){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
  }
  // Recessed optics shine into air below the slab. Sample just below
  // the mounting plane, after culling, and fade before the last surveyed
  // eave. Keep the intensity of the actual bulb and the pool on the floor.
  if(streetAir>0.&&localCeiling.x>0.&&d<90.){
    float cover=1.-streetWeather(e.at-vec3(0.,.17,0.)).x;
    float indoor=cover*streetAir*(1.-smoothstep(54.,90.,d));
    // Spray blows in at the open ends. A snow squall in the street
    // should not create an equally dense scattering medium inside.
    carry*=1.-.82*indoor;
    vLight*=mix(1.,clamp(.00184/max(beam.x,.00008),.245,.94),indoor);
  }
  // Smaller than a pixel, the lamp itself says it all.
  if(-v.z>reach*1.25+clip.x){
    vec2 c=v.xy/-v.z/lens.xy-lens.zw,r=1.16*reach/(-v.z-reach*.8)/lens.xy;
    // Too small for the coarse grid of the halos.
    if(r.y*full.y<6.){gl_Position=vec4(2.,2.,2.,1.);return;}
    if(downlight<=.001)vSpan.z=showing(c*.5+.5,-v.z,clamp(1.5*e.radius/(-v.z*lens.y),.004,.05));
    gl_Position=vec4(c+corner*r,0.,1.);
  }else{
    if(downlight<=.001&&v.z<-clip.x){
      vec2 c=v.xy/-v.z/lens.xy-lens.zw;
      if(all(lessThan(abs(c),vec2(1.))))vSpan.z=showing(c*.5+.5,-v.z,.02);
    }
    gl_Position=vec4(corner,0.,1.);
  }
}`
const haloFragment = String.raw`
precision highp float;
precision highp int;
uniform highp sampler2D depthMap,phaseSums;
uniform vec2 full;
uniform vec4 beam;
flat in vec3 vAt,vLight,vAxis;
flat in vec4 vSpan;
flat in float downlight,carry;
layout(location=0) out vec4 outColor;
` + camera + String.raw`
vec4 upTo(float a){
  float x=clamp(a/3.14159265+.5,0.,1.)*255.;
  int i=int(min(x,254.));
  return mix(texelFetch(phaseSums,ivec2(i,0),0),texelFetch(phaseSums,ivec2(i+1,0),0),x-float(i));
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy)*COARSE+COARSE/2;
  vec2 uv=(vec2(q)+.5)/full;
  float depth=metres(texelFetch(depthMap,min(q,ivec2(full)-1),0).r);
  vec3 ray=mat3(observer)*viewRay(uv);
  float along=length(ray),wall=depth*along;ray/=along;
  vec3 to=vAt-observer[3].xyz;
  float b=dot(to,ray),off=sqrt(max(1e-6,dot(to,to)-b*b));
  if(off>=vSpan.y)discard;
  if(downlight>.001){
    // Integrate only the part of this shield's beam crossed by the
    // sightline, stopping at the visible depth. Four strata keep the
    // projected width stable at a grazing view and soften its cut-off.
    float chord=sqrt(max(.0,vSpan.y*vSpan.y-off*off));
    float a=max(0.,b-chord),endPoint=min(wall,b+chord);
    if(endPoint<=a)discard;
    // Importance sample about the closest approach, not at fixed
    // distances from the outer sphere. In s = sin(angle), the inverse
    // square falloff and dt/ds reduce to 1/(D sqrt(1-s²)).
    float core=sqrt(off*off+vSpan.x*vSpan.x+.29);
    vec2 lim=vec2(a-b,endPoint-b);
    lim*=inversesqrt(lim*lim+core*core);
    float ds=(lim.y-lim.x)*.25;
    // Scatter from spray is strongest inside the cone but below
    // the sealed lamp. It is still cut off at the first opaque face.
    float awash=0.;
    float total=0.;
    for(int j=0;j<4;j++){
      float s=lim.x+(.5+float(j))*ds;
      float inv=inversesqrt(max(1.e-6,1.-s*s));
      float t=b+core*s*inv;
      vec3 w=ray*t-to;
      float d2=dot(w,w);
      vec3 beamDir=w*inversesqrt(max(.036,d2));
      float mu=dot(beamDir,vAxis);
      float mask=smoothstep(.46,.86,mu)*max(0.,mu);
      float endFade=max(0.,1.-d2/(vSpan.y*vSpan.y));
      float phase=.039+.102*pow(max(0.,-dot(beamDir,ray)),3.);
      float sampleLight=mask*phase*endFade*endFade*inv;
      total+=sampleLight;
      float height=dot(w,vAxis);
      float mist=smoothstep(.38,3.2,height)*(1.-smoothstep(12.,21.,height));
      awash+=sampleLight*mist;
    }
    float left=exp(-.58*beam.x*max(0.,b));
    float shaft=total+carry*(.56*total+3.48*awash);
    outColor=vec4(vLight*(left*(ds/core)*shaft*beam.x*downlight),1.);
    return;
  }
  float D=max(off,vSpan.x*.5);
  // What stands in front of the source also shades the air before it.
  float open=mix(vSpan.z,1.,smoothstep(-1.5,1.5,wall-b));
  if(open<.004)discard;
  // Seen from the source, light along the ray is even over the angle, so the
  // sum over the grains' phase function can be looked up. Losses on the way and
  // the direction of the lamp are taken at the middle of that light.
  float from=atan(-b,D),upto=atan(min(wall,b+6.*vSpan.y)-b,D);
  vec4 sum=upTo(upto)-upTo(from);
  vec2 s=mix(sum.zw,sum.xy,beam.y);
  if(s.x<=0.)discard;
  float a=clamp(s.y/s.x,from,upto),t=b+D*tan(a);
  vec3 w=to-ray*t;float r=max(length(w),1e-3);
  float lobe=max(0.,-dot(vAxis,w/r))+.25*(1.-length(vAxis));
  float edge=1.-off*off/(vSpan.y*vSpan.y);
  // Light scattered a little aside still arrives, so less than half of the
  // extinction is lost to a halo.
  // A coloured volume in the open air in front of a fascia. The
  // diffuser itself and a lamp seen through a foreground wall must
  // never turn into a solid disc of colour.
  float exposed=smoothstep(.32,1.5,D/max(.13,vSpan.x));
  float veil=1.+carry*exposed*(1.05+1.32*edge);
  outColor=vec4(vLight*(lobe*s.x*exp(-.45*beam.x*(max(t,0.)+r))*beam.x*edge*edge*open*veil/D),1.);
}`.replaceAll('COARSE', String(COARSE))

/** Light that the lamps send to the ground, walls and snow around them, and where
 * it comes from. Drawn on the same coarse grid as the halos, so it must not know
 * the slope: that differs in every pixel, and rough snow would show the grid. */
const poolVertex = vertexHead + camera + sources + String.raw`
flat out vec3 vAt,vLight,vAxis;
uniform vec2 panelRows; // half-open range of fixed urban fixtures
flat out vec3 vSpan;     // radius, reach, local screen visibility
// The tangents between which a ball is seen along one axis of the view, where
// z runs ahead. The first is larger than the second when it lies behind.
vec2 seenFrom(float x,float z,float r){
  float d=length(vec2(x,z));
  if(d<=r*1.001)return vec2(-99.,99.);
  float a=atan(x,z),h=asin(r/d);
  if(a-h>1.55||a+h<-1.55)return vec2(1.,-1.);
  return vec2(tan(max(a-h,-1.55)),tan(min(a+h,1.55)));
}
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 to=e.at-observer[3].xyz,v=to*mat3(observer);
  float reach=min(sqrt(e.power/.12),90.);
  // Only fixed city diffusers. The side of the table is selected by
  // the producer; a headlamp can have the same size and direction.
  bool panel=float(gl_InstanceID)>=panelRows.x&&float(gl_InstanceID)<panelRows.y
       &&e.beat==0.&&e.radius>=.13&&e.radius<=2.2&&dot(e.axis,e.axis)>.045;
  vAt=e.at;vLight=e.color*e.power;vAxis=e.axis;
  vSpan=vec3(e.beat<0.?-e.radius:e.radius,reach,panel?1.:0.);
  gl_Position=vec4(2.,2.,2.,1.);
  if(reach<.6||v.z>reach)return;
  vec2 x=seenFrom(v.x,-v.z,reach),y=seenFrom(v.y,-v.z,reach);
  if(x.x>x.y||y.x>y.y)return;
  vec2 low=vec2(x.x,y.x)/lens.xy-lens.zw,high=vec2(x.y,y.y)/lens.xy-lens.zw;
  if((high.y-low.y)*full.y<10.||any(greaterThan(low,vec2(1.)))||any(lessThan(high,vec2(-1.))))return;
  gl_Position=vec4(clamp(mix(low,high,vec2(gl_VertexID&1,gl_VertexID>>1)),-1.,1.),0.,1.);
}`
const poolFragment = String.raw`
precision highp float;
precision highp int;
uniform highp sampler2D depthMap;
uniform vec2 full;
flat in vec3 vAt,vLight,vAxis;
flat in vec3 vSpan;
layout(location=0) out vec4 outColor;
layout(location=1) out vec4 outWay;   // direction times brightness, brightness
` + camera + String.raw`
void main(){
  ivec2 q=min(ivec2(gl_FragCoord.xy)*COARSE+COARSE/2,ivec2(full)-1);
  float far=texelFetch(depthMap,q,0).r;
  if(far>=.999999)discard;
  float eyeDepth=metres(far);
  vec3 P=worldAt((vec2(q)+.5)/full,eyeDepth),L=vAt-P;
  float d2=dot(L,L),d=sqrt(d2);
  if(d>=vSpan.y)discard;
  L/=max(d,1e-3);
  float window=1.-pow(d/vSpan.y,4.);
  float lobe=max(0.,-dot(vAxis,L))+.25*(1.-length(vAxis));
  if(vSpan.x<0.){
    // A full-cutoff lens does not illuminate the sky. Check two
    // intermediate depths across the bright core, where a flyover
    // or an enclosed loading bay can occlude the road below.
    lobe*=smoothstep(.19,.69,-dot(vAxis,L));
    if(lobe<.0001)discard;
    if(d>6.&&d<46.){
      mat3 axis=transpose(mat3(observer));
      for(int j=0;j<2;j++){
        vec3 v=axis*((P-observer[3].xyz)+L*d*(.28+.421*float(j)));
        if(v.z>=-clip.x)continue;
        vec2 uv=(v.xy/-v.z/lens.xy-lens.zw)*.5+.5;
        if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))continue;
        float depth=metres(texelFetch(depthMap,ivec2(uv*full),0).r);
        float gap=-v.z-depth;
        // An unrelated foreground object cannot block the lamp.
        float hit=smoothstep(.053+.0014*depth,.31+.0014*depth,gap)
          *(1.-smoothstep(.19*d+1.,.31*d+2.,gap));
        lobe*=1.-.91*hit;
      }
    }
  }
  vec3 sent=vLight*(lobe*window*window/(d2+vSpan.x*vSpan.x+.3));
  float bright=dot(sent,vec3(.2126,.7152,.0722));
  // Do this on the quarter-resolution pool, before the relief return.
  // A fascia can light the face of a post without shining through it.
  // Preserve the centre and halo of the source itself. Two short
  // brackets cover the path to the lens; spread the edge in metres
  // with source radius. Never interpret a passing foreground edge
  // several metres in front of the segment as part of its shadow.
  if(vSpan.z>.5&&bright>.037&&d>.72&&d<18.&&eyeDepth<63.){
    float weight=smoothstep(.037,.169,bright)*smoothstep(.72,1.58,d)
        *(1.-smoothstep(12.,18.,d))*(1.-smoothstep(38.,63.,eyeDepth));
    vec3 toLight=transpose(mat3(observer))*(L*d);
    vec3 eyeP=viewRay((vec2(q)+.5)/full)*eyeDepth;
    float unobstructed=1.;
    for(int j=0;j<2;j++){
      float fraction=j==0?.267:.594;
      vec3 v=eyeP+toLight*fraction;
      if(v.z>=-clip.x)continue;
      vec2 uv=(v.xy/-v.z/lens.xy-lens.zw)*.5+.5;
      vec2 rim=min(uv,1.-uv);
      float inside=smoothstep(0.,.023,min(rim.x,rim.y));
      if(inside<=0.)continue;
      float sampleZ=metres(texelFetch(depthMap,ivec2(uv*full),0).r);
      float gap=-v.z-sampleZ;
      float bias=.029+.0016*sampleZ;
      float width=.109+.39*fraction*vSpan.x+.007*d;
      float hit=smoothstep(bias,bias+width,gap)
            *(1.-smoothstep(.19*d+.32,.34*d+.57,gap));
      unobstructed*=1.-.526*inside*hit;
    }
    float keep=mix(1.,unobstructed,weight);
    sent*=keep;bright*=keep;
  }
  outColor=vec4(sent,1.);outWay=vec4(L*bright,bright);
}`.replaceAll('COARSE', String(COARSE))

/** The lamps themselves. One that is smaller than a pixel is drawn as large as
 * a pixel, with the light it has. By day a point that small would go unseen, so
 * marker lamps also dazzle the lens a little, with the same angle at any
 * distance. After dark their halos and the bloom take over. */
const coreVertex = vertexHead + camera + sources + seen + String.raw`
uniform float glare;
out vec2 vAcross;
flat out vec3 vCore,vGlare;
flat out float vWide;    // size of the drawn square against the lamp
void main(){
  Ember e=emberAt(gl_InstanceID);
  vec3 to=e.at-observer[3].xyz,v=to*mat3(observer);
  float d=max(.2,length(to));
  gl_Position=vec4(2.,2.,2.,1.);
  if(v.z>-clip.x*1.5)return;
  float share=length(e.axis),lobe=max(0.,-dot(e.axis,to/d))+.25*(1.-share);
  // Tangent of the angle that one drawn pixel covers.
  float pixel=2.*lens.y/full.y;
  // The burner of a marker lamp is smaller than its housing.
  float wide=max((e.radius<.13?.35:1.)*e.radius/-v.z,.9*pixel);
  vec2 c=v.xy/-v.z/lens.xy-lens.zw;
  if(any(greaterThan(abs(c),vec2(1.05))))return;
  // Windows and panels wide enough to be seen as such are drawn by their own
  // surface. A marker lamp has none.
  float small=e.radius<.13?1.:1.-smoothstep(.4,.9,e.radius/(-v.z*pixel));
  // Motorway tail guides are already resolved horizontally for a long
  // time after their 18–22 mm ribbons disappear between pixel rows.
  // Restore only part of the missing vertical coverage, in the frame
  // of the actual guide. Its halo, beam and brake power are unchanged.
  if(e.beat==.25&&e.radius>.15&&e.radius<.178&&e.color.r>3.9&&
     e.color.g<.19&&e.color.b<.05&&small<1.&&lobe>.58){
    float ribbon=1.-smoothstep(.42,1.16,.022/(-v.z*pixel));
    float recover=ribbon*smoothstep(.58,.94,lobe);
    if(recover>0.){
      vec3 side=vec3(e.axis.z,0.,-e.axis.x)*mat3(observer);
      vec2 axis=side.xy+side.z*(v.xy/-v.z);
      float extent=max(.001,length(axis));
      axis/=extent;
      float rx=mix(max(pixel*.91,extent*e.radius/-v.z),wide,small);
      float ry=mix(pixel*.84,wide,small);
      // A guide sits eighteen millimetres beyond its painted carrier.
      // Exclude a nearer blocker, even inside the broad marker depth bias.
      float there=metres(texelFetch(depthMap,ivec2(clamp((.5*c+.5)*full,vec2(0.),full-1.)),0).r);
      float visible=smoothstep(-.17,-.044,there+v.z);
      float weight=mix(.265*recover*visible,1.,small);
      float power=e.power*lobe*exp(-beam.x*d)/(d*d*3.14159*rx*ry);
      if(power*weight<.004)return;
      float cover=showing(c*.5+.5,-v.z,.0035)*weight;
      if(cover<=0.)return;
      vCore=e.color*min(power,400.)*cover;
      vGlare=vec3(0.);vWide=1.;
      vAcross=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
      vec2 span=axis*(rx*vAcross.x)+vec2(-axis.y,axis.x)*(ry*vAcross.y);
      gl_Position=vec4(c+2.4*span/lens.xy,0.,1.);
      return;
    }
  }
  if(small<=0.)return;
  float light=e.power*lobe*exp(-beam.x*d)/(d*d*3.14159*wide*wide);
  if(light<.004)return;
  float shows=showing(c*.5+.5,-v.z,.0035)*small;
  if(shows<=0.)return;
  vAcross=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
  vCore=e.color*min(light,400.)*shows;
  // Panels and windows shine to one side, marker lamps all around. Fades out
  // before the limit above, where a lamp is no longer drawn.
  float dazzle=glare*smoothstep(.004,.02,light)*(1.-smoothstep(.02,.2,share))*min(1.6,pow(.25*e.power/(beam.z*2200.),.35))*exp(-beam.x*d);
  vGlare=e.color*dazzle*shows;
  float span=max(2.4*wide,dazzle>.01?.0085+min(.03,.7/d):0.);
  vWide=span/(2.4*wide);
  gl_Position=vec4(c+vAcross*span/lens.xy,0.,1.);
}`
const coreFragment = String.raw`
precision highp float;
in vec2 vAcross;
flat in vec3 vCore,vGlare;
flat in float vWide;
layout(location=0) out vec4 outColor;
void main(){
  // A soft point with the light of an even disc of the lamp's own size.
  float r=dot(vAcross,vAcross),d=r*vWide*vWide*5.76;
  vec3 dazzle=vGlare*max(0.,.19*exp(-4.8*r)+1.05*exp(-34.*r)-.00157);
  outColor=vec4(vCore*max(0.,exp(-d)-.00315)+dazzle,1.);
}`

/** Adds both to the shaded frame. */
export const mistShader = String.raw`
precision highp float;
precision highp int;
in vec2 vUV;
layout(location=0) out vec4 outColor;
uniform sampler2D lit,halo,core;
uniform highp sampler2D depthMap;
uniform vec2 full;
` + camera + response + String.raw`
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy),size=textureSize(halo,0);
  float z=metres(texelFetch(depthMap,q,0).r);
  vec2 at=(vec2(q)+.5)/float(COARSE)-.5,f=fract(at);
  ivec2 i=ivec2(floor(at));
  vec3 sum=vec3(0.);float w=0.;
  for(int j=0;j<4;j++){
    ivec2 s=ivec2(j&1,j>>1),t=clamp(i+s,ivec2(0),size-1);
    float y=metres(texelFetch(depthMap,min(t*COARSE+COARSE/2,ivec2(full)-1),0).r);
    float k=(s.x==1?f.x:1.-f.x)*(s.y==1?f.y:1.-f.y)/(.02+abs(1./y-1./z)*min(y,z)*4.)+1e-5;
    sum+=texelFetch(halo,t,0).rgb*k;w+=k;
  }
  vec4 seen=texelFetch(lit,q,0);
  outColor=vec4(pack(unpack(seen.rgb)+sum/w+texelFetch(core,q,0).rgb),seen.a);
}`.replaceAll('COARSE', String(COARSE))

const HALOS = 3072,
  CORES = 8192,
  WIDE = 256
const optics = 'Apron • approach optics',
  finishes = 'Industrial finishes'

type Table = { texture: RawTexture; data: Float32Array; count: number; limit: number; from: Vector3 }

/** Finds the light sources of a site and draws the light they leave in the air. */
export class Haze {
  /** Locally streamed assemblies keep their own origins. A city can
   * update its storefronts without rebuilding the static airfield. */
  readonly local = new Set<{root:TransformNode,data:Float32Array,count:number,screenPools?:boolean}>()
  private panelStart = 0
  private panelEnd = 0
  /** Switches for measuring and comparing. */
  on = true
  halos = true
  cores = true
  pools = true
  /** Development: replaces parts of the simulated air. */
  trial?: Partial<Air>
  private readonly effects: { halo: Effect; core: Effect; pool: Effect }
  private readonly vao: WebGLVertexArrayObject
  /** Far groups count as one halo, but as separate lamps for as long as the
   * picture can tell them apart. */
  private readonly still: Record<'halo' | 'core', Table>
  private readonly live: Table
  // The independent city table prevents airport traffic from evicting
  // street lighting. It is already in curved world coordinates.
  private readonly streets: Table
  private readonly world = Matrix.Identity()
  private airport = false
  private hearth?: Hearth
  private signature = ''
  private place?: number
  private search?: Slices<void>
  private last = performance.now()
  private moving: { mesh: AbstractMesh; toSite: Matrix }[] = []
  private hidden: AbstractMesh[] = []
  private readonly site = Matrix.Identity()
  private readonly inverse = Matrix.Identity()
  private tick = 0
  private threshold = 0.008
  private readonly sums: RawTexture
  private readonly scene: Scene
  private readonly engine: Engine
  private readonly web: Web
  constructor(scene: Scene, engine: Engine, web: Web) {
    this.scene = scene
    this.engine = engine
    this.web = web
    const make = (vertexSource: string, fragmentSource: string, uniformsNames: string[]) =>
      engine.createEffect(
        { vertexSource, fragmentSource },
        { attributes: [], uniformsNames, uniformBuffersNames: [], samplers: ['depthMap', 'embers', 'phaseSums'], defines: '', fallbacks: null, onCompiled: null, onError: (_e: Effect, message: string) => console.error('Haze', message) } as never,
        engine,
      )
    const shared = ['lens', 'clip', 'observer', 'full', 'siteToWorld', 'beam', 'clock', 'chartCurve']
    this.effects = { halo: make(haloVertex, haloFragment, [...shared, 'streetAir', 'streetDew', ...cityWeatherUniforms]), core: make(coreVertex, coreFragment, [...shared, 'glare']), pool: make(poolVertex, poolFragment, [...shared, 'panelRows']) }
    this.vao = (engine._gl as WebGL2RenderingContext).createVertexArray()!
    this.sums = new RawTexture(sums(), 256, 1, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
    this.sums.name = 'Light • scattering'
    const table = (name: string, limit: number): Table => {
      const data = new Float32Array(limit * EMBER)
      const texture = new RawTexture(data, WIDE * 3, limit / WIDE, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
      texture.name = name
      return { texture, data, count: 0, limit, from: new Vector3(Infinity, 0, 0) }
    }
    this.still = { halo: table('Light • halos', HALOS), core: table('Light • lamps', CORES) }
    this.live = table('Light • moving lamps', HALOS)
    this.streets = table('Light • streets', 4 * WIDE)
  }
  get ready() {
    return this.effects.halo.isReady() && this.effects.core.isReady() && (!this.pools || this.effects.pool.isReady())
  }
  get count() {
    return { found: this.hearth?.size ?? 0, halos: this.still.halo.count, lamps: this.still.core.count, moving: this.live.count, streets: this.streets.count }
  }

  /** Look for sources again when the site or its buildings have changed. */
  private look(site: TransformNode) {
    // One search ends before the next begins, unless its site is gone.
    if (this.search && this.place === site.uniqueId) return
    const meshes = this.scene.meshes.filter((m) => m.material && (m.material.name === optics || m.material.name === finishes))
    const signature = site.uniqueId + '/' + this.web.staticRevision + '/' + meshes.length
    if (signature === this.signature) return
    this.signature = signature
    if (this.place !== site.uniqueId) {
      this.show()
      this.moving = []
      this.hearth = undefined
    }
    this.place = site.uniqueId
    this.search = this.survey(meshes)
  }
  /** A large port takes much longer than one frame. What was found before stays
   * until all of it is known. */
  private *survey(meshes: AbstractMesh[]): Slices<void> {
    const list: number[] = [],
      hidden: AbstractMesh[] = [],
      moving: { mesh: AbstractMesh; toSite: Matrix }[] = []
    for (const mesh of meshes) {
      // A departing settlement can stay resident while the new one opens.
      // Keep the buildings that are individually culled by their detail level.
      if (mesh.isDisposed() || mesh.parent?.isEnabled() === false) continue
      const toSite = mesh.computeWorldMatrix(true).multiply(this.inverse)
      if (mesh.material!.name === optics) {
        hidden.push(mesh)
        if (mesh.getVertexBuffer('position')?.isUpdatable()) moving.push({ mesh, toSite })
        else this.lamps(mesh, toSite, (v) => list.push(...v))
      } else if (!/ (fittings|services|motion)$/.test(mesh.name)) this.windows(mesh as Mesh, toSite, list)
      yield
    }
    for (const { embers, matrices, count } of this.web.glowing())
      for (let i = 0; i < count; i++) placeEmbers(embers, matrices, i * 16, list)
    yield
    const hearth = yield* Hearth.from(list)
    this.show()
    this.hidden.push(...hidden)
    this.moving = moving
    this.hearth = hearth
    this.still.halo.from.x = this.still.core.from.x = Infinity
  }
  /** Marker lamps are drawn as four corners around one place. */
  private lamps(mesh: AbstractMesh, toSite: Matrix, add: (v: number[]) => void) {
    const p = mesh.getVerticesData('position'), rgb = mesh.getVerticesData('color'), uv = mesh.getVerticesData('uv')
    if (!p || !rgb || !uv) return
    const at = new Vector3()
    const radius = mesh.metadata?.chartLamps === true ? -0.12 : 0.12
    for (let i = 0; i < p.length / 3; i += 4) {
      Vector3.TransformCoordinatesFromFloatsToRef(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], toSite, at)
      const [r, g, b] = [0, 1, 2].map((j) => Math.pow(rgb[i * 3 + j], 2.2)), k = 1 / Math.max(1e-3, 0.2126 * r + 0.7152 * g + 0.0722 * b)
      // Red warning lights on towers and cranes have 2000 candela at most.
      const power = Math.min(candelaOf(uv[i * 4 + 2]), g + b < 0.25 * r ? 2000 : Infinity)
      // Four times the candela: a source without an axis sends a quarter each way.
      add([at.x, at.y, at.z, 4 * power, r * k, g * k, b * k, radius, 0, 0, 0, uv[i * 4 + 3]])
    }
  }
  /** District walls say in their finish which of them have windows. About a
   * tenth of the rooms are lit, and glass is three quarters of the wall. */
  private windows(mesh: Mesh, toSite: Matrix, list: number[]) {
    const p = mesh.getVerticesData('position'), finish = mesh.getVerticesData('uv2'), index = mesh.getIndices()
    const places = mesh.thinInstanceCount ? mesh.thinInstanceGetWorldMatrices() : []
    if (!p || !finish || !index || !places.length) return
    // Rooms on the ice worlds are lit colder, as in the finish itself.
    const season = (mesh.material as unknown as { _vectors2?: Record<string, { x: number }> })._vectors2?.season
    const cold = (season?.x ?? 0) > 0.5
    const kindling = new Kindling(1e9)
    for (let i = 0; i < index.length; i += 3) {
      const kind = Math.round(finish[index[i] * 2 + 1])
      const light = kind === 1 || kind === 2 ? 400 * 0.08 : kind === 9 ? 400 * 0.12 : kind === 7 ? 600 : 0
      if (light) kindling.add(p, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3, cold ? [0.56, 0.84, 1] : [0.92, 0.7, 0.45], light)
    }
    const embers = kindling.take()
    if (!embers.length) return
    for (const place of places) placeEmbers(embers, place.multiply(toSite).m, 0, list)
  }

  /** The old sprites stand in whenever this stage does not draw. */
  private show() {
    for (const mesh of this.hidden) mesh.isVisible = true
    this.hidden.length = 0
  }

  private prepareStreets(){
    const {data:d,limit}=this.streets
    let n=0
    this.panelStart=this.panelEnd=0
    if(this.on&&this.local.size&&this.ready){
      for(const {root,data,count,screenPools} of this.local){
        if(n===limit)break
        if(!count||!root.isEnabled())continue
        const m=root.computeWorldMatrix(true).m
        const take=Math.min(count,limit-n)
        let first=n
        if(screenPools){
          // One fixture table per capital. During a handoff, retain
          // the exact same admissions and keep the two tables adjacent
          // without allocating a staging array or an extra draw.
          if(this.panelEnd===0)this.panelStart=this.panelEnd=n
          first=this.panelEnd
          if(first<n)d.copyWithin((first+take)*EMBER,first*EMBER,n*EMBER)
          this.panelEnd+=take
        }
        n+=take
        for(let i=0;i<take;i++){
          const at=i*EMBER,j=(first+i)*EMBER
          for(let t=3;t<EMBER;t++)d[j+t]=data[at+t]
          for(let t=0;t<3;t++){
            d[j+t]=m[t]*data[at]+m[t+4]*data[at+1]+m[t+8]*data[at+2]+m[t+12]
            d[j+t+8]=m[t]*data[at+8]+m[t+4]*data[at+9]+m[t+8]*data[at+10]
          }
        }
      }
    }
    this.streets.count=n
    if(n)this.streets.texture.update(d)
  }

  /** Before the scene is drawn: choose what to draw from this place. */
  prepare(site: TransformNode | undefined, eye: Vector3) {
    const active = this.on && !!site?.isEnabled() && this.web.usable && this.ready
    if (active) {
      // A survey spans frames. Each mesh must use the same origin and
      // orientation as its world matrix, including during a fast turn.
      this.site.copyFrom(site!.computeWorldMatrix(true))
      this.site.invertToRef(this.inverse)
      if (this.tick++ % 30 === 0 || this.place !== site!.uniqueId) this.look(site!)
    }
    const now = performance.now(),
      gap = now - this.last
    this.last = now
    // Slow frames take larger pieces, or the search would take minutes there.
    if (active && this.search && advance(this.search, Math.min(100, Math.max(3, gap * 0.15)))) this.search = undefined
    for (const mesh of this.hidden) mesh.isVisible = !active
    // The street survey is ready independently of ray geometry. Keep
    // the lamp table usable during arrival and acceleration-tree updates.
    this.prepareStreets()
    this.airport = active && !!this.hearth
    this.active = this.airport || this.streets.count>0
    if (!this.airport){this.live.count=0;return}
    const at = Vector3.TransformCoordinates(eye, this.inverse)
    // A few metres change nothing for a far group, but near ones split. In
    // fast flight the two lists take turns.
    for (const [kind, fine, turn] of [['halo', 0.03, 0], ['core', 0.0015, 4]] as const) {
      const t = this.still[kind]
      if (t.from.x !== Infinity && (this.tick % 8 !== turn || Vector3.DistanceSquared(at, t.from) < 4)) continue
      t.from.copyFrom(at)
      t.count = this.hearth!.pick([at.x, at.y, at.z], fine, t.data, t.limit)
      t.texture.update(t.data)
    }
    let n = 0
    for (const { mesh, toSite } of this.moving)
      if (mesh.isEnabled()) this.lamps(mesh, toSite, (v) => n < HALOS && this.live.data.set(v, n++ * EMBER))
    this.live.count = n
    if (n) this.live.texture.update(this.live.data)
  }
  active = false

  /** Halos, lamps or their light on surfaces into the bound target, which is
   * cleared first. */
  draw(kind: 'halo' | 'core' | 'pool', air: Air, depth: InternalTexture, full: readonly [number, number], time: number, see: (e: Effect) => void, share = 1) {
    const { engine } = this,
      gl = engine._gl as WebGL2RenderingContext
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
    if (kind === 'pool') gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0])
    if (!{ halo: this.halos, core: this.cores, pool: this.pools }[kind]) return
    const effect = this.effects[kind]
    const now = { ...air, ...this.trial }
    engine.enableEffect(effect)
    engine.setAlphaMode(Constants.ALPHA_ONEONE)
    engine.depthCullingState.depthTest = false
    engine.depthCullingState.cull = false
    see(effect)
    effect._bindTexture('depthMap', depth)
    effect.setFloat2('full', full[0], full[1])
    effect.setMatrix('siteToWorld', this.site)
    effect.setFloat('chartCurve', 0.5 / RADIUS)
    const { lamp, ground, glare } = adaptation(now)
    effect.setFloat4('beam', 3.912 / Math.max(5, now.sight_m), now.forward, share * (kind === 'pool' ? lamp * ground : lamp), this.threshold)
    effect.setFloat('clock', time % (2 * Math.PI))
    if (kind === 'core') effect.setFloat('glare', glare)
    if (kind === 'halo') effect._bindTexture('phaseSums', this.sums.getInternalTexture())
    engine.applyStates()
    engine.bindVertexArrayObject(this.vao, null as never)
    const emit=(table:Table)=>{
      if(!table.count)return
      effect._bindTexture('embers', table.texture.getInternalTexture())
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, table.count)
    }
    if(this.airport){
      if(kind==='halo')effect.setFloat('streetAir',0)
      if(kind==='pool')effect.setFloat2('panelRows',0,0)
      emit(this.still[kind==='core'?'core':'halo'])
      emit(this.live)
    }
    if(this.streets.count){
      const night=dusk(now.sunHeight)
      const wet=Math.max(now.precipitation, Math.min(1,4800/Math.max(5,now.sight_m)))
      const sigma=3.912/Math.max(5,now.sight_m)
      // Dust and condensation catch light locally. Only change the
      // emitter's scattering integral. The weather and flight visibility
      // remain the same outside the illuminated volume.
      const scatter=kind==='halo'
      const density=scatter?sigma+night*(.00072+.0007*wet):sigma
      const gain=scatter?streetHalo(sigma,night,wet):kind==='pool'?ground*(1+.36*night):1
      effect.setMatrix('siteToWorld',this.world)
      if(kind==='pool')effect.setFloat2('panelRows',this.panelStart,this.panelEnd)
      if(scatter){
        effect.setFloat('streetAir',night)
        effect.setFloat('streetDew',Math.min(1,wet*.84+now.cloud*.16))
      }
      effect.setFloat4('beam',density,now.forward,share*lamp*gain,this.threshold)
      emit(this.streets)
    }
    ;(engine as unknown as { _unbindVertexArrayObject(): void })._unbindVertexArrayObject()
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
  }
  dispose() {
    this.show()
    for (const t of Object.values(this.still)) t.texture.dispose()
    this.live.texture.dispose()
    this.streets.texture.dispose()
    this.sums.dispose()
    this.effects.halo.dispose()
    this.effects.core.dispose()
    this.effects.pool.dispose()
    ;(this.engine._gl as WebGL2RenderingContext).deleteVertexArray(this.vao)
  }
}
