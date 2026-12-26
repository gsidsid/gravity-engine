import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { Matrix, type Vector3, type Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import { cloudGround } from './shade'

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
      generateMipMaps: true,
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
  const gl = (engine as unknown as { _gl: WebGL2RenderingContext })._gl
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
      engine.unBindFramebuffer(t, true)
      const shape = depth ? gl.TEXTURE_3D : gl.TEXTURE_2D
      engine._bindTextureDirectly(shape, t.texture!, true)
      gl.generateMipmap(shape)
      engine._bindTextureDirectly(shape, null, true)
    })
    quad.restoreStates()
    quad.dispose()
    wrapper.dispose()
    scene.resetCachedMaterial()
    made.ready = true
  })
  return made
}

/** How a cloud looks. How much of the sky it takes is up to the weather. */
export type CloudStyle = {
  /** How far fine shapes eat into the edges. */ bite: number
  /** Water in the cloud: low lets light through, high is solid. */ water: number
  /** Edges: 0 melts into the sky, 1 is cut out. */ firm: number
  /** How far the wind draws it out, 0 to 3. */ shear: number
  /** Strength of the sun in it and at its rims. */ glow: number
  /** How dark it is where the sun does not reach, 0 to 1. */ shade: number
}
const styles = {
  soft: { bite: 0.9, water: 6, firm: 0, shear: 0.35, glow: 0.8, shade: 0.5 },
  billowing: { bite: 0.5, water: 30, firm: 0.75, shear: 0, glow: 1.9, shade: 0.35 },
  windswept: { bite: 1.7, water: 9, firm: 0.15, shear: 3, glow: 1.05, shade: 0.6 },
  dramatic: { bite: 0.55, water: 34, firm: 0.6, shear: 0.2, glow: 2.7, shade: 1 },
} satisfies Record<string, CloudStyle>
/** Height of the tallest as a share of the layer, and width of a group, 1 is
 * about eight kilometres. */
export const cloudSize = { tall: 1.1, span: 0.85 }
export function readClouds(query: string): CloudStyle {
  const name = new URLSearchParams(query).get('clouds')
  return styles[name && Object.hasOwn(styles, name) ? (name as keyof typeof styles) : 'billowing']
}
export const cloudStyle: CloudStyle = { ...readClouds(globalThis.location?.search ?? '') }

export const cloudUniforms = ['cloudBody', 'cloudStyle', 'cloudLook', 'cloudSteps', 'tick']
export const cloudSamplers = ['cloudBase', 'cloudFine', 'cloudMap']

/** What the drawn sky tells the light below it. */
export type CloudCover = {
  map: BaseTexture
  /** Base and top in km, share of the sky, storm. */ body: Vector4
  /** Tall, span, bite, water. */ style: Vector4
  /** The lens in the chart that the wind moves, and its height, km. */ lens: Vector3
}
const covers = new WeakMap<Scene, CloudCover>()
export const cloudCoverOf = (scene: Scene) => covers.get(scene)
export const setCloudCover = (scene: Scene, cover: CloudCover) => covers.set(scene, cover)

// Kilometres throughout. `origin` is the lens in the chart that the wind moves,
// its y the height above the sea.
export const clouds = `${cloudGround}
uniform highp sampler3D cloudBase,cloudFine;
uniform float cloudSteps,tick;
uniform vec4 cloudLook;    // firm, shear, glow, shade
const float bend=1./12742.;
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
float bodyAt(vec3 q,float h,vec2 g,float lod,out float edge){
  float k=h/max(.05,g.y);
  float profile=1.28*smoothstep(0.,.8,g.x)-k*sqrt(k)-1.3*smoothstep(.62,1.,h);
  edge=0.;
  if(profile<=0.||h<=0.||k>=1.2)return 0.;
  // Water condenses at one height, so the lowest part goes straight down to a
  // level base instead of closing to a ball.
  // Large clouds sag and billow below.
  float heavy=smoothstep(.35,.7,cloudStyle.y),low=max(0.,.3-k);
  q.y+=low*low*mix(1.7,.5,heavy)*g.y*(cloudBody.y-cloudBody.x);
  q=drawn(q,h,1.3);
  vec4 n=textureLod(cloudBase,q*vec3(.15,.19,.15)*inversesqrt(clamp(cloudStyle.y/.7,.25,1.2)),lod);
  float shape=1.35*(.44*n.r+.33*n.g+.23*n.b)-.16;
  crease=.55*n.g+.45*n.b;
  // A level base, hanging a little lower here and there.
  float sag=mix(.05,.2,heavy)*(1.-n.g);
  float foot=smoothstep(sag,sag+.03+.08*n.b,h);
  float d=shape-(1.-min(1.,profile*foot));
  edge=d;
  return d;
}
float densityAt(vec3 q,float h,vec2 g,float lod,float t){
  float edge;
  float d=bodyAt(q,h,g,lod,edge);
  if(d<=0.)return 0.;
  if(d<.75){
    float f=max(0.,lod-1.);
    q=drawn(q,h,4.)*inversesqrt(clamp(cloudStyle.y/.7,.25,1.2));
    vec4 n=textureLod(cloudFine,q*1.55+vec3(.13,.4,.7),f);
    // Heads above, shreds below.
    float carve=mix(n.g,1.-n.r,smoothstep(.04,.24,h));
    if(t<20.)carve=mix(carve,mix(1.-textureLod(cloudFine,q*5.3,f+1.).r,carve,.62),1.-smoothstep(8.,20.,t));
    crease-=.5*(carve-.5)*smoothstep(24.,6.,t);
    d-=cloudStyle.z*(1.-smoothstep(.0,.75,d))*carve*mix(.9,2.1,smoothstep(24.,5.,t));
  }
  return clamp(d*mix(5.5,3.2,smoothstep(1.,12.,t))*mix(.2,1.5,cloudLook.x),0.,1.);
}
float lobeOf(float c,float g){return (1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);}
// Where the ray crosses a height, on a round world.
float crossing(float y,float e,float H,float a){
  float rise=H-y,s=e*e+4.*a*rise;
  if(s<0.)return -1.;
  s=sqrt(s);
  return rise>=0.?2.*rise/max(1e-5,e+s):e<0.?-2.*rise/max(1e-5,s-e):-1.;
}
// What the clouds alone let through, without the air that veils far ones.
float cloudGap=1.;
// Light that the clouds send to the lens, already dimmed, and the share of what
// lies behind that still comes through. \`away\` is their mean distance.
vec4 cloudLight(vec3 origin,vec3 d,float limit,float shift,vec3 sunC,vec3 skyC,vec3 floorC,vec3 toSun,float rain,float sight,out float away){
  away=limit;
  float bottom=cloudBody.x,top=cloudBody.y,deep=top-bottom,y=origin.y,e=d.y,a=(1.-e*e)*bend;
  if(cloudBody.z<=.01||cloudSteps<1.)return vec4(0.,0.,0.,1.);
  float start=0.,finish;
  float down=crossing(y,e,bottom,a);
  if(y<bottom){start=down;finish=crossing(y,e,top,a);}
  else if(y<=top)finish=e<0.&&down>=0.?down:crossing(y,e,top,a);
  else{
    start=crossing(y,e,top,a);
    if(start<0.)return vec4(0.,0.,0.,1.);
    finish=down>=0.?down:(-e+sqrt(max(0.,e*e-4.*a*(y-top))))/(2.*a);
  }
  finish=min(min(finish,limit),min(start+55.,95.));
  if(start<0.||finish<=start)return vec4(0.,0.,0.,1.);
  // Drops scatter every colour alike, and light from all around evens them out.
  sunC=mix(sunC,vec3(dot(sunC,vec3(.3,.5,.2))),.5);
  float cosine=dot(d,toSun);
  // Once scattered, a few times, and so often that it has no direction left.
  vec3 lobes=vec3(min(2.6,.62*lobeOf(cosine,.72)+.38*lobeOf(cosine,-.22)),min(1.8,.75*lobeOf(cosine,.42)+.3),1.)*vec3(.36,.34,.36);
  float trans=1.,mean=0.,t=start,fade=.018+.42/sight;
  vec3 sum=vec3(0.);
  // Short steps left: every edge is walked slowly, clear air in strides.
  int slow=0;
  t+=(.05+.014*t)*shift*1.6;
  int most=int(cloudSteps);
  for(int i=0;i<most;i++){
    if(t>finish||trans<.02)break;
    vec3 q=origin+d*t;
    float height=y+e*t+a*t*t;
    float h=(height-bottom)/deep;
    float walk=.036+.0135*t;
    if(slow>0)walk*=mix(1.,.5,smoothstep(.25,.8,trans));
    vec2 g=ground(q.xz);
    q.y=height;
    float lod=clamp(log2(walk*9.)-.6,0.,4.);
    float rho=0.;
    if(g.x>0.)rho=densityAt(q,h,g,lod,t);
    if(rho<=0.){
      t+=walk*(slow>0?1.:g.x<=0.?3.2:1.6);
      slow--;
      continue;
    }
    if(slow<=0){
      slow=4;
      if(i>0){t=max(start,t-walk*1.5);continue;}
    }
    slow=4;
    float folds=mix(mix(.8,.38,cloudLook.x),mix(1.15,1.4,cloudLook.x),smoothstep(.22,.66,crease));
    // Water between here and the sun, in steps that double.
    float wet=0.,far=.07,before=0.;
    for(int j=0;j<5;j++){
      vec3 s=q+toSun*(before+far)*.5;
      float hs=(s.y-bottom)/deep,edge;
      if(hs>1.)break;
      // The first steps stay under the same part of the cloud.
      float w=bodyAt(s,hs,j<2?g:ground(s.xz),lod+.5+.4*float(j),edge);
      wet+=clamp(w*2.6,0.,1.)*(far-before);
      before=far;far*=2.3;
    }
    wet*=cloudStyle.w*mix(.3,1.1,cloudLook.w);
    float sigma=rho*cloudStyle.w*mix(.55,1.,rho);
    vec3 deepness=vec3(exp(-wet),exp(-wet*.22),1./(1.+.3*wet));
    // The thinnest edge has too little water to send much light aside.
    float direct=dot(lobes,deepness);
    float over=clamp(1.-h/max(.1,g.y),0.,1.)*g.x;
    vec3 light=3.1*cloudLook.z*folds*sunC*direct*(1.-.7*rain)+mix(2.6,.8,cloudLook.w)*folds*skyC*(.42+.58*h)/(1.+1.5*cloudLook.w*over*mix(1.,1.8,rain))+1.5*folds*floorC*(1.-.8*h);
    // The brightest heads keep their shapes instead of going plain white.
    light/=1.+.26*dot(light,vec3(.3333));
    float pass=exp(-sigma*walk);
    float seen=exp(-t*fade);
    // Far clouds dissolve into the air that lies in front of them.
    float share=trans*(1.-pass);
    sum+=share*seen*light;
    mean+=share*t;
    trans*=pass;
    t+=walk;
  }
  float solid=1.-trans;
  if(solid<.002)return vec4(0.,0.,0.,1.);
  away=mean/solid;
  trans=clamp((trans-.035)/.965,0.,1.);
  cloudGap=trans;
  return vec4(sum,1.-(1.-trans)*exp(-away*fade));
}
`

/** Draws the clouds of one view at half size, for the sky to look up. */
export function createCloudPicture(
  scene: Scene,
  fragmentShader: string,
  uniforms: string[],
  samplers: string[],
) {
  const engine = scene.getEngine()
  const quad = new EffectRenderer(engine)
  const wrapper = new EffectWrapper({
    engine,
    name: 'cloud picture',
    fragmentShader,
    uniformNames: [...uniforms, 'fromScreen'],
    samplerNames: samplers,
    useShaderStore: false,
  })
  let target: RenderTargetWrapper | undefined
  const texture = new BaseTexture(scene)
  texture.name = 'Clouds'
  texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE
  const toScreen = new Matrix(),
    fromScreen = new Matrix()
  return {
    texture,
    /** World directions to the picture, as it was drawn. */ toScreen,
    draw(camera: Camera, nudge: readonly [number, number], set: (effect: Effect) => void) {
      if (!wrapper.effect.isReady()) return false
      const w = Math.max(8, Math.ceil(engine.getRenderWidth(true) / 2)),
        h = Math.max(8, Math.ceil(engine.getRenderHeight(true) / 2))
      if (target?.width !== w || target.height !== h) {
        target?.dispose()
        target = engine.createRenderTargetTexture(
          { width: w, height: h },
          {
            generateDepthBuffer: false,
            generateMipMaps: false,
            type: Constants.TEXTURETYPE_HALF_FLOAT,
            format: Constants.TEXTUREFORMAT_RGBA,
            samplingMode: Constants.TEXTURE_BILINEAR_SAMPLINGMODE,
            label: 'cloud picture',
          },
        )
        texture._texture = target.texture
      }
      camera.getViewMatrix().getRotationMatrixToRef(toScreen)
      toScreen.multiplyToRef(camera.getProjectionMatrix(), toScreen)
      // Another part of each pixel every frame, which the film adds up again.
      const m = toScreen.asArray()
      for (let i = 0; i < 16; i += 4)
        toScreen.setRowFromFloats(
          i / 4,
          m[i] + (nudge[0] * m[i + 3]) / w,
          m[i + 1] + (nudge[1] * m[i + 3]) / h,
          m[i + 2],
          m[i + 3],
        )
      toScreen.invertToRef(fromScreen)
      const before = engine._currentRenderTarget
      engine.bindFramebuffer(target)
      quad.saveStates()
      quad.setViewport()
      quad.applyEffectWrapper(wrapper)
      set(wrapper.effect)
      wrapper.effect.setMatrix('fromScreen', fromScreen)
      quad.draw()
      quad.restoreStates()
      if (before) engine.bindFramebuffer(before)
      else engine.restoreDefaultFramebuffer()
      engine.setViewport(camera.viewport)
      scene.resetCachedMaterial()
      return true
    },
    dispose() {
      target?.dispose()
      wrapper.dispose()
      quad.dispose()
    },
  }
}
