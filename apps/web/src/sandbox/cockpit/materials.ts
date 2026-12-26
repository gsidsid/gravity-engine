import { connectDeck, panelLight, reflectedInstruments } from './spill'
import { directionalLight } from './optics'
import type { Lamp } from './fabrication'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Constants } from '@babylonjs/core/Engines/constants'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Quaternion, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import type { Coating } from '../vessel/geometry'
import { pipelineOf } from '../light/pipeline'
import { before, splice } from '../light/splice'
import { cabinFunctions, cabinLamp, cabinOutputs, cabinSurface, canopyInputs, canopySurface } from './lumen'

// RGB, perceptual roughness, metal fraction. Larger third values select
// emitters, optical glass, the upholstery and instrument faces.
export const finish = {
  oxide: [0x674b32, 0.49, 0.44],
  retainer: [0x404844, 0.57, 0.35],
  ridge: [0x70716a, 0.48, 0.61],
  witness: [0xb3793b, 0.66, 0.2],
  keeper: [0x565855, 0.55, 0.48],
  shell: [0x2b3435, 0.55, 0.41],
  graphite: [0x222623, 0.63, 0.23],
  clamp: [0x59615f, 0.52, 0.55],
  gasket: [0x101514, 0.68, 0.06],
  steelBlue: [0x424e54, 0.58, 0.46],
  recess: [0x050a12, 0.91, 0.02],
  seal: [0x171c20, 0.76, 0],
  carbon: [0x161e29, 0.64, 6],
  glaze: [0x163b46, 0.142, 5.5],
  fabric: [0x253038, 0.68, 6.4],
  stitch: [0x4c4b42, 0.54, 0.23],
  lamp: [0xd6e8d6, 0.34, 2],
  attitude: [0x121d25, 0.28, 7.1],
  propulsion: [0x151e22, 0.29, 7.2],
  matte: [0x101923, 0.72, 7],
  black: [0x1f272e, 0.49, 0.21],
  alloy: [0x81817c, 0.49, 0.65],
  gunmetal: [0x404646, 0.51, 0.58],
  nickel: [0xa7a39c, 0.39, 0.85],
} as const satisfies Record<string, Coating>

// The vessel's software visibility bake uses a thirty-unit volume. Fit
// the cabin into that volume at upload, then undo this in the mesh scale.
export const bakeUnits = 11

const solidVertex = `
precision highp float;
attribute vec3 position,normal,bent,transfer;
attribute vec4 color;
attribute vec2 uv,uv2;
varying vec2 bezel;
uniform mat4 worldViewProjection;
uniform vec3 stretch;
varying vec3 p,n,stock,openSky,scatter;
varying vec4 coat;
varying vec2 finish;
void main(){
  bezel=uv;
  stock=position/${bakeUnits}.;
  openSky=bent/stretch;
  scatter=transfer;
  gl_Position=worldViewProjection*vec4(position,1.);
  p=stock*stretch;
  n=normal/stretch;
  coat=color;
  finish=uv2;
}`

const shared = `
precision highp float;
uniform vec3 sun,sky,stretch,eye;
uniform float power,beam,reveal,entry,day;
uniform vec4 lights[2],tones[2];
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float fifth(float x){return x*x*x*x*x;}
float grain(vec2 q){
  vec3 g=fract(q.xyx*vec3(.1031,.1030,.0973));
  g+=dot(g,g.yzx+33.33);
  return fract((g.x+g.y)*g.z);
}
// Stationary interleaved gradient coverage. All opaque surfaces share the
// same field, preventing hidden layers from appearing through one another.
bool masked(){
  return reveal<.985 && smoothstep(.015,.985,reveal)<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
}
float noise2(vec2 q){
  vec2 g=floor(q),t=fract(q);
  t=t*t*(3.-2.*t);
  return mix(mix(grain(g),grain(g+vec2(1.,0.)),t.x),mix(grain(g+vec2(0.,1.)),grain(g+1.),t.x),t.y);
}
float ridge(float d,float w){return 1./(1.+sq(d/w));}
float lamp(float kind){
  if(kind<2.5)return .82;
  if(kind<3.5)return .58;
  return .15+.71*power;
}
`

const solidFragment =
  shared +
  `
varying vec3 p,n,stock,openSky,scatter;
varying vec4 coat;
varying vec2 finish;
const float PI=3.14159265;
vec3 fresnel(vec3 f0,float v){return f0+(1.-f0)*fifth(1.-sat(v));}

// Anisotropic GGX, height-correlated Smith visibility. Light and view
// vectors are in the brushed surface frame. Alpha contains the normal
// variance over one fragment, to keep narrow rails from sparkling.
vec3 direct(vec3 l,vec3 v,vec3 diffuse,vec3 f0,vec2 alpha){
  float nl=l.z,nv=max(.016,v.z);
  if(nl<=0.)return vec3(0.);
  vec3 h=normalize(v+l);
  vec3 a=vec3(h.xy/alpha,h.z);
  float distribution=1./(PI*alpha.x*alpha.y*sq(dot(a,a)));
  float lambdaV=nl*length(vec3(alpha*v.xy,nv));
  float lambdaL=nv*length(vec3(alpha*l.xy,nl));
  float visibility=.5/max(.0001,lambdaV+lambdaL);
  vec3 f=fresnel(f0,dot(v,h));
  return nl*((1.-f)*diffuse/PI+distribution*visibility*f);
}

${directionalLight}
${reflectedInstruments}

// Solar shadow of a round-ended rail or housing. Analytical intersections
// keep the penumbra attached to the hardware as the view rotates.
float shadow(vec3 a,vec3 b,float radius){
  vec3 axis=b-a;
  float len=length(axis);
  axis/=len;
  vec3 d=p-a;
  float l=dot(sun,axis);
  float t=(l*dot(d,axis)-dot(d,sun))/max(.0001,1.-l*l);
  float u=clamp(dot(d,axis)+l*t,0.,len);
  vec3 foot=d-axis*u;
  t=-dot(foot,sun);
  float gap=length(foot+t*sun)-radius;
  float edge=.0025+.018*max(t,0.);
  return 1.-.94*smoothstep(.55*radius,1.37*radius,t)*(1.-smoothstep(-edge,edge,gap));
}
float exposure(){
  float lit=1.;
  for(int i=-1;i<=1;i+=2){
    float s=float(i);
    vec3 a=vec3(s*beam*.85,-.319,-1.26);
    vec3 b=vec3(s*beam*1.068,.355,-.7);
    lit*=shadow(a,b,.036);
    if(p.y<-.225)lit*=shadow(vec3(.62*s*beam,-.315,-1.09),vec3(1.24*s*beam,-.273,-.775),.032);
  }
  lit*=shadow(vec3(-beam,.387,-.673),vec3(beam,.387,-.673),.059);
  return lit;
}

// Radiance from the actual recessed lamps. The finite source size bounds
// the irradiance and keeps light local to each housing.
vec3 workLights(vec3 N,vec3 R,float alpha){
  vec3 spill=vec3(0.);
  for(int i=0;i<2;i++){
    vec3 d=lights[i].xyz*stretch-p;
    float r2=sq(lights[i].w),d2=max(1.e-7,dot(d,d));
    float attenuation=r2/(d2+r2);
    vec3 l=d*inversesqrt(d2);
    float facing=.12+.88*sat(dot(N,l));
    float reflection=pow(sat(dot(l,R)),7./(.1+alpha));
    spill+=tones[i].rgb*lamp(tones[i].w)*attenuation*attenuation*(.125*facing+.35*reflection);
  }
  return spill;
}

void main(){
  vec3 V=normalize(eye-p),N=normalize(n);
  float kind=finish.y;
  bool optic=kind>5.2&&kind<5.8;
  bool composite=kind>5.8;
  bool rubber=kind>6.18&&kind<6.6;
  bool matte=kind>6.65;
  float metallic=optic?.62:composite?.048:kind;
  float post=smoothstep(-.326,-.21,p.y)*(1.-smoothstep(.267,.35,p.y));
  vec3 axis=mix(vec3(1.,0.,0.),normalize(vec3(sign(p.x)*beam*.246,.762,.671)),post);
  if(abs(dot(axis,N))>.979)axis=vec3(0.,.9,.435);
  vec3 B=normalize(cross(N,axis)),T=cross(B,N);
  vec2 q=vec2(stock.x+.31*stock.z,stock.y+.65*stock.z);
  vec2 uv=mix(q,vec2(q.y,stock.x-sign(stock.x)*stock.y*.17),post);
  float wear=noise2(q*27.+vec2(12.,3.));
  // The outside lip is scuffed on the service side. Material is worn
  // through in scattered, anisotropic tracks, especially at the joints.
  float lateral=abs(stock.x)-.407-.093*(stock.y+.319)/.704;
  float keeper=smoothstep(.013,.031,lateral)*(1.-smoothstep(.066,.082,lateral))*post;
  float joint=max(ridge(stock.y+.174,.052),ridge(stock.y-.216,.076));
  float repairs=.42+.58*smoothstep(-.4,.41,stock.x);
  float contact=keeper*(.26+.74*joint)*repairs;
  float broken=noise2(uv*vec2(156.,916.));
  float rubbed=smoothstep(.48,.82,broken)*contact;
  float scratch=ridge(fract(uv.y*607.+.09*sin(uv.x*217.))-.5,.064);
  float stain=noise2(uv*vec2(17.,294.))-.5;
  float scoredMetal=scratch*smoothstep(.48,.8,wear)*keeper;
  float pigment=noise2(q*187.);
  float line=noise2(uv*vec2(24.,1220.));
  float grit=grain(floor(q*1640.))-.5;
  float scored=pow(sat(1.-abs(.5-noise2(uv*vec2(12.,293.)+.9))*2.),6.);
  float scratches=scored*smoothstep(.61,.83,noise2(q*86.));
  float variance=dot(dFdx(N),dFdx(N))+dot(dFdy(N),dFdy(N));
  float lip=smoothstep(.035,.43,variance)*smoothstep(.32,.75,pigment)*metallic;
  float satin=sat(metallic*1.52)*(.3+.7*smoothstep(.18,.5,finish.x));
  float abrade=(line-.5)*satin;
  float polish=(rubber||stock.y<-.26)?smoothstep(.57,.88,wear):0.;
  float tooth=noise2(q*429.+21.*wear)-.5;
  float enamel=.5-.5*smoothstep(.53,.88,metallic);
  float rough=clamp(finish.x+.069*grit+.16*abrade+.19*(pigment-.5)+.18*tooth*enamel-.073*polish-.07*lip-.11*rubbed+.14*stain*keeper,.26,.92);
  float alpha=min(.95,rough*rough+min(.32,.24*variance));
  vec2 widths=max(vec2(.048),alpha*vec2(1.-.44*satin,1.+.56*satin));
  N=normalize(N+T*(.028*grit+.018*(wear-.5)+.067*tooth)+B*(.052*abrade+.034*scratches+.059*(pigment-.5)));
  B=normalize(cross(N,T));
  T=cross(B,N);
  mat3 toLocal=mat3(vec3(T.x,B.x,N.x),vec3(T.y,B.y,N.y),vec3(T.z,B.z,N.z));
  vec3 v=toLocal*V;
  vec3 R=reflect(-V,N);
  float nv=sat(v.z);
  vec3 albedo=coat.rgb*coat.rgb*(1.+.11*grit+.16*abrade+.14*(wear-.5)+.078*(pigment-.5));
  albedo+=vec3(.12,.117,.105)*satin*(.09*scratches+.26*lip);
  // Burnishing at the hand rests and rounded returns is carried in
  // stock coordinates. Interrupted parallel grooves catch the moving sun.
  float touch=smoothstep(.45,.535,abs(stock.x))*smoothstep(.22,.29,-stock.y)*smoothstep(-.76,-.55,stock.z);
  float grainCut=smoothstep(.62,.84,noise2(q*vec2(268.,71.)))*smoothstep(.27,.61,pigment);
  float wearMetal=(.064*rubbed+.047*scoredMetal+.022*stain*keeper)*satin;
  albedo=max(vec3(.00002),albedo+vec3(.97,.91,.81)*wearMetal);
  albedo+=touch*vec3(.024,.020,.014)*grainCut*satin;
  if(masked())discard;
  if(kind>=1.99&&kind<5.1){
    float level=lamp(kind);
    float fresnelEdge=1.-sq(nv);
    float diffusion=.87+.1*line+.06*pigment;
    gl_FragColor=vec4(coat.rgb*level*diffusion+vec3(.18)*sq(level)*(1.-.4*fresnelEdge),1.);
    return;
  }
  if(rubber){
    float nap=.5*(sin(2618.*q.y+8.*wear)+sin(2128.*(q.x+.3*q.y)));
    albedo*=1.+.18*polish+.21*grit+.06*nap;
  }
  float ao=.088+.912*pow(coat.a,1.18);
  vec3 f0=mix(vec3(.036),albedo,metallic);
  vec3 diffuse=albedo*(1.-.86*metallic);
  float frame=smoothstep(-.35,-.18,p.y);
  vec3 openDir=normalize(openSky);
  vec3 ambient=lookOutside(normalize(openDir+.55*N+vec3(0.,.32,-.64)),.84);
  float outerView=mix(.08+.92*aperture(openDir),.69+.31*aperture(openDir),frame);
  float access=aperture(sun)*exposure();
  // Resolve diffuse sky, directed sun, cabin radiosity and reflections
  // separately. Only the tiny built-in work lamps emit in darkness.
  float skyView=outerView*(.35+.65*ao);
  vec3 irradiance=ambient*(.18+.86*skyView);
  vec3 directSun=direct(toLocal*sun,v,diffuse,f0,widths)*solar*access;
  vec3 base=albedo*irradiance*(1.-.53*metallic);
  vec3 indirect=(diffuse+.27*f0)*scatter*(ambient+.15*solar*access);
  vec3 spec=radiance(R,rough,p)*fresnel(f0,nv)*(1.-.67*alpha);
  spec*=.76*mix(.39,.89,smoothstep(-.44,.28,dot(R,openDir)));
  spec*=1.+keeper*(.12*scoredMetal+.23*stain-.18*rubbed)+.33*touch*grainCut;
  vec3 led=workLights(N,R,alpha);
  base+=vec3(.004,.003,.002)*rubbed*(.25+.75*sq(1.-nv))*irradiance;
  if(matte){
    led*=.055;
    spec*=.53;
  }
  if(optic){
    spec=radiance(R,.21,p)*mix(vec3(.038,.079,.095),vec3(.38,.54,.58),fifth(1.-nv));

  }
  if(composite){
    spec*=rubber?.5:.26;
    directSun*=rubber?.83:.5;

    if(matte){base*=.43;spec*=.18;directSun*=.06;}
  }
  vec3 light=(base+led)*ao+indirect+directSun*(.06+.94*ao)+spec*(.09+.91*ao);
  // Side light from adjacent panes, adapted from graphics-canopy #57.
  // The reflected hue and illuminance follow the actual sky or hangar.
  float sideSky=.35+.65*sat(.5-.5*N.z+.25*N.y);
  float sheen=pow(1.-sat(abs(dot(N,V))),3.);
  float open=frame*(.35+.65*ao)*sideSky;
  light+=ambient*open*(.46*albedo+.029*sheen*(1.-.6*rough));
  // The exterior probe excludes dynamic particles. Heated gas at the
  // windward end lights the forward returns and the backs of the bezels.
  light+=entry*entry*vec3(1.,.215,.051)*(.29+1.85*open)*(.2+.8*ao)*
    (albedo+.072+.16*sheen+f0*pow(sat(-R.z),3.));
  light+=spill(N,R,metallic,rough);
  light+=vec3(.00011,.00016,.00019)+albedo*vec3(.006,.008,.01)*ao;
  vec3 mapped=light*(1.+light*.12)/(1.+light);
  gl_FragColor=vec4(pow(mapped,vec3(.498))+.008*grit,1.);
}`

const paneVertex = `
precision highp float;
attribute vec3 position,normal;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform vec3 stretch;
varying vec3 p,n;
varying vec2 coords;
void main(){
  gl_Position=worldViewProjection*vec4(position,1.);
  p=position*stretch;
  n=normal/stretch;
  coords=uv;
}`

const paneFragment =
  shared +
  `
varying vec3 p,n;
varying vec2 coords;
${panelLight}
// Image of the instrument faces and their inner lips in the laminate.
// Trace against the same planes used by the display housings. The angular
// field is deliberately soft so targets remain readable against the glass.
vec3 reflectedDeck(vec3 origin,vec3 direction){
  vec3 center=vec3(0.,-.3832,-.82982);
  vec3 front=vec3(0.,1.,.147);
  float facing=-dot(direction,front);
  float t=dot(origin-center,front)/max(.05,facing);
  vec3 hit=origin+direction*t;
  float edge=max(abs(hit.x)-.221,abs(hit.z+.87)-.31);
  float soft=1.-smoothstep(-.045,.039,edge);
  float powered=.21*soft+.24*ridge(edge,.006);
  vec3 colour=vec3(0.);
  if(soft>.001 && t>0. && facing>.15){
    vec2 uv=vec2(.5+hit.x/.442,(.354-dot(hit-center,normalize(vec3(0.,.147,-1.))))/.626);
    colour=sqrt(emitted(uv,0.))*powered*smoothstep(.15,.66,facing);
  }
  // A point sees only the screen on its own side of the foredeck.
  float s=origin.x<0.?-1.:1.;
  center=.85*vec3(.445*s,-.355,-.845);
  front=vec3(-.48*s,.73,.68);
  facing=-dot(direction,front);
  t=dot(origin-center,front)/max(.05,facing);
  if(t>0.&&facing>.08){
    hit=origin+direction*t;
    vec2 xy=hit.xy/(-min(-.06,hit.z));
    edge=max(abs(xy.x*s-.543)-.197,abs(xy.y+.46)-.128);
    soft=1.-smoothstep(-.044,.042,edge);
    if(soft>.001){
      vec2 uv=vec2(.5+(xy.x*.468987-.25*s)/.21,(-.262-xy.y*.834066)/.248);
      vec3 tint=sqrt(emitted(uv,s));
      colour+=smoothstep(.15,.58,facing)*(.32*soft+.37*ridge(edge,.012))*tint;
    }
  }
  return colour;
}
void main(){
  vec3 ray=normalize(p-eye),N=normalize(n);
  if(dot(N,ray)>0.)N=-N;
  vec3 R=reflect(ray,N);
  float cosine=-dot(ray,N);
  float f=.034+.84*fifth(1.-cosine);
  vec2 d=min(coords,1.-coords);
  float edge=exp(-min(d.x,d.y)*19.);
  float sunward=pow(sat(dot(ray,sun)),9.);
  // Trace the secondary image through both interfaces of the 13 mm pane.
  // Refraction at parallel faces leaves the ghost parallel but displaced.
  vec3 T=refract(ray,N,1./1.514);
  vec3 offset=(T+reflect(T,N))*(.013/max(.1,-dot(T,N)));
  vec3 glint=reflectedDeck(p/stretch,R/stretch);
  glint+=vec3(.49,.57,.55)*reflectedDeck((p+offset)/stretch,R/stretch);
  // Faint off-axis wipe marks remain affixed to the glass during zoom.
  vec2 uv=vec2(p.x/stretch.x,p.y+.2*p.z);
  float dust=grain(floor(uv*1201.));
  float veil=noise2(uv*36.)*noise2(uv*9.);
  float streak=noise2(vec2(2.3*uv.x,138.*length(uv-vec2(.16,-.52))));
  float grit=veil*(.28+.32*streak+.4*dust)+.49*smoothstep(.966,1.,dust);
  vec3 sheen=vec3(.063,.11,.155)*(.031+edge*.74+f*.67);
  sheen*=.09+.91*day;
  sheen+=glint*(f+.019);
  sheen+=day*vec3(.10,.21,.28)*pow(abs(ray.x),2.)*sat(.3+dot(ray,sun))*(.19+edge)*(.8+.2*dust);
  sheen+=day*vec3(.23,.32,.4)*pow(sat(dot(R,sun)),47.)*(.12+.88*edge);
  sheen+=day*vec3(.93,.91,.75)*sunward*(.008+edge*(.08+.18*grit));
  float seal=exp(-min(d.x,d.y)*49.);
  float drag=pow(streak,3.)*smoothstep(.38,.83,veil+.22*dust);
  sheen+=vec3(.86,.89,.94)*grit*(.011+.061*edge+.062*sunward);
  sheen+=vec3(.43,.43,.38)*drag*(.21*edge+.14*sunward);
  sheen+=vec3(.022,.054,.058)*seal*(.58+.42*dust);

  gl_FragColor=vec4(sheen*reveal,1.);
}`

// The same parts for the light stage, which knows the real sun, sky and port.
const litSolid = () =>
  splice(solidFragment, [
    before('uniform vec3 sun,sky,stretch,eye;', cabinOutputs),
    before('// Solar shadow of a round-ended rail', cabinFunctions),
    ['if(kind>=1.99&&kind<5.1){', 'if(kind>=1.99&&kind<5.1){' + cabinLamp],
    before('  float ao=.052+.948*pow(coat.a,1.36);', cabinSurface),
  ])
const litPane = () => {
  const source = splice(paneFragment, [before('uniform vec3 sun,sky,stretch,eye;', canopyInputs)])
  return source.slice(0, source.lastIndexOf('void main(){')) + canopySurface
}

export function coatings(scene: Scene, camera: Camera, root: TransformNode) {
  const pipeline = pipelineOf(scene)
  function make(
    name: string,
    vertexSource: string,
    fragmentSource: string,
    attributes: string[],
    additive = false,
  ) {
    const material = new ShaderMaterial(
      'Flight deck · ' + name,
      scene,
      { vertexSource, fragmentSource },
      {
        attributes,
        samplers: ['instrumentsLight', 'maneuverLight', 'outside', ...(pipeline && additive ? ['surfaceGuide'] : [])],
        uniforms: [
          'worldViewProjection',
          'stretch',
          'sun',
          'sky',
          'eye',
          'power',
          'entry', 'day', 'world', 'solar', 'maxMip',
          'beam',
          'reveal',
          'lights',
          'tones',
          ...(pipeline ? ['world', 'sunLight', 'drops'] : []),
        ],
        needAlphaBlending: additive,
      },
    )
    if (additive) {
      material.backFaceCulling = false
      material.disableDepthWrite = true
      material.alphaMode = pipeline ? Constants.ALPHA_PREMULTIPLIED : Constants.ALPHA_ADD
    }
    return material
  }
  const shell = make('anodized alloys', solidVertex, pipeline ? litSolid() : solidFragment, [
    'position',
    'normal',
    'color',
    'uv',
    'uv2',
    'bent',
    'transfer',
  ])
  const pane = make('laminated glass', paneVertex, pipeline ? litPane() : paneFragment, ['position', 'normal', 'uv'], true)
  const surfaces = [shell, pane]
  const harden = pipeline?.soften(pane)
  const disconnect = connectDeck(root, scene, surfaces)
  const up = Vector3.Up(),
    sky = new Vector3(),
    key = new Vector3(),
    eye = new Vector3()
  const inverse = new Quaternion()
  const beam = new Vector3(),
    drops = new Vector4()
  let clock = 0
  // Stands in until the view outside has been captured.
  const overcast = pipeline
    ? new RawCubeTexture(
        scene,
        Array.from({ length: 6 }, () => new Uint8Array([112, 128, 142, 255])),
        1,
        Constants.TEXTUREFORMAT_RGBA,
        Constants.TEXTURETYPE_UNSIGNED_BYTE,
        false,
      )
    : undefined
  // The sun, the sky and the rain of the light stage.
  function outside() {
    if (!pipeline) return
    const { sun, sunward, weather, site, flow, sky: cube } = pipeline.frame
    // Over a landing site the horizon takes the sun away.
    const up = site ? Math.min(1, Math.max(0, (sunward.y + 0.03) / 0.06)) : 1
    beam.set(sun.r * up, sun.g * up, sun.b * up)
    // Air streams the water off the glass once the ship is under way.
    const step = Math.min(0.1, Math.max(0, weather.time - clock))
    clock = weather.time
    const rate = 0.05 + 1.6 * Math.min(1, flow.mach * 4)
    drops.set(
      weather.rain > 0 ? Math.min(1, 0.35 + weather.rain / 25) : 0.45 * Math.max(0, weather.wet),
      (drops.y + step * rate) % 1000,
      weather.time % 3600,
      flow.mach,
    )
    shell.setVector3('sunLight', beam)
    pane.setVector3('sunLight', beam).setVector4('drops', drops)
    pane.setTexture('outside', cube?.isReady() ? cube : overcast!)
  }
  function illuminate(lamps: Lamp[]) {
    const xyz = new Array<number>(8).fill(0),
      tones = new Array<number>(8).fill(0)
    lamps.slice(0, 2).forEach(({ at, size, coat: [rgb, , kind] }, i) => {
      xyz.splice(4 * i, 4, ...at, size)
      tones.splice(4 * i, 4, (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, kind)
    })
    shell.setArray4('lights', xyz).setArray4('tones', tones)
  }
  let captured = false
  function update(throttle: number, sun: Vector3, stretch: Vector3, reveal: number, entry: number, daylight: number, solar: Vector3) {
    const field = scene.metadata?.gravityRadiance
    if(field?.isCube && field.isReady() && scene.metadata?.gravityRadianceTarget==='vessel'){
      if(!captured) shell.setDefine('CABIN_CAPTURE', true)
      captured=true
      shell.setTexture('outside',field).setFloat('maxMip',Math.log2(field.getSize().width))
    } else if(captured){
      shell.removeTexture('outside')
      shell.setDefine('CABIN_CAPTURE',false)
      captured=false
    }
    shell.setVector3('solar',solar)
    const view = camera.getViewMatrix()
    Vector3.TransformNormalToRef(sun, view, key)
    Vector3.TransformNormalToRef(up, view, sky)
    // Keep the light in world space and the observer at the physical eye
    // while the host pitches and translates the deck during a camera move.
    if (root.rotationQuaternion) inverse.copyFrom(root.rotationQuaternion)
    else Quaternion.FromEulerAnglesToRef(root.rotation.x, root.rotation.y, root.rotation.z, inverse)
    inverse.conjugateInPlace()
    root.position.negateToRef(eye)
    eye.rotateByQuaternionToRef(inverse, eye)
    sky.rotateByQuaternionToRef(inverse, sky).normalize()
    key.rotateByQuaternionToRef(inverse, key).normalize()
    outside()
    for (const m of surfaces) {
      m.setVector3('sky', sky)
        .setVector3('sun', key)
        .setVector3('stretch', stretch)
        .setVector3('eye', eye)
        .setFloat('day', daylight)
        .setFloat('entry', entry)
        .setFloat('power', throttle)
        .setFloat('beam', 0.526 * stretch.x)
        .setFloat('reveal', reveal)
    }
  }
  return {
    shell,
    pane,
    update,
    illuminate,
    dispose() {
      disconnect()
      harden?.()
      overcast?.dispose()
      for (const m of surfaces) m.dispose()
    },
  }
}
