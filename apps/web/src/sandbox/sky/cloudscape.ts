import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import type { Engine } from '@babylonjs/core/Engines/engine'
import '@babylonjs/core/Engines/Extensions/engine.multiRender'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { Matrix, type Vector3, type Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import { cloudGround } from './shade'
import { region, cloudBlock, cloudGrid, cloudTurns } from './handoff.ts'

// Noise that repeats without a seam, drawn once by the graphics processor.
const noise = `
precision highp float;precision highp int;
varying vec2 vUV;
uniform float slice,kind;
uvec3 mixed(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;
  v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;
}
vec3 chance(vec3 c,float n){return vec3(mixed(uvec3(mod(c,n))+uvec3(uint(n)*7u,3u,11u))>>8u)/16777216.;}
// One at the middle of a cell, zero half way to the next.
float cells(vec3 p,float n){
  p*=n;vec3 c=floor(p),f=p-c;float near=9.;
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 o=vec3(x,y,z),d=o+chance(c+o,n)-f;near=min(near,dot(d,d));
  }
  return 1.-min(1.,sqrt(near));
}
float slope(vec3 c,vec3 f,vec3 o,float n){return dot(chance(c+o,n)*2.-1.,f-o);}
float waves(vec3 p,float n){
  p*=n;vec3 c=floor(p),f=p-c,u=f*f*f*(f*(f*6.-15.)+10.);vec2 k=vec2(0.,1.);
  return mix(mix(mix(slope(c,f,k.xxx,n),slope(c,f,k.yxx,n),u.x),mix(slope(c,f,k.xyx,n),slope(c,f,k.yyx,n),u.x),u.y),
             mix(mix(slope(c,f,k.xxy,n),slope(c,f,k.yxy,n),u.x),mix(slope(c,f,k.xyy,n),slope(c,f,k.yyy,n),u.x),u.y),u.z);
}
float puffs(vec3 p,float n){return .6*cells(p,n)+.27*cells(p+.31,n*2.)+.13*cells(p+.67,n*4.);}
float swirl(vec3 p,float n){
  float s=0.,a=.55;
  for(int i=0;i<4;i++){s+=a*waves(p+.17*float(i),n);n*=2.;a*=.5;}
  return clamp(.5+.72*s,0.,1.);
}
void main(){
  vec3 p=vec3(vUV,slice);
  if(kind<.5){
    // Rounded heads on a turbulent body, then two finer sets of heads.
    float body=swirl(p,4.),head=puffs(p,4.);
    gl_FragColor=vec4(clamp(.62*head+.62*body-.02,0.,1.),puffs(p+.2,9.),puffs(p+.4,20.),swirl(p+.6,8.));
  }else if(kind<1.5){
    gl_FragColor=vec4(puffs(p,5.),swirl(p,6.),puffs(p+.5,12.),1.);
  }else{
    p.z=.37;
    // Where clouds stand: clusters, wide clearings, tall ones, single heads.
    vec3 bend=vec3(swirl(p+.1,5.),swirl(p+.7,5.),0.)*.09;
    gl_FragColor=vec4(puffs(p+bend,9.),swirl(p,3.),cells(p+bend+.21,6.),puffs(p+bend*.4+.5,23.));
  }
}`

/** The three textures that every cloud is made of. */
export type Cloudscape = { base: BaseTexture; fine: BaseTexture; map: BaseTexture; ready: boolean }

export function createCloudscape(scene: Scene): Cloudscape {
  const engine = scene.getEngine()
  const quad = new EffectRenderer(engine)
  const wrapper = new EffectWrapper({
    engine,
    name: 'cloud noise',
    fragmentShader: noise,
    uniformNames: ['slice', 'kind'],
    samplerNames: [],
    useShaderStore: false,
  })
  const target = (size: number, depth: number) =>
    engine.createRenderTargetTexture(depth ? { width: size, height: size, depth } : size, {
      generateDepthBuffer: false,
      // Rebinding a layer resolves the previous one. Allocate the pyramid
      // now, but build it only after every slice of the volume is drawn.
      createMipMaps: true,
      generateMipMaps: false,
      type: Constants.TEXTURETYPE_UNSIGNED_BYTE,
      format: Constants.TEXTUREFORMAT_RGBA,
      samplingMode: Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,
      label: 'clouds',
    })
  const targets: [RenderTargetWrapper, number][] = [
    [target(128, 128), 128],
    [target(64, 64), 64],
    [target(512, 0), 0],
  ]
  const [base, fine, map] = targets.map(([t]) => {
    const texture = new BaseTexture(scene, t.texture)
    texture.wrapU = texture.wrapV = texture.wrapR = Constants.TEXTURE_WRAP_ADDRESSMODE
    return texture
  })
  const made: Cloudscape = { base, fine, map, ready: false }
  wrapper.effect.executeWhenCompiled(() => {
    targets.forEach(([t, depth], kind) => {
      for (let i = 0; i < Math.max(1, depth); i++) {
        engine.bindFramebuffer(t, 0, undefined, undefined, true, 0, i)
        quad.setViewport()
        quad.applyEffectWrapper(wrapper)
        wrapper.effect.setFloat('slice', depth ? (i + 0.5) / depth : 0)
        wrapper.effect.setFloat('kind', kind)
        quad.draw()
      }
      t.texture!.generateMipMaps = true
      engine.unBindFramebuffer(t)
    })
    quad.restoreStates()
    quad.dispose()
    wrapper.dispose()
    scene.resetCachedMaterial()
    made.ready = true
  })
  return made
}

export const cloudUniforms = [
  'cloudBody',
  'cloudStyle',
  'cloudLook',
  'cloudLean',
  'cloudKind',
  'cloudMiddle',
  'cloudCell',
  'cloudBend',
  'cloudSteps',
  'tick',
  'planetKm',
]
export const cloudSamplers = ['cloudBase', 'cloudFine', 'cloudMap']

/** What the drawn sky tells the light below it. */
export type CloudCover = {
  map: BaseTexture
  /** Base and top in km, share of the sky, evenness. */ body: Vector4
  /** Tall, span, bite, water. */ style: Vector4
  /** Rolls, anvil, veil, standing waves. */ kind: Vector4
  /** The lens in the chart that the wind moves, and its height, km. */ lens: Vector3
  /** The clouds as this frame's camera sees them, once they are drawn. */ view?: CloudView
  /** The middle of the planet from the lens, metres, and the height of the lens. */ planet?: Vector4
  /** The planet with its air and clouds, where it takes over from the drawn ground:
   * from the first of these distances, and alone beyond the second, km. */ land?: {
    camera: Camera
    light: BaseTexture
    toScreen: Matrix
    reach: readonly [number, number]
    /** How much of that counts already. */ amount: number
  }
}
export type CloudView = {
  camera: Camera
  /** Light, and the share of what lies behind that comes through. */ light: BaseTexture
  /** Mean distance in km, times the share that the cloud covers. In green what the
   * high ice covers, and in blue the weighted distance to the cloud front. */ away: BaseTexture
  /** World directions to the picture. */ toScreen: Matrix
}
const covers = new WeakMap<Scene, CloudCover>()
export const cloudCoverOf = (scene: Scene) => covers.get(scene)
export const setCloudCover = (scene: Scene, cover: CloudCover) => covers.set(scene, cover)

// Kilometres throughout. `origin` is the lens in the chart that the wind moves,
// its y the height above the sea.
export const clouds = `${cloudGround}
${region}
uniform highp sampler3D cloudBase,cloudFine;
uniform float cloudSteps,tick;
uniform vec4 cloudLook;    // firm, shear, glow, shade
uniform vec2 cloudLean;    // how far the wind has pushed the tops, km
uniform float cloudBend;    // half the curvature of the planet, per km
uniform vec4 cloudMiddle;  // base and top in km, cover, heaps
uniform float cloudCell;   // size of those heaps, km
// High on the round of a head, low in the folds between them.
float crease=.5;
// Wind that is faster higher up leans a cloud over and draws its shapes out.
const vec2 lee=vec2(.83,.5578);
vec3 drawn(vec3 q,float h,float much){
  float along=dot(q.xz,lee),s=cloudLook.y;
  q.xz+=lee*(along/(1.+much*s)-along-.55*s*h*(cloudBody.y-cloudBody.x));
  return q;
}
// Share of full water at a point; h is its height in the layer.
float bodyAt(vec3 q,float h,vec3 g,float lod,out float edge){
  float k=h/max(.05,g.y),wide=smoothstep(0.,.65,g.z);
  // Heaps narrow towards their tops, a flat sheet stays full up to its lid.
  float even=smoothstep(.4,1.,cloudBody.w*(1.-cloudKind.y));
  float profile=1.28*smoothstep(0.,.8,g.x)-mix(k*sqrt(k),k*k*k*k*k,even)-1.3*smoothstep(mix(.62,.84,even),1.,h)*(1.-smoothstep(.6,1.,wide));
  if(k>=1.2)profile=0.;
  // The tower swells and narrows on its way up and opens into the ice. Bulges
  // kilometres wide push its sides in and out, which only shows near the sides.
  if(g.z>.2&&h>0.&&h<.85){
    float side=g.z-.44-.14*smoothstep(.05,.45,h)+.14*smoothstep(.4,.72,h);
    if(side>.26)profile=1.7;
    else if(side>-.26)profile=max(profile,.5+4.5*side+1.35*(textureLod(cloudBase,q*vec3(.05,.065,.05)+.2,lod).g-.5));
  }
  edge=0.;
  float ice=0.;
  // Where a storm meets the lid of the weather it runs out flat to all sides,
  // thinner and more torn the further it gets.
  if(g.z>0.&&h>.42&&h<1.&&profile<1.25){
    // Its underside comes down to the tower like a funnel.
    float under=.9-.28*wide*wide-.2*smoothstep(.4,.75,g.z),plate=smoothstep(under,under+.1,h)*(1.-smoothstep(.92,1.,h));
    float most=1.25*sqrt(wide)*plate;
    if(most>.12){
      vec4 f=textureLod(cloudBase,q*vec3(.045,.1,.045),lod),e=textureLod(cloudBase,q*vec3(.17,.2,.17)+.4,lod);
      ice=smoothstep(.0,.75,most-.62*(1.-f.g)-.38*(1.-e.r));
      // An edge above one says that nothing is carved from it.
      if(ice>.8*max(0.,profile)){crease=.25+.3*f.g+.3*e.r;edge=2.;return .5*ice;}
    }
  }
  if(profile<=0.||h<=0.){edge=2.;return .5*ice;}
  // Water condenses at one height, so the lowest part goes straight down to a
  // level base instead of closing to a ball.
  // Large clouds sag and billow below.
  float heavy=smoothstep(.35,.7,cloudStyle.y),low=max(0.,.3-k);
  q.y+=low*low*mix(1.7,.5,heavy)*g.y*(cloudBody.y-cloudBody.x);
  q=drawn(q,h,1.3);
  // A high lens sees several repeats of the 7.3 km volume. Bend the
  // billows along two longer, oblique waves in the advected chart.
  // Their slope stays below .4 so neighbouring heads stay in order.
  // The view and sunlight probes use this same continuous displacement.
  vec2 swell=abs(fract(mat2(.044,.021,-.027,.046)*q.xz)-.5);
  q.xz+=2.4*(smoothstep(0.,.5,swell)-.5);
  vec4 n=textureLod(cloudBase,q*vec3(.137,.173,.137),lod);
  // Small clouds have small heads, and those of a storm are kilometres wide.
  float small=1.-smoothstep(.3,.85,cloudStyle.y);
  if(small>.05)n=mix(n,textureLod(cloudBase,q*vec3(.31,.36,.31)+.6,lod+1.),.7*small);
  float shape=1.35*(.44*n.r+.33*n.g+.23*n.b)-.16;
  crease=.55*n.g+.45*n.b;
  // A level base, hanging a little lower here and there.
  float sag=mix(.05,.2,heavy)*(1.-n.g);
  float foot=smoothstep(sag,sag+.03+.08*n.b,h);
  float d=shape-(1.-min(1.,profile*foot));
  // No gap may open where the tower meets its ice.
  if(.5*ice>d){edge=2.;return .5*ice;}
  edge=d;
  return d;
}
float densityAt(vec3 q,float h,vec3 g,float lod,float t){
  float edge;
  float d=bodyAt(q,h,g,lod,edge);
  if(d<=0.)return 0.;
  if(edge>1.)return d*.2;
  if(d<.75){
    float f=max(0.,lod-1.);
    q=drawn(q,h,4.)*.913;
    vec4 n=textureLod(cloudFine,q*1.55+vec3(.13,.4,.7),f);
    // Heads above, shreds below.
    float carve=mix(n.g,1.-n.r,smoothstep(.04,.24,h));
    if(t<20.)carve=mix(carve,mix(1.-textureLod(cloudFine,q*5.3,f+1.).r,carve,.62),1.-smoothstep(8.,20.,t));
    crease-=.5*(1.-.6*g.z)*(carve-.5)*(1.-smoothstep(6.,24.,t));
    d-=cloudStyle.z*(1.-.5*g.z)*(1.-smoothstep(.0,.75,d))*carve*mix(.9,2.1,(1.-smoothstep(5.,24.,t)));
  }
  return clamp(d*mix(5.5,3.2,smoothstep(1.,12.,t))*mix(.2,1.5,cloudLook.x),0.,1.);
}
float lobeOf(float c,float g){return (1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);}
// Along a ray the height above a round world is y + e*t + a*t*t.
// On the rising side of the ray, avoid subtracting nearly equal
// numbers when looking down from the roof of a bank.
float rising(float rise,float e,float a){
  float s=sqrt(max(0.,e*e+4.*a*rise));
  return e<0.?(s-e)/max(2.*a,1e-9):2.*rise/max(1e-5,e+s);
}
// First forward crossing of a height, or -1 if the ray misses.
float crossing(float y,float e,float H,float a){
  float rise=H-y;
  if(rise>0.)return rising(rise,e,a);
  if(rise==0.)return 0.;
  float s=e*e+4.*a*rise;
  return e<0.&&s>=0.?-2.*rise/max(1e-5,sqrt(max(0.,s))-e):-1.;
}
// A grazing ray can leave the bank, cross clear air below it and
// meet it again. Keep both intervals, xy then zw, clipped to sight.
vec4 intervals(float y,float e,float a,float bottom,float top,float limit){
  bool blocked=e<0.&&e*e>=4.*a*y;
  if(y<=bottom&&blocked)return vec4(limit);
  float start=y<=bottom?rising(bottom-y,e,a):y>top?crossing(y,e,top,a):0.;
  if(start<0.||start>=limit)return vec4(limit);
  float end=min(limit,rising(top-y,e,a));
  if(y>bottom&&e<0.){
    float down=crossing(y,e,bottom,a);
    if(down>=0.&&down<end){
      // The two crossings of the base add up to -e/a. There is
      // no return through the solid planet or on a vertical ray.
      float back=blocked?end:-e/max(a,1e-9)-down;
      return vec4(start,down,min(back,end),end);
    }
  }
  return vec4(start,end,end,end);
}
// At tangency the two crossings coincide. Trace that as one continuous
// bank until at least 30% of the path to the second one is clear air.
float separation(vec4 layer){
  return layer.z<layer.w?1.-smoothstep(0.,.7,layer.y/max(.001,layer.z)):0.;
}
// What the clouds alone let through, without the air that veils far ones.
float cloudGap=1.;
// Where the first cloud on a ray begins, in km.
float cloudFront=1e3;
// The film turns plain white soon above 1. Bright cloud nears that slowly and
// shade falls off faster, so that the shapes stay visible. Night stays as it is.
vec3 settled(vec3 light,vec3 skyC){
  light/=1.+.26*dot(light,vec3(.3333));
  float most=max(light.r,max(light.g,light.b));
  return light*mix(1.,.97*(1.-exp(-pow(most/.95,1.45)))/max(most,1e-4),smoothstep(.02,.2,skyC.g));
}
// Light that the clouds send to the lens, already dimmed, and the share of what
// lies behind that still comes through. \`away\` is their mean distance.
vec4 cloudLight(vec3 origin,vec3 d,float limit,float shift,vec3 sunC,vec3 skyC,vec3 floorC,vec3 toSun,float rain,float sight,out float away){
  away=limit;
  float bottom=cloudBody.x,top=cloudBody.y,deep=top-bottom,y=origin.y,e=d.y,a=(1.-e*e)*cloudBend;
  cloudGap=1.;cloudFront=1e3;
  if(cloudBody.z<=.01||cloudSteps<1.)return vec4(0.,0.,0.,1.);
  #ifdef ORBITAL_BANK
  vec4 layer=intervals(y,e,a,bottom,top,min(limit,180.));
  #else
  vec4 layer=intervals(y,e,a,bottom,top,min(limit,95.));
  #endif
  float start=layer.x,separated=separation(layer);
  float finish=min(layer.z<layer.w?layer.w:layer.y,start+55.+(layer.z-layer.y)*separated);
  if(finish<=start)return vec4(0.,0.,0.,1.);
  // Drops scatter every colour alike, and light from all around evens them out.
  sunC=mix(sunC,vec3(dot(sunC,vec3(.3,.5,.2))),mix(.5,1.,cloudBody.w*cloudBody.z));
  float cosine=dot(d,toSun);
  // Once scattered, a few times, and so often that it has no direction left.
  vec3 lobes=vec3(min(2.6,.62*lobeOf(cosine,.72)+.38*lobeOf(cosine,-.22)),min(1.8,.75*lobeOf(cosine,.42)+.3),1.)*vec3(.36,.34,.36);
  // From high above there is little air in front of the clouds. Those far off
  // are left to the view of the whole planet.
  float lofty=smoothstep(4.,11.,y);
  float trans=1.,mean=0.,t=start,fade=mix(.018+.42/sight,.004,lofty);
  #ifdef ORBITAL_BANK
  // The orbital atmosphere integrates the air from the hit to the lens.
  fade=0.;
  #endif
  vec3 sum=vec3(0.);
  // Short steps left: every edge is walked slowly, clear air in strides.
  int slow=0;
  // Starting the ray as much as 80 m ahead can skip the whole cloud
  // between the eye and its underside. Keep the distant jitter, but
  // integrate the water at the eye from the start of the first interval.
  float distantStart=smoothstep(0.,.24,start);
  // Looking down from orbit, extra clear air above the deck must not
  // move the samples through a cloud or change their footprint. Beyond
  // 9 km grow the stride from entry. Keep true range for light and haze.
  float airAbove=smoothstep(.54,.8,-e)*max(0.,start-9.);
  t+=(.05+.014*(t-airAbove))*shift*1.6*distantStart;
  int most=int(cloudSteps);
  // At a steep angle the fast search can step across a whole bright
  // edge. Use shorter strides from above within the same step budget.
  float overhead=smoothstep(.28,.68,-e)*smoothstep(.9,3.5,y);
  // From far above a deep deck the clear stride can exceed a kilometre.
  // A short head near its base then disappears between two samples. Save
  // that reach in the empty air above the tallest possible head instead.
  // A spreading anvil has its own profile and can fill the whole layer.
  float survey=overhead*smoothstep(8.,24.,start)*smoothstep(2.,4.,deep)
    *smoothstep(.6,.9,cloudBody.z)*(1.-smoothstep(0.,.01,cloudKind.y));
  float span=deep/max(.25,-e);
  float pitch=max(.125,.025*span);
  if(survey>0.){
    // ground() caps tall at one and bodyAt() admits no water at k >= 1.2.
    // The tangent descends at least as fast as the curved sightline.
    float even=cloudBody.w*(1.-cloudKind.y);
    float peak=mix(1.-exp(-1.15*cloudStyle.x),.9,smoothstep(.4,1.,even));
    t=max(t,start+survey*span*max(0.,1.-1.2*max(.05,peak)));
  }
  float stride=(1.+.6*smoothstep(3.,8.,deep))*mix(1.,.86,overhead);
  // In a deep storm looking down, a seemingly empty stride can jump
  // across an entire bank at the lens. Spend more of the same budget
  // nearby. The logarithmic search below still targets the far boundary.
  #ifndef ORBITAL_BANK
  float closeStorm=smoothstep(.8,2.,deep)*smoothstep(12.,40.,cloudStyle.w)
    *smoothstep(.12,.36,-e);
  #endif
  for(int i=0;i<most;i++){
    if(t>=finish||trans<.02)break;
    if(separated>0.&&t>=layer.y){
      // Skip clear air once. The far interval keeps the remaining
      // sample budget, accumulated light and transmittance.
      float jump=layer.z,farStart=smoothstep(0.,.24,jump);
      start=mix(start,jump,separated);
      distantStart=mix(distantStart,farStart,separated);
      t=mix(t,jump+(.05+.014*jump)*shift*1.6*farStart,separated);
      slow=0;separated=0.;airAbove=0.;
      if(t>=finish)break;
    }
    // A storm is so deep that a ray needs longer strides to leave it.
    float stepSize=(.036+.0135*(t-airAbove))*stride;
    #ifndef ORBITAL_BANK
    stepSize*=mix(1.,.43,closeStorm*(1.-smoothstep(.35,.75,t)));
    #endif
    float walk=stepSize;
    if(slow>0)walk*=mix(1.,.5,smoothstep(.25,.8,trans));
    // Cross the base in roughly 10 m of height at a time. Sample
    // each interval at its midpoint and clip the last one. Restore
    // full jitter further along the ray to break up distant edges.
    float distant=smoothstep(.08,.2,t);
    float small=min(walk,(.01+.08*t)/max(.6,abs(e)));
    walk=mix(min(finish-t,mix(small,walk,distant)),walk,distantStart);
    float at=t+walk*mix(.5,shift,smoothstep(.12,.26,t))*(1.-distantStart);
    vec3 q=origin+d*at;
    float height=y+e*at+a*at*at;
    float h=(height-bottom)/deep;
    q.xz-=cloudLean*h;
    vec3 g=ground(q.xz);
    q.y=height;
    // The ice that a storm spreads is soft and wide, and hides nothing small.
    bool spread=g.z>0.&&h>.62;
    // Give the foot of a possible head a finer search. Scale the return
    // step too, or it can jump right back across the same thin edge.
    float foot=survey*(1.-smoothstep(.27,.56,h))*smoothstep(.18,.32,g.x);
    walk*=mix(1.,min(1.,1.5*pitch/stepSize),foot);
    // One stride back must stay short enough to be walked again in small steps.
    float back=walk*1.5;
    // Its thin edge keeps short strides, or it frays into rows of dots.
    if(spread&&trans<.75)walk*=1.+distantStart;
    float lod=clamp(log2(walk*9.)-.6,0.,4.);
    float rho=0.;
    #ifdef ORBITAL_BANK
    float kept=1.;
    #else
    float kept=mix(1.,localCloud(t),lofty);
    #endif
    if(kept>0.&&h>0.&&(g.x>0.||g.z>0.))rho=kept*densityAt(q,h,g,lod,t);
    if(rho<=0.){
      // Between the low heads of a storm and its ice there is nothing to miss.
      bool open=cloudKind.y>.5&&h>1.3*g.y&&h<.4&&g.z<.2;
      float stretch=max(stepSize,walk)*(open?4.5:g.x<=0.&&(g.z<=0.||h<.42&&g.z<.2)?3.2:1.6);
      stretch=mix(stretch,min(stretch,pitch),foot);
      // The steps left must reach the end of the layer, or far clouds come and go
      // with the height of the lens.
      t+=slow>0?walk:max(stretch,(t+2.7)*log((finish+2.7)/(t+2.7))/float(most-i));
      slow--;
      continue;
    }
    if(slow<=0){
      slow=4;
      if(i>0){t=max(start,t-back);continue;}
    }
    slow=4;
    float folds=mix(mix(.8,.38,cloudLook.x),mix(1.15,1.4,cloudLook.x),smoothstep(.22,.66,crease));
    // Water between here and the sun, in steps that double.
    float wet=0.,far=.07,before=0.;
    // What lies behind much cloud adds little, and a flat sheet is even inside.
    int rays=trans>.6?5:trans>.25?4:3;
    if(cloudBody.w>.6)rays=3;
    if(spread){rays=2;far=.32;}
    int near=g.z>0.?3:2;
    float grow=rays>4?2.3:rays>3?3.04:rays>2?5.29:4.;
    for(int j=0;j<rays;j++){
      vec3 s=q+toSun*(before+far)*.5;
      float hs=(s.y-bottom)/deep,edge;
      if(hs>1.)break;
      s.xz-=cloudLean*(hs-h);
      // The first steps stay under the same part of the cloud.
      float w=bodyAt(s,hs,j<near?g:ground(s.xz),lod+.5+.4*float(j),edge);
      wet+=clamp(w*2.6,0.,1.)*(far-before);
      before=far;far*=grow;
    }
    wet*=cloudStyle.w*mix(.3,1.1,cloudLook.w);
    float sigma=rho*cloudStyle.w*mix(.55,1.,rho);
    vec3 deepness=vec3(exp(-wet),exp(-wet*.22),1./(1.+.3*wet));
    // The thinnest edge has too little water to send much light aside.
    float direct=dot(lobes,deepness);
    float over=clamp(1.-h/max(.1,g.y),0.,1.)*g.x;
    // Ice at the top is white in every light.
    float icy=smoothstep(0.,.5,g.z)*smoothstep(.36,.6,h);
    vec3 dome=mix(skyC,vec3(1.35*dot(skyC,vec3(.3,.5,.2))),icy);
    vec3 light=3.1*cloudLook.z*folds*sunC*direct*(1.-.7*rain)+mix(2.6,.8,cloudLook.w)*folds*dome*(.42+.58*h)/(1.+1.5*cloudLook.w*over*mix(1.,1.8,rain))+1.5*folds*floorC*(1.-.8*h);
    // White has no room left for shape. Folds and the side below stay a little darker.
    float shaped=(.74+.4*smoothstep(.25,.7,crease))*mix(.74,1.,smoothstep(.0,.5,h));
    light=settled(light,skyC)*mix(1.,min(1.,shaped),smoothstep(.02,.2,skyC.g)*(1.-.6*g.z));
    float pass=exp(-sigma*walk);
    float seen=exp(-at*fade);
    // Far clouds dissolve into the air that lies in front of them.
    float share=trans*(1.-pass);
    sum+=share*seen*light;
    mean+=share*at;
    trans*=pass;
    if(trans<.97)cloudFront=min(cloudFront,at);
    // Thin cloud never turns solid and would take every step there is.
    t+=walk*(1.+1.4*distant*(1.-smoothstep(.05,.35,rho*cloudStyle.w*walk*6.)));
  }
  float solid=1.-trans;
  if(solid<.002)return vec4(0.,0.,0.,1.);
  away=mean/solid;
  trans=clamp((trans-.035)/.965,0.,1.);
  cloudGap=trans;
  return vec4(sum,1.-(1.-trans)*exp(-away*fade));
}

// The map repeats after a few kilometres, which would line the heads up in rays
// towards the horizon. So the next patch of sky shows it turned another way.
float headsAt(vec2 q,float lod,float patch_){
  float a=patch_<1.?textureLod(cloudMap,q,lod).r:0.;
  return patch_>0.?mix(a,textureLod(cloudMap,mat2(.36,.933,-.933,.36)*q*1.13+.37,lod).r,patch_):a;
}
// One height of heaps or folds, size in km. They change size as the low clouds
// do, by one pattern fading into another.
float heaps(vec2 q,float size,float lod,float patch_){
  float octave=log2(size/.45),whole=floor(octave+.001),part=smoothstep(.1,.9,octave-whole);
  // The map holds five heads across, so this many km are one whole map.
  q/=.45*exp2(whole)*9.;
  float a=headsAt(q,lod,patch_);
  return part>.004?mix(a,headsAt(q*.5,lod,patch_),part):a;
}
// What changes slowly in the middle layer: how much stands at a place, and how
// its heaps are bent, so that a ray needs it only once.
struct Middle{float c;vec4 wide;vec4 fold;};
Middle placeAt(vec2 q){
  vec4 wide=textureLod(cloudMap,q*.0061+.17,2.),fold=textureLod(cloudMap,mat2(.6,.8,-.8,.6)*q*.021,2.);
  float place=.62*wide.g+.38*fold.g,cover=cloudMiddle.z;
  float gap=clamp(1.-cover,.004,.996);
  return Middle(smoothstep(-.16,.2,place-(.5+.24*(pow(gap,.14)-pow(1.-gap,.14)))),wide,fold);
}
// Water above a point in the middle layer, 0 to about 1.
float waterOver(Middle m,vec2 q,float lod){
  vec4 wide=m.wide,fold=m.fold;
  float c=m.c;
  vec2 bent=q+.35*vec2(fold.g,wide.r)+7.*(vec2(wide.a,wide.r)-.5);
  // Waves in the wind set the heaps in rows, more here than there. Their distance
  // stays about a kilometre: if it followed the weather, far rows would slide.
  float row=.5+.5*sin(dot(bent,vec2(.83,.5578))*5.984+5.*fold.g);
  float grain=heaps(bent,cloudCell,lod,smoothstep(.44,.56,fold.r))+.16*(row-.5)*smoothstep(.35,.6,wide.g);
  float mackerel=smoothstep(.30,.62,grain-.28*(1.-c))*c;
  float sheet=c*(.62+.5*fold.g+.25*(grain-.4));
  return mix(sheet,mackerel,smoothstep(.12,.6,cloudMiddle.w));
}
float middleAt(vec2 q,float lod){return waterOver(placeAt(q),q,lod);}
// Lens clouds do not drift, so they stand in the chart of the ground.
float lensAt(vec2 q){
  vec2 w=vec2(dot(q,lee),dot(q,vec2(-lee.y,lee.x)));
  vec4 a=textureLod(cloudMap,w*vec2(.019,.0085)+.43,3.);
  return smoothstep(.72-.3*cloudKind.w,1.02-.3*cloudKind.w,a.b+.25*(a.g-.5));
}
// A thin sheet at one height: its light, and what it lets through. Water above
// and towards the sun is compared, which is enough to round a small heap.
vec4 sheetLight(float water,float sunside,float thick,float heapy,float cosine,vec3 sunC,vec3 skyC,vec3 floorC,float t,float fade){
  if(water<=.002)return vec4(0.,0.,0.,1.);
  float depth=water*thick,wet=mix(water,sunside,.7)*thick;
  float forward=min(2.4,.6*lobeOf(cosine,.72)+.4*lobeOf(cosine,-.2));
  // A small heap is lit from all sides. A wide sheet only passes on what comes
  // through, so it turns grey as it thickens.
  float wide=1.-heapy;
  vec3 light=cloudLook.z*sunC*(.62*forward*exp(-wet*.9)+mix(1.25,.55,wide)*exp(-wet*.24)+mix(.5,.16,wide)/(1.+.4*wet))+mix(1.25,.95,wide)*skyC+.35*floorC;
  light=settled(light,skyC);
  float pass=exp(-depth),seen=exp(-t*fade);
  return vec4((1.-pass)*seen*light,1.-(1.-pass)*seen);
}
// The middle layer near the lens, with room inside: heaps have crowns and hollow
// feet, a sheet has a soft top and hangs in folds. A ship can sink into it.
vec4 middleLight(vec3 origin,vec3 d,vec2 interval,inout int used,float shift,float bottom,float top,float heapy,vec3 sunC,vec3 skyC,vec3 floorC,vec3 toSun,float fade,out float away){
  float y=origin.y,e=d.y,a=(1.-e*e)*cloudBend,deep=top-bottom;
  float start=interval.x,finish=min(interval.y,start+20.);
  away=0.;
  vec4 none=vec4(0.,0.,0.,1.);
  // A few centimetres next to the lens must not spend half the walk
  // before it reaches the far bank. Keep a sample every 12.5 m here.
  float count=clamp((finish-start)*80.,1.,18.);
  // Close to the lens the steps are short, and each is longer than the last.
  float grow=pow((finish+.25)/(start+.25),1./count);
  if(grow<=1.)return none;
  float thick=mix(5.5,2.6,heapy)*1.9/deep,cosine=dot(d,toSun),wide=1.-heapy;
  // In an unbroken deck, billows can change the density but should not
  // concentrate all the water into a few metres. Its underside receives
  // diffuse light from the surrounding cloud even where the sun is hidden.
  float deck=smoothstep(.55,.94,cloudMiddle.z)*(1.-smoothstep(.22,.8,heapy));
  // Inside a continuous layer the nearby droplets share scattered
  // light. A single sun probe otherwise modulates almost every pixel
  // as we cross the bright and dark sides of the same small billow.
  // Leave the exterior profile, density and shadow column unchanged.
  float surround=.82*deck*smoothstep(0.,.075,min(y-bottom,top-y));
  float crownDepth=mix(.05,.25,deck),footDepth=mix(.05,.24,deck),falloff=mix(.7,.5,deck);
  float forward=min(2.4,.6*lobeOf(cosine,.72)+.4*lobeOf(cosine,-.2));
  // What changes slowly is looked up now and then, and evenly between.
  float ahead=(start+.25)*grow*grow*grow-.25;
  Middle place,here=placeAt(origin.xz+d.xz*start),next=placeAt(origin.xz+d.xz*ahead);
  float trans=1.,mean=0.,from=start,begin=start,idle=9.;
  vec3 sum=vec3(0.);
  for(int i=0;used<44&&from<finish;i++){
    used++;
    if(from>=ahead){
      here=next;begin=ahead;
      ahead=(ahead+.25)*grow*grow*grow-.25;
      next=placeAt(origin.xz+d.xz*ahead);
    }
    // Long steps look for a heap, short ones go through it. A long one that lands
    // in a heap is taken again, or the heap would show the steps as a comb.
    float walk=min(finish-from,(from+.25)*(grow-1.)),near_=.07+.035*from;
    bool close=idle<3.&&i<32;
    if(close)walk=min(walk,near_);
    float t=from+walk*mix(shift,.5,.8*smoothstep(4.,14.,from));
    if(max(here.c,next.c)<=.002){from+=walk;continue;}
    float m=clamp((t-begin)/(ahead-begin),0.,1.);
    place=Middle(mix(here.c,next.c,m),mix(here.wide,next.wide,m),mix(here.fold,next.fold,m));
    vec3 q=origin+d*t;
    q.y=y+e*t+a*t*t;
    float h=(q.y-bottom)/deep,lod=clamp(log2(max(t*.0022,.2*walk)/max(.1,cloudCell)*56.),0.,7.);
    float w=waterOver(place,q.xz,lod);
    if(w<=.01){from+=walk;idle++;continue;}
    if(!close&&i<32&&walk>1.3*near_){idle=0.;continue;}
    from+=walk;idle=0.;
    float small=min(1.4,max(.5,cloudCell));
    // Looking down on a rain deck used to expose the same sunlit head
    // every 2 km. Carry all three scales of detail with the regional
    // folds. These channels already travel with the wind and vary over
    // several kilometres. Leave the water column and its depth in place.
    vec3 curl=vec3(place.fold.r,place.fold.b,place.wide.a)-.5;
    vec3 head=q/small+1.25*curl;
    // Finer than the steps are long: frames with other steps add up.
    vec4 n=textureLod(cloudBase,head*vec3(.42,.5,.42),clamp(log2(max(walk*12.,t*.25)),0.,5.));
    // Billows of all sizes stand on a sheet, and hang from it more softly.
    float lumps=clamp((.55*n.r+.45*n.g-.38)*3.2,0.,1.);
    // Vary the base in the cloud chart to break up the ruler-straight
    // edge that would otherwise run along the horizon.
    // A continuous deck keeps more of its depth. Otherwise its entire
    // ceiling can run past the lens in a single frame of fast flight.
    float lift=(.34*smoothstep(.3,.7,place.fold.b)+.12*(1.-w))*(1.-deck);
    h=(h-lift)/(1.-lift);
    if(h<=0.)continue;
    float crown=mix(.45+.5*lumps,.2+.45*w+.42*lumps,heapy),foot=mix(.22-.2*lumps*w,.42-.18*w-.42*lumps*w,heapy);
    float room=h>.35?(h-.35)/max(crownDepth,crown-.35):(.35-h)/max(footDepth,.35-foot);
    // Shreds are torn from the rim, not from the middle.
    if(walk<.7){
      // The lens is near enough for the shreds of single heads.
      vec4 f=textureLod(cloudFine,head*1.5,clamp(log2(walk*5.),0.,3.));
      n.b=mix(n.b,.55*f.r+.45*f.g,.75*(1.-smoothstep(.3,.7,walk)));
    }
    float body=1.1*w+.05-.45*(1.-w)*heapy-falloff*room*room-(1.-n.b)*mix(.5*(1.-.5*w),1.15*(1.-.35*w),heapy)+.3*heapy;
    float near=1.-smoothstep(5.,18.,t);
    float edge=mix(mix(.45,.3,heapy)*(1.-.4*near),mix(.68,.52,heapy),deck);
    float rho=smoothstep(-.25*deck,edge,body)*smoothstep(0.,mix(.22,.45,deck),h)*(1.-smoothstep(mix(.85,.5,deck),1.,h));
    if(rho<=.003)continue;
    // An individual heap ends at its crown. In a continuous deck sunlight
    // still travels through the water above a thin patch. Integrate a
    // linearly thinning cap, limiting the depth once it is optically thick.
    // Using just the density here flashes the entire sky at the upper edge.
    float cap=max(0.,.96-h);
    float column=mix(rho*max(0.,crown-h),min(.22,.87*cap*cap),deck);
    float over=column*deep/max(.3,toSun.y);
    float side=waterOver(place,q.xz+toSun.xz/max(.22,toSun.y)*min(.5*deep,.3*cloudCell),lod);
    float wet=1.5*thick*(.5*over*w+.35*side*column*deep);
    float ambient=.55+.6*clamp(h,0.,1.)+1.02*deck*(1.-smoothstep(.12,.72,h));
    vec3 light=cloudLook.z*sunC*(.62*forward*exp(-wet*.9)+mix(1.25,.55,wide)*exp(-wet*.24)+mix(.5,.16,wide)/(1.+.4*wet))+mix(1.25,.95,wide)*skyC*ambient+.35*floorC*(1.3-clamp(h,0.,1.));
    // Fade only the two fine light variations toward their midpoint
    // over the first 255 metres. Keep the gradient through the layer.
    float scatter=surround*(1.-smoothstep(.035,.255,t));
    float foldLight=mix(.42+.66*smoothstep(.28,.72,.6*n.b+.4*n.r),.75,scatter);
    light=settled(light,skyC)*mix(1.,foldLight,.9*heapy*near)*mix(1.,mix(.6,1.,smoothstep(.05,.7,h)),heapy);
    // Each head has a bright side and a dark one, or a near heap would be one smooth blot.
    if(near>0.){
      // Use the same displacement for both ends of the sunlight probe.
      const vec3 scale_=vec3(.7,.84,.7);
      vec3 fold_=head*scale_;
      float lod_=clamp(log2(max(walk*16.,t*.4)),0.,5.);
      vec2 a_=textureLod(cloudBase,fold_,lod_).rg-textureLod(cloudBase,fold_+toSun*(.11*scale_),lod_).rg;
      float sideLight=mix(.5+.65*smoothstep(-.16,.16,dot(a_,vec2(.6,.4))),.825,scatter);
      light*=mix(1.,sideLight,near*mix(.4,1.,heapy));
    }
    float share=trans*(1.-exp(-rho*thick*walk));
    sum+=share*exp(-t*fade)*light;
    mean+=share*t;trans-=share;
    if(trans<.97)cloudFront=min(cloudFront,t);
    if(trans<.02)break;
  }
  float solid=1.-trans;
  if(solid<.002)return none;
  away=mean/solid;
  return vec4(sum,1.-solid*exp(-away*fade));
}
// Every layer in one direction, nearest first. \`still\` is the lens in the chart
// of the ground, \`origin\` in the one that the wind moves.
vec4 allClouds(vec3 origin,vec3 still,vec3 d,float limit,float shift,vec3 sunC,vec3 skyC,vec3 floorC,vec3 toSun,float rain,float sight,out float away){
  vec4 low=cloudLight(origin,d,limit,shift,sunC,skyC,floorC,toSun,rain,sight,away);
  bool middling=cloudMiddle.z>.01,standing=cloudKind.w>.01;
  if(!middling&&!standing)return low;
  float a=(1.-d.y*d.y)*cloudBend,fade=.012+.2/sight,cosine=dot(d,toSun);
  float heapy=smoothstep(.12,.6,cloudMiddle.w),bottom=cloudMiddle.x,top=max(cloudMiddle.y,bottom+max(.3,min(.8,.62*cloudCell)*heapy));
  float H=mix(bottom,top,.4),t=crossing(origin.y,d.y,H,a);
  fade=mix(fade,.004,smoothstep(4.,11.,origin.y));
  #ifdef ORBITAL_BANK
  fade=0.;
  #endif
  float front=cloudFront,mean=0.;
  vec4 mid=vec4(0.,0.,0.,1.);
  sunC=mix(sunC,vec3(dot(sunC,vec3(.3,.5,.2))),.7);
  vec2 way=toSun.xz/max(.18,toSun.y);
  if(middling&&(low.a>.004||origin.y>bottom)){
    // A patch can be optically thick even when it is the only one on
    // the chart. Admit its light and opacity together as the first
    // percent of cover grows into a scattered layer.
    float forming=smoothstep(.01,.03,cloudMiddle.z);
    // A distant sheet can still be visible through clear air below a
    // nearby heap. Each keeps its own entry distance and the two walks
    // together use at most 44 steps.
    vec4 layer=intervals(origin.y,d.y,a,bottom,top,min(limit,240.));
    float second=separation(layer);
    if(layer.z<layer.w){
      // As the two banks meet, extend the first walk through the gap.
      // Do not charge the same water to both walks.
      layer.y=mix(layer.y,layer.w,smoothstep(.5,1.,layer.y/max(.001,layer.z)));
      layer.z=max(layer.z,min(layer.y,layer.x+20.));
    }
    int used=0;
    for(int pass=0;pass<2;pass++){
      vec2 interval=pass==0?layer.xy:layer.zw;
      if(interval.x>=interval.y||mid.a<.02||(pass>0&&second<=0.))break;
      // A sparse layer is mostly openings in the volume. Flattening it
      // to the mean water column closes those openings even from directly
      // overhead. Keep its carved edges until they leave the local view.
      // Dense decks and rays along the horizon still take the short walk.
      float broken=(1.-smoothstep(.25,.55,cloudMiddle.z))*smoothstep(.54,.8,-d.y);
      float flat_=mix(smoothstep(16.,28.,interval.x),smoothstep(60.,110.,interval.x),broken),at=0.;
      vec4 part=vec4(0.,0.,0.,1.);
      cloudFront=1e3;
      if(flat_<1.)part=middleLight(origin,d,interval,used,shift,bottom,top,heapy,sunC,skyC,floorC,toSun,fade,at);
      float mark=pass==0?t:rising(H-origin.y,d.y,a);
      // A distant deck has thickness. At a tangent to its mean height
      // the usual square root would swing the sample across kilometres
      // of cloud and then drop the whole sheet. Over the vertical depth
      // H-bottom on either side, continue the root along its tangent.
      // As the ray clips less of the deck, sample nearer the crown.
      // Both the value and slope still match at full coverage.
      float coverage=1.;
      if(flat_>0.&&pass==0&&origin.y>top&&d.y<0.){
        float penetration=d.y*d.y+4.*a*(H-origin.y),width=4.*a*(H-bottom);
        if(penetration<width){
          float visible=smoothstep(-width,width,penetration);
          mark=(-d.y-.5*(penetration+width)/sqrt(width)*(2.-visible))/(2.*a);
          // Where the sheet falls away, keep the nearby crowns that
          // the volume still sees. Ease them out before its 28 km limit.
          coverage=visible+(1.-visible)*(1.-smoothstep(20.,28.,interval.x));
          flat_*=visible/max(1e-5,coverage);
        }
      }
      if(flat_>0.&&mark>0.&&mark<min(limit,240.)){
        vec2 q=origin.xz+d.xz*mark;
        float lod=clamp(log2(max(.001,mark)*.0022/max(.1,cloudCell)*56.),0.,7.);
        float deep=max(.06,.35*(top-bottom));
        float w=middleAt(q,lod);
        // Seen flat, the far heaps hide the gaps between them.
        w=mix(w,max(w,middleAt(q+d.xz*deep*.5/max(.12,abs(d.y)),lod)),.5);
        float s=middleAt(q+way*max(deep,.22*cloudCell),lod);
        vec4 sheet=sheetLight(w,s,mix(5.5,2.2,heapy),heapy,cosine,sunC,skyC,floorC,mark,fade);
        at=part.a<1.?mix(at,mark,flat_):mark;
        part=mix(part,sheet,flat_);
      }
      coverage*=forming;
      if(coverage<1.)part=mix(vec4(0.,0.,0.,1.),part,coverage);
      if(pass>0||origin.y<=bottom){
        // Fade the returning bank just before the horizon cuts it off.
        float rim=4.*cloudBend*max(origin.y,0.);
        float horizon=smoothstep(0.,.003,d.y+sqrt(rim/(1.+rim)));
        part=mix(vec4(0.,0.,0.,1.),part,horizon*(pass>0?second:1.));
      }
      part=mix(part,vec4(0.,0.,0.,1.),smoothstep(190.,240.,at));
      if(part.a<.97)front=min(front,min(cloudFront,at));
      mean+=mid.a*(1.-part.a)*at;
      mid=vec4(mid.rgb+mid.a*part.rgb,mid.a*part.a);
    }
  }
  // A thin stationary wave has a finite thickness, too. The portion
  // ahead of the lens changes continuously as we fly through its centre.
  float side=d.y<0.?origin.y-H:H-origin.y;
  float wave=standing?smoothstep(-.22,.22,side):0.;
  if(t<0.||t>min(limit,240.)){
    if(abs(origin.y-H)>=.22)wave=0.;
    t=0.;
  }
  float plate=side<0.&&abs(origin.y-H)<.22?0.:t;
  t=mean/max(1e-4,1.-mid.a);
  // A sheet immersed in a dense tower shares its shade. Both mean
  // distances stay smoother than the first sample as small holes
  // open. Keep independent lighting for distinct layers, thin
  // mist and water beyond the nearest half kilometre.
  if(low.a<.36&&mid.a<1.){
    float overlap=min(top,cloudBody.y)-max(bottom,cloudBody.x);
    float inside=smoothstep(0.,.12,overlap)*smoothstep(.64,.96,1.-low.a)*max(0.,1.-2.*max(away,t));
    // Both colours are premultiplied. Neither optical depth changes.
    vec3 local=low.rgb*((1.-mid.a)/(1.-low.a));
    mid.rgb=mix(mid.rgb,min(mid.rgb,local),inside);
  }
  // Stationary lenses are small beside the land seen from high above.
  float lensShare=(1.-smoothstep(18.,40.,plate))*(1.-smoothstep(.1,1.4,origin.y-H));
  if(wave>0.&&lensShare>0.){
    vec2 p=still.xz+d.xz*plate;
    float w=lensAt(p),s=lensAt(p+way*1.1);
    // Moist and dry layers of air show as plates one above the other.
    w*=lensShare*(.86+.14*sin(26.*w+2.));
    vec4 lens=sheetLight(w,s,5.*wave,.6,cosine,sunC,skyC,floorC,plate,fade);
    float opaque=1.-lens.a,behind=lens.a*(1.-mid.a);
    if(opaque>.03)front=min(front,plate);
    t=(plate*opaque+t*behind)/max(1e-4,opaque+behind);
    mid=vec4(lens.rgb+lens.a*mid.rgb,lens.a*mid.a);
  }
  cloudGap*=mid.a;
  cloudFront=front;
  // Order by where the light came from. Crossing an arbitrary height
  // inside a bank must not exchange two whole layers at once.
  float over=smoothstep(-.12,.12,away-t);
  float throughMid=mix(1.,mid.a,over),throughLow=mix(low.a,1.,over);
  float first=(1.-low.a)*throughMid,second=(1.-mid.a)*throughLow;
  away=(away*first+t*second)/max(1e-4,first+second);
  return vec4(low.rgb*throughMid+mid.rgb*throughLow,mid.a*low.a);
}
`

/** Where the lens is among its clouds: `axes` are those of the clouds as directions
 * of the picture, `lens` a place along them in the unit of the distances. */
export type CloudPlace = { axes?: readonly (readonly number[])[]; lens: readonly number[]; arriving?: boolean; clear?: boolean }

/** Golden steps along the rays, spread evenly over the frames in which a point is
 * new, and those of its neighbours between them. */
export const paced = (count: number, all = cloudBlock * cloudBlock) => Math.floor(count / all) + (count % all) / all / 0.61803399

/** What the second picture of the low sky says, in km and times the share `body`
 * that is covered: the mean distance of all cloud on a ray first, and third where
 * the first of it begins. A ray often passes a near cloud and then a far one, so
 * the mean alone says of neither where it is. */
export const cloudFace = `
// Where the cloud is that hides most, as seen from the lens.
float cloudFace(vec3 far,float body){
  float front=far.b/body;
  return max(.001,front+.7*min(max(0.,far.r/body-front),.3+.05*front));
}
// Share of the cloud on a ray that lies before something at a distance.
float cloudBefore(vec3 far,float body,float at){
  float front=far.b/body;
  return 1.-exp(-1.3*max(0.,at-front)/max(.04+.01*front,far.r/body-front));
}`

/** What of the picture of the clouds lies before something at a distance. */
export const cloudOnto = `
${cloudFace}
// The ice map holds the whole column, without a depth per strand. Clip
// it to the part traversed before the surface, using the same curved ray
// as iceOver. The nearest point to the planet bounds a grazing ray.
float iceBefore(float eye,float up,float at){
  float turn=-up*planetKm,t=min(at,turn);
  float top=min(eye,iceTop),bottom=max(iceFrom,eye+.5*up*turn);
  float hit=eye+t*(up+.5*t/planetKm);
  return max(0.,top-max(hit,bottom))/max(.001,top-bottom);
}
// Their light and transmittance up to the hit, in km. A downward
// picture holds the low clouds already dimmed by the high ice.
vec4 cloudOnto(vec4 bank,vec3 far,vec3 ice,float up,float eye,float at){
  float much=far.g,body=1.-bank.a-much;
  // A slope that rises into a cloud sinks into it softly.
  float before=body>.002?cloudBefore(far,body,at):0.;
  vec4 low=vec4(max(bank.rgb-much*ice,vec3(0.)),body)*before;
  if(up<0.&&much>0.)low+=vec4(ice,1.)*(much*iceBefore(eye,up,at));
  // Inside a cloud the ship stays in sight of a lens that follows it.
  low*=smoothstep(.08,.6,at);
  return vec4(low.rgb,1.-low.a);
}`

// Few of the points are new in a frame. The others are found again where
// they were in the frame before, and kept if the new ones around them agree.
export const keepShader = `
precision highp float;precision highp int;
layout(location=0) out vec4 light;
layout(location=1) out vec4 beside;
varying vec2 vUV;
uniform highp sampler2D newLight,newBeside,oldLight,oldBeside;
uniform mat4 fromScreen,before;
uniform mat3 turned;
uniform vec3 went;
uniform ivec2 turn;
uniform float known,veiled;
${cloudFace}
// Catmull-Rom through bilinear looks, without its corners. Straight lines between
// the points would blur the picture a little more in every frame.
vec4 oldAt(vec2 seat){
  vec2 size=vec2(textureSize(oldLight,0)),p=seat*size,c=floor(p-.5)+.5,f=p-c;
  vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
  vec2 w=w1+w2,a=(c-1.)/size,b=(c+w2/w)/size,d=(c+2.)/size;
  vec4 s=textureLod(oldLight,b,0.)*w.x*w.y+textureLod(oldLight,vec2(b.x,a.y),0.)*w.x*w0.y+textureLod(oldLight,vec2(a.x,b.y),0.)*w0.x*w.y
    +textureLod(oldLight,vec2(d.x,b.y),0.)*w3.x*w.y+textureLod(oldLight,vec2(b.x,d.y),0.)*w.x*w3.y;
  return s/(w.x*w.y+w.x*(w0.y+w3.y)+w.y*(w0.x+w3.x));
}
void reconstruct(){
  ivec2 p=ivec2(gl_FragCoord.xy),size=textureSize(newLight,0),s=clamp(p/${cloudBlock},ivec2(0),size-1);
  bool fresh=p-${cloudBlock}*s==turn;
  vec2 at=(vec2(p-turn)/${cloudBlock}.+.5)/vec2(size);
  light=fresh?texelFetch(newLight,s,0):textureLod(newLight,at,0.);
  beside=fresh?texelFetch(newBeside,s,0):textureLod(newBeside,at,0.);
  if(known<.5)return;
  vec4 far=fromScreen*vec4(vUV*2.-1.,-1.,1.);
  // Clear sky is infinitely far away, and only turns. Beside a cloud it goes along
  // with it, or the rim would break off in blocks.
  float body=1.-light.a-veiled*beside.g,closer=0.;
  vec4 low=light,high=light,soft=vec4(0.);
  float all=0.;
  ivec2 middle=ivec2(floor(at*vec2(size)));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    ivec2 q=clamp(middle+ivec2(x,y),ivec2(0),size-1);
    vec4 v=texelFetch(newLight,q,0);
    low=min(low,v);high=max(high,v);
    vec2 off=vec2(q)+.5-at*vec2(size);
    float k=exp(-.9*dot(off,off));
    soft+=k*v;all+=k;
    // No distance fetch for a clear corner. Ice cannot raise the body share.
    if(v.a<.98){
      vec3 n=texelFetch(newBeside,q,0).rgb;
      float much=1.-v.a-veiled*n.g;
      if(much>.02)closer=max(closer,1./(veiled>.5?cloudFace(n,much):max(1e-6,n.r/much)));
    }
  }
  // Most of a clear sky ends here.
  if(low.a>.9995&&textureLod(oldLight,vUV,0.).a>.9995)return;
  vec4 was=before*vec4(turned*normalize(far.xyz/far.w)+went*closer,0.);
  vec2 seat=was.xy/max(1e-6,was.w);
  if(was.w<=0.||max(abs(seat.x),abs(seat.y))>=1.)return;
  seat=seat*.5+.5;
  // Points that rush past a moving lens are never found twice at the same place.
  vec4 still=before*vec4(turned*normalize(far.xyz/far.w),0.);
  float rush=length((seat*2.-1.-still.xy/max(1e-6,still.w))*.5*vec2(textureSize(oldLight,0)));
  // The mean of the points around them hides the pattern in which rays are taken.
  soft/=all;
  rush=smoothstep(7.,28.,rush)*step(.002,body);
  light=mix(light,soft,rush);
  vec4 room=.12*(high-low)+.002,old=oldAt(seat),kept=clamp(old,low-room,high+room);
  float agree=1.-smoothstep(.02,.2,abs(old.a-kept.a)),share=fresh?.5:known;
  // What something else covered until now starts soft and sharpens. Held to the
  // new points around it, it would stand there in blocks.
  vec4 apart=abs(old-kept)/vec4(.1+high.rgb,1.);
  kept=mix(kept,light,min(1.,smoothstep(.02,.2,max(max(apart.r,apart.g),max(apart.b,apart.a)))+.7*rush));
  // How far away the ice is, is not known. It is soft enough to do without the past
  // where the lens moves, and would stand in steps with it. Clouds below it stay crisp.
  float travel=length(went);
  // A clear ray can be inside the colour range of a growing cloud
  // for all eight frames until its turn. As the local lens crosses
  // 15–35 m per frame, give every ray the same short exposure. Keep
  // the first chart blend and the orbital view on their own clocks.
  if(veiled>.5&&known>.5)share=mix(share,.25,smoothstep(.015,.035,travel));
  float icy=smoothstep(.5,.95,veiled*beside.g/max(.001,1.-light.a))*smoothstep(.002,.02,travel);
  kept=mix(kept,soft,icy);light=mix(light,soft,icy);
  vec4 there=textureLod(oldBeside,seat,0.);
  // The orbital distance is weighted by cover. Read its divisor through
  // the same bilinear filter. The sharper old.a invents depth at a rim.
  float gone=veiled>.5?1.-old.a-there.g:there.a;
  vec2 far_=body>.002?beside.rb/body:gone>.002?there.rb/gone:vec2(0.);
  // Reprojection tracks colour but distances start at the previous eye.
  // Carrying them through a descent puts alternating rows of the same
  // bank behind the ground. Refresh over one local step in km, or a
  // sixth of the planet's .0006 radius occlusion tolerance in orbit.
  float moved=veiled>.5?smoothstep(0.,.012,travel):min(1.,travel*10000.);
  float carry=share*agree*(1.-moved);
  if(body>.002&&gone>.002)far_=mix(far_,there.rb/gone,carry);
  // A subpixel rim may survive between fresh rays. Give it the depth
  // of the nearest bank in this neighbourhood as the eye moves.
  if(veiled<.5&&body<=.002&&closer>0.)far_.x=mix(far_.x,1./closer,moved);
  light=mix(light,kept,share);
  // In orbit the other channels are ice cover and sunlight at sea
  // level. Neither follows the depth of the nearest cloud. Refresh
  // them with the distance as the lens moves, or old shadows end in
  // rectangles wherever the neighbouring bank gives way to clear sky.
  beside=mix(beside,there,veiled>.5?share*agree:carry);
  far_*=max(0.,1.-light.a-veiled*beside.g);
  beside.r=far_.x;
  if(veiled>.5)beside.b=far_.y;
}
void main(){
  reconstruct();
  if(veiled<.5){beside.a=max(0.,1.-light.a);return;}
  // A fast descent can cross the translucent underside of a sheet in
  // a frame or two. Expose the part right at the lens over that interval.
  // Keep its unexposed opacity in the spare channel: a clear frame must
  // never contribute the previous cloud again on the next frame.
  float body=max(0.,1.-light.a-beside.g);
  beside.a=body;
  // Sideways travel through the ragged edge has the same effect as
  // dropping through its base. Only a cloud within one close sample of
  // the lens may span exposures. A camera cut still clears immediately.
  float path=length(went);
  if(known<1.||path<=.006||path>=.33||beside.g>.001)return;
  vec4 p=fromScreen*vec4(vUV*2.-1.,-1.,1.);
  vec3 d=normalize(p.xyz/p.w);
  vec4 prior=before*vec4(turned*d,0.);
  if(prior.w<=0.)return;
  // Avoid dragging streaks through a turn, an ice layer or a distant bank.
  float swing=length(.5*prior.xy/prior.w+.5-vUV);
  if(swing>=.025)return;
  vec4 there=textureLod(oldBeside,vUV,0.);
  float change=abs(body-there.a);
  if(there.g>.001||change<=.03)return;
  vec4 old=textureLod(oldLight,vUV,0.);
  float was=max(.001,1.-old.a-there.g);
  // If the displayed opacity already agrees, resolve the new range
  // immediately. The stored raw opacity may still differ after a crossing.
  change=min(change,abs(body-was));
  // Only the denser side can be the bank crossing the eye. A distant
  // wisp visible through a gap must not punch a hole in this exposure.
  float front=body>there.a?beside.b/max(.001,body):there.b/was;
  float exposure=.5*smoothstep(.03,.16,change)*(1.-smoothstep(.015,.06,front))
    *smoothstep(.006,.017,path)*(1.-smoothstep(.25,.33,path))
    *(1.-smoothstep(.008,.025,swing));
  float scale=there.a/was;
  light=mix(light,vec4(scale*old.rgb,1.-there.a),exposure);
  beside.rgb=mix(beside.rgb,scale*there.rgb,exposure);
  // The first visible point is not a mean. A thin bank can enter and
  // leave within two frames. Keep its front for the reverse crossing,
  // only while it contributes enough to occlude something.
  float covered=max(0.,1.-light.a-beside.g);
  float weight=body>there.a?1.-exposure:exposure;
  float visible=smoothstep(.005,.03,weight*max(body,there.a));
  beside.b=mix(beside.b,min(beside.b,front*covered),visible);
}`

/** Draws the clouds of one view, for the sky to look up. `second`
 * is the format of what the shader says beside their light, first the distance
 * times the share that they cover. With `veiled` there is also ice in the light,
 * whose distance is not in that, and whose share comes second. Another `keep`
 * brings its own way to carry the rest over, one point of each `block` being new. */
export function createCloudPicture(
  scene: Scene,
  fragmentShader: string,
  uniforms: string[],
  samplers: string[],
  second: number = Constants.TEXTUREFORMAT_R,
  veiled = false,
  { name = 'cloud picture', keep = keepShader, block = cloudBlock } = {},
) {
  const turns = cloudTurns(block)
  const engine = scene.getEngine()
  const quad = new EffectRenderer(engine)
  const wrapper = new EffectWrapper({
    engine,
    name,
    fragmentShader,
    uniformNames: [...uniforms, 'fromScreen'],
    samplerNames: samplers,
    useShaderStore: false,
  })
  const keeper = new EffectWrapper({
    engine,
    name: `${name}, kept`,
    fragmentShader: keep,
    uniformNames: ['fromScreen', 'before', 'turned', 'went', 'turn', 'known', 'veiled'],
    samplerNames: ['newLight', 'newBeside', 'oldLight', 'oldBeside'],
    useShaderStore: false,
  })
  let part: RenderTargetWrapper | undefined,
    whole: RenderTargetWrapper[] = [],
    count = 0,
    drawn = 0,
    seen: { camera: Camera; frame: number; place: CloudPlace } | undefined
  const [texture, away] = ['Clouds', 'Distance of the clouds'].map((name) => {
    const map = new BaseTexture(scene)
    map.name = name
    map.wrapU = map.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
    return map
  })
  const toScreen = new Matrix(),
    fromScreen = new Matrix(),
    before = new Matrix(),
    aside = new Matrix(),
    turned = new Float32Array(9)
  const target = (width: number, height: number) =>
    engine.createMultipleRenderTarget(
      { width, height },
      {
        generateDepthBuffer: false,
        generateMipMaps: false,
        textureCount: 2,
        types: [Constants.TEXTURETYPE_HALF_FLOAT, Constants.TEXTURETYPE_HALF_FLOAT],
        formats: [Constants.TEXTUREFORMAT_RGBA, second],
        samplingModes: [Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURE_BILINEAR_SAMPLINGMODE],
        label: name,
      },
      false,
    )
  const release = () => [part, ...whole].forEach((t) => t?.dispose())
  const axis = (place: CloudPlace, i: number, k: number) => place.axes?.[i][k] ?? (i === k ? 1 : 0)
  return {
    texture,
    away,
    /** World directions to the picture, as it was drawn. */ toScreen,
    draw(camera: Camera, place: CloudPlace, set: (effect: Effect) => void) {
      if (!wrapper.effect.isReady() || !keeper.effect.isReady()) return false
      const [w, h] = cloudGrid(engine.getRenderWidth(true), engine.getRenderHeight(true), block)
      if (part?.width !== w || part.height !== h) {
        release()
        part = target(w, h)
        whole = [0, 1].map(() => target(block * w, block * h))
        seen = undefined
      }
      const frame = scene.getFrameId()
      const old = seen?.camera === camera && frame - seen.frame <= 2 ? seen.place : undefined
      before.copyFrom(toScreen)
      camera.getViewMatrix().getRotationMatrixToRef(toScreen)
      toScreen.multiplyToRef(camera.getProjectionMatrix(), toScreen)
      const phase = count++
      // Keep the first clear picture for the return across the horizon.
      // Later clear frames advance the camera and phase but never swap
      // buffers. A different camera or a resize starts its own history.
      if (place.clear && old?.clear) {
        seen = { camera, frame, place }
        return false
      }
      const turn = turns[phase % turns.length],
        beside = phase % (2 * turns.length) < turns.length ? 0.5 : -0.5
      const m = toScreen.asArray()
      const nudge = turn.map((v, i) => block - 1 - 2 * v + (i ? -beside : beside))
      for (let i = 0; i < 16; i += 4)
        aside.setRowFromFloats(
          i / 4,
          m[i] + (nudge[0] * m[i + 3]) / (block * w),
          m[i + 1] + (nudge[1] * m[i + 3]) / (block * h),
          m[i + 2],
          m[i + 3],
        )
      aside.invertToRef(fromScreen)
      const [last, next] = drawn++ & 1 ? whole : [whole[1], whole[0]]
      const bound = engine._currentRenderTarget
      const gl = (engine as Engine)._gl as WebGL2RenderingContext
      const into = (to: RenderTargetWrapper, by: EffectWrapper) => {
        engine.bindFramebuffer(to)
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1])
        quad.setViewport()
        quad.applyEffectWrapper(by)
        return by.effect
      }
      quad.saveStates()
      let effect = into(part, wrapper)
      set(effect)
      effect.setMatrix('fromScreen', fromScreen)
      quad.draw()
      effect = into(next, keeper)
      toScreen.invertToRef(fromScreen)
      effect.setMatrix('fromScreen', fromScreen).setMatrix('before', before)
      const went = [0, 0, 0]
      if (old)
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++)
            turned[3 * j + i] = [0, 1, 2].reduce((sum, k) => sum + axis(old, k, i) * axis(place, k, j), 0)
          for (let k = 0; k < 3; k++) went[i] += axis(old, k, i) * (place.lens[k] - old.lens[k])
        }
      effect.setMatrix3x3('turned', turned).setFloat3('went', went[0], went[1], went[2])
      // The first weather chart changes every pixel at once. Keep half
      // the previous colour at every phase while it arrives, or adjacent
      // rows carry different amounts of cloud for up to nine frames.
      const known = old && !place.clear ? (place.arriving ? 0.5 : 1) : 0
      effect.setInt2('turn', turn[0], turn[1]).setFloat('known', known).setFloat('veiled', veiled ? 1 : 0)
      effect._bindTexture('newLight', part.textures![0])
      effect._bindTexture('newBeside', part.textures![1])
      effect._bindTexture('oldLight', last.textures![0])
      effect._bindTexture('oldBeside', last.textures![1])
      quad.draw()
      quad.restoreStates()
      texture._texture = next.textures![0]
      away._texture = next.textures![1]
      seen = { camera, frame, place: { axes: place.axes?.map((a) => [...a]), lens: [...place.lens], clear: place.clear } }
      if (bound) engine.bindFramebuffer(bound)
      else engine.restoreDefaultFramebuffer()
      engine.setViewport(camera.viewport)
      scene.resetCachedMaterial()
      return true
    },
    dispose() {
      release()
      wrapper.dispose()
      keeper.dispose()
      quad.dispose()
    },
  }
}
