import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { Scene } from '@babylonjs/core/scene'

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

/** How the weather is drawn. The defaults are the ones that ship. */
export type CloudStyle = {
  /** Height of the tallest, as a share of the layer. */ tall: number
  /** Width of a group of clouds, 1 is about eight kilometres. */ span: number
  /** How far fine shapes eat into the edges. */ bite: number
  /** Water in the cloud: low is soft and light, high is firm and dark below. */ water: number
  /** How much of the sky they take, times what the weather says. */ cover: number
}
const styles = {
  calm: { tall: 0.8, span: 0.32, bite: 0.55, water: 14, cover: 0.5 },
  fair: { tall: 1.3, span: 0.46, bite: 0.48, water: 20, cover: 0.75 },
  bold: { tall: 2, span: 0.66, bite: 0.42, water: 26, cover: 0.95 },
  towering: { tall: 3.4, span: 0.9, bite: 0.4, water: 36, cover: 1.2 },
} satisfies Record<string, CloudStyle>
export function readClouds(query: string): CloudStyle {
  const name = new URLSearchParams(query).get('clouds')
  return styles[name && Object.hasOwn(styles, name) ? (name as keyof typeof styles) : 'fair']
}
export const cloudStyle: CloudStyle = { ...readClouds(globalThis.location?.search ?? '') }

export const cloudUniforms = ['cloudBody', 'cloudStyle', 'cloudSteps', 'tick']
export const cloudSamplers = ['cloudBase', 'cloudFine', 'cloudMap']

// Kilometres throughout. `origin` is the lens in the chart that the wind moves,
// its y the height above the sea.
export const clouds = `
uniform highp sampler3D cloudBase,cloudFine;
uniform sampler2D cloudMap;
uniform vec4 cloudBody;    // base and top in km, share of the sky covered, storm
uniform vec4 cloudStyle;   // tall, span, bite, water
uniform float cloudSteps,tick;
const float bend=1./12742.;
float fieldOf(vec4 a,vec4 b){return .5*a.r+.3*b.r+.16*b.a+.62*(a.g-.5);}
float fieldAt(vec2 q){return fieldOf(textureLod(cloudMap,q*.0141,0.),textureLod(cloudMap,mat2(.8,.6,-.6,.8)*q*.0337+.31,0.));}
// How much stands here, how high it reaches.
vec2 ground(vec2 q){
  q/=cloudStyle.y;
  vec4 a=textureLod(cloudMap,q*.0141,2.);
  vec4 b=textureLod(cloudMap,mat2(.8,.6,-.6,.8)*q*.0337+.31,2.5);
  float field=fieldOf(a,b);
  float cover=cloudBody.z;
  // The map is close to a bell curve, so this height leaves the asked share.
  float gap=clamp(1.-cover,.004,.996),above=.4+.37*(pow(gap,.14)-pow(1.-gap,.14));
  float c=clamp((field-above)*mix(4.6,3.4,cover),0.,1.);
  float tall=clamp((.3+.75*smoothstep(.3,.8,a.b)+.3*(b.b-.4))*smoothstep(0.,.62,c),.1,1.);
  // The layer ends softly, however tall they would like to be.
  return vec2(c,1.-exp(-1.15*mix(tall,1.,cloudBody.w*.6)*cloudStyle.x));
}
// High on the round of a head, low in the folds between them.
float crease=.5;
// Share of full water at a point; h is its height in the layer.
float bodyAt(vec3 q,float h,vec2 g,float lod,out float edge){
  float k=h/max(.05,g.y);
  float profile=g.x*1.25-k*sqrt(k)-1.3*smoothstep(.62,1.,h);
  edge=0.;
  if(profile<=0.||h<=0.||k>=1.2)return 0.;
  vec4 n=textureLod(cloudBase,q*vec3(.23,.27,.23),lod);
  float shape=.56*n.r+.3*n.g+.14*n.b;
  crease=.55*n.g+.45*n.b;
  // A base that is nearly level but never cut with a knife.
  float foot=smoothstep(.12*n.b*n.a,.05+.3*n.a*n.b+.02/max(.2,cloudBody.y-cloudBody.x),h);
  float d=shape-(1.-min(1.,profile*foot));
  edge=d;
  return d;
}
float densityAt(vec3 q,float h,vec2 g,float lod,float t){
  float edge;
  float d=bodyAt(q,h,g,lod,edge);
  if(d<=0.)return 0.;
  if(d<.5){
    float f=max(0.,lod-1.);
    vec4 n=textureLod(cloudFine,q*1.55+vec3(.13,.4,.7),f);
    // Heads above, shreds below.
    float carve=mix(n.g,1.-n.r,smoothstep(.04,.24,h));
    if(t<14.)carve=mix(carve,mix(1.-textureLod(cloudFine,q*5.3,f+1.).r,carve,.62),1.-smoothstep(6.,14.,t));
    crease-=.34*(carve-.45)*smoothstep(14.,4.,t);
    d-=cloudStyle.z*(1.-smoothstep(.0,.5,d))*carve*mix(.42,1.5,smoothstep(16.,2.,t));
  }
  return clamp(d*mix(5.5,3.2,smoothstep(1.,12.,t)),0.,1.);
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
    float folds=mix(.55,1.3,smoothstep(.25,.62,crease));
    // Water between here and the sun, in steps that double.
    float wet=0.,far=.07,before=0.;
    for(int j=0;j<5;j++){
      vec3 s=q+toSun*(before+far)*.5;
      float hs=(s.y-bottom)/deep,edge;
      if(hs>1.)break;
      float w=bodyAt(s,hs,ground(s.xz),lod+.5+.4*float(j),edge);
      wet+=clamp(w*2.6,0.,1.)*(far-before);
      before=far;far*=2.3;
    }
    wet*=cloudStyle.w;
    float sigma=rho*cloudStyle.w*mix(.55,1.,rho);
    vec3 deepness=vec3(exp(-wet),exp(-wet*.36),1./(1.+.62*wet));
    // The thinnest edge has too little water to send much light aside.
    float direct=dot(lobes,deepness);
    float over=clamp(1.-h/max(.1,g.y),0.,1.)*g.x;
    vec3 light=3.1*folds*sunC*direct*(1.-.7*rain)+1.2*folds*skyC*(.42+.58*h)/(1.+1.1*over*mix(1.,1.8,rain))+2.2*folds*floorC*(1.-.8*h);
    // The brightest heads keep their shapes instead of going plain white.
    light/=1.+.36*dot(light,vec3(.3333));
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
