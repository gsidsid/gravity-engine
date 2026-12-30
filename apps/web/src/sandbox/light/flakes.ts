import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.alpha'
import { cityWeatherShader, cityWeatherUniforms } from '../citykit/glazing/rainShadow'
import { airflowGLSL, airUniforms } from '../particles/airflow'
import { camera, opening, response } from './glsl'
import { beamProfile } from '../citykit/mobility/motor/beamSpan'
import { lampLimit } from './lamps'
import { deposits, liquids, type Deposit, type Liquid } from './matter'
import { share, shells } from './swarm'

// Flakes, drops and grains in the air, drawn over the finished frame: a
// temporal filter would thin out anything this small and fast. They hang in
// the moving air by absolute time, so a seek shows the same ones again.

/** What is in the air around the lens. Strengths are 0 to 1. */
export type Airborne = {
  rain: number
  /** Matter that falls, and matter that the wind lifts from the ground. */
  snow: number
  drift: number
  falling: Deposit
  loose: Deposit
  liquid: Liquid
  /** Place of the lens in the chart, and how far the air has moved. Metres. */
  at: [number, number, number]
  run: [number, number, number]
  /** Velocity of the air past the lens, scene axes, metres per second. */
  past: [number, number, number]
  seconds: number
  /** Strength of the whole effect, 0 above the weather. */
  amount: number
}
export const stillSky = (): Airborne => ({
  rain: 0, snow: 0, drift: 0,
  falling: deposits.snow, loose: deposits.snow, liquid: liquids.water,
  at: [0, 0, 0], run: [0, 0, 0], past: [0, 0, 0], seconds: 0, amount: 0,
})

/** Real flakes outnumber these by far. The further shells hold clumps that stand
 * in for many, and each covers for its neighbours. Per shell: size, then gain
 * for flakes, drops and grains. */
const clump = [1, 1.7, 2.8], gains = { flake: [13, 10, 8], drop: [12, 9, 8], grain: [24, 14, 12] }
const triple = (v: number[]) => `vec3(${v.map((x) => x.toFixed(2)).join()})`

const vertex =
  `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
` +
  cityWeatherShader +
  airflowGLSL +
  opening +
  String.raw`
uniform mat4 view,projection,toSite,observer;
uniform vec3 at[3];        // chart place less the run of the air, wrapped per shell
uniform vec3 past,sunward,sunLight,skyLight;
uniform vec4 blend;        // rain, falling, loose, strength
uniform vec4 fallen,loose; // colour, speed of fall
uniform vec4 plan;
uniform float seconds,period,shutter,pixel,mapped,cabin,dropFall;
uniform vec4 lampFrom[${lampLimit}],lampTo[${lampLimit}];
uniform vec3 lampColor[${lampLimit}];
uniform vec4 lampPair[${lampLimit}];
${beamProfile}
uniform float lamps;
uniform sampler2D roof;
out vec2 spot;
out vec4 tint;
out float away;
flat out float stretch;
float dice(uint n){n=(n<<13u)^n;n=n*(n*n*15731u+789221u)+1376312589u;return float(n&0x7fffffffu)/2147483647.;}
// Nearest rate that comes round exactly once the clock wraps.
float whole(float rate,float unit){return max(1.,floor(rate*period/unit+.5))*unit/period;}
void main(){
  int id=gl_VertexID/6,corner=gl_VertexID%6,shell=id%3;
  vec2 q=corner==0||corner==3?vec2(-1.):corner==1?vec2(1.,-1.):corner==2||corner==4?vec2(1.):vec2(-1.,1.);
  uint s=uint(id)*4u+17u;
  vec3 seat=vec3(dice(s),dice(s+1u),dice(s+2u));
  float pick=dice(s+3u)*(blend.x+blend.y+blend.z),other=dice(s*7u+5u);
  float cube=shell==0?${shells[0]}.:shell==1?${shells[1]}.:${shells[2]}.;
  bool drop=pick<blend.x,low=pick>=blend.x+blend.y;
  gl_Position=vec4(2.,2.,2.,1.);
  spot=vec2(0.);tint=vec4(0.);away=0.;stretch=1.;
  vec4 stuff=low?loose:fallen;
  float fall=whole((drop?dropFall:stuff.w)*(.75+.5*other),cube);
  vec3 w=seat*cube;
  // Low matter hops along the surface instead of falling.
  w.y-=seconds*fall;
  if(!drop){
    // Flakes sway as they fall. Drops do not.
    float phase=seconds*whole(1.1+other,6.2831853)+other*40.;
    w+=vec3(cos(phase),.3*sin(2.*phase),sin(phase+1.3))*(low?.07:.11);
  }
  vec3 p=mod(w-at[shell]+.5*cube,cube)-.5*cube;
  vec3 eye=observer[3].xyz;
  bool onRoad=false;
  if(mapped>.5){
    vec3 site=(toSite*vec4(eye+p,1.)).xyz;
    vec2 uv=(site.xz-plan.xy)/plan.zw;
    if(all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
      float top=textureLod(roof,uv,0.).r;
      // Open ground is level with the origin of the site.
      if(low&&top<-100.)top=0.;
      if(low){
        // Most grains travel within a hand's breadth of the ground.
        float hop=.03-.22*log(max(.004,seat.y))*(.4+other);
        onRoad=true;
        p.y+=top+hop*(.6+.4*sin(seconds*whole(2.+3.*other,6.2831853)+other*50.))-site.y;
      }else if(top>site.y+.3)return;
    }
  }
  p=airAside(eye+p)-eye;
  if(localCeiling.w>0.){
    // Wind-carried grit has a bed. Without a surveyed surface, do not
    // turn sand or tyre spray into a second full-height blizzard.
    vec2 street=streetWeather(eye+p);
    if(low&&!onRoad){
      if(street.y < -1.4 || street.y > 9.)return;
      float rise=.031-.143*log(max(.003,seat.y))*(.5+other);
      p.y+=rise*(.64+.36*sin(seconds*whole(2.+3.*other,6.2831853)+other*50.))-street.y;
      street=streetWeather(eye+p);
    }
    if(street.x<dice(s+23u))return;
  }
  float d=length(p);
  if(d<max(.8,cabin)||d>.5*cube)return;
  vec4 air=airAt(eye+p);
  // 'past' holds the mean wind already.
  vec3 speed=past+air.xyz-airWind.xyz-vec3(0.,low?0.:fall,0.);
  vec3 c=mat3(view)*p;
  if(c.z>-.2)return;
  // Radii in metres. Flakes clump, drops are thin.
  float size=(drop?.0016:low?.0012:mix(.0012,.0038,other*other))*${triple(clump)}[shell];
  float unit=pixel*-c.z;
  // Out of focus close to the lens.
  float blur=.0025*max(0.,2.6-d);
  float wide=sqrt(size*size+blur*blur+.64*unit*unit);
  vec3 v=mat3(view)*speed;
  vec2 along=(v.xy-c.xy*(v.z/c.z))*(drop||low?shutter:shutter*.45);
  float path=length(along);
  // A longer streak would be too faint to see.
  if(!drop&&!low){float most=.05+.03*d;if(path>most){along*=most/path;path=most;}}
  vec2 axis=path>1e-5?along/path:vec2(0.,1.);
  float tall=wide+.5*min(path,.8);
  c.xy+=axis*q.y*tall+vec2(-axis.y,axis.x)*q.x*wide;
  // What a small still flake covers fully is spread over all it covers now.
  float cover=size*size*3.14/(4.*wide*tall)*(drop?${triple(gains.drop)}:low?${triple(gains.grain)}:${triple(gains.flake)}*(1.+.8*blend.y))[shell];
  float edge=smoothstep(.8,1.5,d)*(1.-smoothstep(.36*cube,.5*cube,d));
  if(shell>0)edge*=smoothstep(.10*cube,.17*cube,d);
  vec3 ray=p/d;
  float toward=max(0.,dot(ray,sunward));
  // From below one sees the unlit side, dark against the sky.
  float lit=mix(1.9,1.1,smoothstep(-.3,.7,ray.y));
  // A drop shows a small upside-down picture of what is around it.
  vec3 light=drop?skyLight*1.6+sunLight*(.01+.6*pow(toward,24.)):
    stuff.rgb*(skyLight*lit+sunLight*(.08+.32*pow(toward,5.)));
  for(int i=0;i<${lampLimit};i++){
    if(float(i)>=lamps)break;
    vec3 A=lampFrom[i].xyz-eye-p,D=lampTo[i].xyz-lampFrom[i].xyz;
    vec4 mount=lampPair[i];
    if(mount.w!=0.){
      float span=length(D),reach=lampFrom[i].w+span;
      if(dot(A,A)>(reach+1.)*(reach+1.))continue;
      vec3 aim=D/max(.001,span),side=normalize(mount.xyz);
      vec3 upright=normalize(cross(aim,side))*sign(mount.w);
      A-=max(0.,mount.w-1.)*aim;
      float weight=0.;
      for(int k=0;k<2;k++){
        vec3 delta=A+(k==0?-mount.xyz:mount.xyz);
        float d2=dot(delta,delta);
        float flux=beamFlux(delta,aim,side,upright,mount.w<0.);
        weight+=flux*(1.-smoothstep(.46,1.,sqrt(d2)/reach))/(d2+.047);
      }
      light+=(drop?vec3(.3):stuff.rgb)*lampColor[i]*(.04*weight);
      continue;
    }
    vec3 L=A+D*clamp(-dot(A,D)/max(1e-6,dot(D,D)),0.,1.);
    float l2=dot(L,L),reach=lampFrom[i].w;
    float window=max(0.,1.-l2*l2/(reach*reach*reach*reach));
    light+=(drop?vec3(.3):stuff.rgb)*lampColor[i]*.08*window*window/(l2+lampTo[i].w*lampTo[i].w+.01);
  }
  // Hot gas melts and dries whatever it carries off.
  tint=vec4(light*opened(),min(drop?.42:.92,cover)*edge*blend.w*(1.-smoothstep(.2,.75,air.w)));
  stretch=tall/wide;spot=vec2(q.x,q.y*stretch);away=-c.z;
  gl_Position=projection*vec4(c,1.);
}`

const fragment =
  `#version 300 es
precision highp float;
precision highp int;
layout(location=0) out vec4 outColor;
in vec2 spot;
in vec4 tint;
in float away;
flat in float stretch;
uniform highp sampler2D depthMap;
uniform vec2 screen;
uniform float exposure;
` +
  camera +
  response +
  String.raw`
void main(){
  float gap=metres(textureLod(depthMap,gl_FragCoord.xy/screen,0.).r)-away;
  if(gap<=0.)discard;
  // Soft all round, and fainter towards the ends of a streak.
  float r=length(vec2(spot.x,max(0.,abs(spot.y)-(stretch-1.))));
  float a=tint.a*(1.-smoothstep(.1,1.,r))*(1.-.6*pow(abs(spot.y)/stretch,2.))*1.35*smoothstep(0.,.08,gap);
  if(a<.002)discard;
  outColor=vec4(pack(toneCurve(tint.rgb*exposure)),a);
}`

export class Flakes {
  private readonly effect: Effect
  private readonly engine: Engine
  constructor(engine: Engine) {
    this.engine = engine
    this.effect = engine.createEffect(
      { vertexSource: vertex, fragmentSource: fragment },
      {
        attributes: [],
        uniformsNames: [
          'view', 'projection', 'toSite', 'observer', 'at', 'past', 'sunward', 'sunLight', 'skyLight', 'blend', 'fallen',
          'loose', 'plan', ...cityWeatherUniforms, 'seconds', 'period', 'shutter', 'pixel', 'mapped', 'cabin', 'dropFall', 'lampFrom', 'lampTo',
          'lampColor', 'lampPair', 'lamps', 'clip', 'screen', 'exposure', ...airUniforms,
        ],
        uniformBuffersNames: [],
        samplers: ['roof', 'depthMap', 'meter'],
        defines: '',
        fallbacks: null,
        onCompiled: null,
        onError: (_: Effect, errors: string) => console.error('Light • flakes: ' + errors),
        indexParameters: null,
      },
      engine,
    )
  }

  /** Draw over whatever is bound. `set` fills in the camera and the light. */
  draw(sky: Airborne, set: (effect: Effect) => void) {
    const { engine, effect } = this
    const count = share(sky)
    if (!count || !effect.isReady()) return
    engine.enableEffect(effect)
    engine.setState(false)
    engine.setDepthBuffer(false)
    engine.setDepthWrite(false)
    engine.setAlphaMode(Constants.ALPHA_COMBINE)
    const { falling, loose, liquid, past } = sky
    effect.setFloat4('blend', sky.rain, sky.snow, sky.drift, sky.amount)
    effect.setFloat4('fallen', ...falling.fresh, falling.falls)
    effect.setFloat4('loose', ...loose.fresh, loose.falls)
    effect.setFloat('dropFall', liquid.falls)
    effect.setFloat3('past', ...past)
    set(effect)
    engine.bindBuffers({}, null, effect)
    engine.drawArraysType(Constants.MATERIAL_TriangleFillMode, 0, count * 6)
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    engine.setDepthBuffer(true)
    engine.setDepthWrite(true)
  }
  dispose() {
    this.effect.dispose()
  }
}
