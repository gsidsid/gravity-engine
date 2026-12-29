import { response, surfaceOutputs } from '../light/glsl'
import { plating } from '../light/plating'
import { foldUniforms, foldVertex } from './folds'
import { scarFragment, scarUniforms } from './scars'
import { coverageGLSL } from './reveal'
import { inkGLSL } from '../light/ink'
import { inkTextures, type Marking } from '../light/marks'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { stationLight } from './environment'

// Station porcelain shares the signage sheet. The hull instead receives
// its plating coordinates per vertex and generates the surface in place.
// R holds powder-coat grain, G brushed finish and BA insulation slope.
function detailSheet(pixels: Uint8Array) {
  // Grain occupies the second tile of the final row. This also leaves
  // the station's signage and cladding atlas untouched.
  const n = 256
  let state = 32937
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  const folds = new Float32Array(16 * 16)
  for (let i = 0; i < folds.length; i++) folds[i] = random()
  const h = (x: number, y: number) => folds[(x & 15) + 16 * (y & 15)]
  for (let y = 0; y < n; y++) {
    const line = random()
    for (let x = 0; x < n; x++) {
      const u = x / 16 + 0.22 * Math.sin((y * Math.PI) / 32) + 0.08 * Math.cos((y * Math.PI) / 8)
      const v = y / 16 + 0.24 * Math.cos((x * Math.PI) / 64) + 0.12 * Math.sin((x * Math.PI) / 16)
      const i = Math.floor(u),
        j = Math.floor(v)
      const a = u - i,
        b = v - j,
        other = a + b > 1
      const dx = other ? h(i + 1, j + 1) - h(i, j + 1) : h(i + 1, j) - h(i, j)
      const dy = other ? h(i + 1, j + 1) - h(i + 1, j) : h(i, j + 1) - h(i, j)
      const k = 4 * (x + 1024 * (768 + y))
      pixels[k] = 128 + random() * 249
      pixels[k + 1] = 128 + line * 166 + random() * 72
      pixels[k + 2] = 128 + dx * 120 + random() * 12
      pixels[k + 3] = 128 + dy * 120 + random() * 12
    }
  }
  for (let y = 768; y < 1024; y++) {
    const a = y * 4096
    pixels.copyWithin(a + 1024, a, a + 1024)
  }
  return pixels
}

const vertexSource = `
precision highp float;
attribute vec3 position,normal;
attribute vec4 color;
attribute vec2 uv,uv2;
uniform mat4 world,worldViewProjection;
varying vec3 n,p,local;
varying vec4 surface,detail;
#ifndef STATION
attribute vec3 plate;
varying vec3 sheet;
${foldVertex}
#endif
void main(){
  vec3 place=position,facing=normal;
#ifndef STATION
  sheet=plate;
  fold(place,facing);
#endif
  gl_Position=worldViewProjection*vec4(place,1.);
  local=position;
  n=mat3(world)*facing;
  p=(world*vec4(place,1.)).xyz;
  surface=color;detail=vec4(uv,uv2);
}`

const fragmentSource = `
precision highp float;
${surfaceOutputs}
${response}
varying vec3 n,p,local;
varying vec4 surface,detail;
uniform vec3 cameraPosition;
uniform mat4 world;
uniform float beacon;
uniform highp sampler2D inkMap;
uniform sampler2D inkFar;
uniform vec4 inkGrid,inkPlace;
${inkGLSL}
float sq(float v){return v*v;}
float lamp(vec3 pos,vec3 origin,float width){
  vec3 r=(pos-origin)/width;
  return 1./sq(1.+dot(r,r));
}

#ifdef STATION
uniform sampler2D marks;
uniform vec3 key,keyTint;
uniform vec3 earthCenter,daylight;
uniform vec4 earthFrame;
uniform float studio;
#ifdef EARTH_TEXTURES
 uniform sampler2D land,weather;
#endif
vec4 microstructure(vec2 q){
  // Explicit derivatives do not jump at wrapped coordinates.
  vec2 origin=vec2(.25,.75);
  vec2 uv=origin+(.003+.244*fract(q));
  return textureGrad(marks,uv,dFdx(q)*.244,dFdy(q)*.244);
}
float sat(float v){return clamp(v,0.,1.);}
float pow5(float x){float y=x*x;return y*y*x;}

// Approximate radiance returning along the reflected ray. Intersect the
// solver's camera-relative sphere, then sample the very same equirectangular
// maps and moving cloud layer as the main horizon pass.
vec3 reflection(vec3 r,float rough){
  if(studio>.5){
    float strip=(1.-smoothstep(0.,.055+.22*rough,abs(abs(r.x)-.48)));
    float top=smoothstep(.95-.24*rough,1.,r.y);
    return vec3(.044,.068,.116)+vec3(.34,.51,.82)*strip*smoothstep(-.36,.5,r.y)+vec3(1.,.94,.78)*top;
  }
  float h=length(earthCenter)-1.;
  float down=dot(r,earthCenter);
  float disc=down*down-h*(2.+h);
  float horizon=down-sqrt(max(0.,h*(2.+h)));
  float spread=.004+.24*rough*rough;
  float hit=smoothstep(-spread,spread,horizon);
  vec3 sky=vec3(.006,.012,.028);
  float air=1.-smoothstep(.0004,.015,h);
  sky=mix(sky,mix(vec3(.32,.53,.81),vec3(.046,.185,.48),sat(r.y*1.8)),air);
  vec3 earth=vec3(.045,.156,.336);
  vec3 normal=normalize(r*(down-sqrt(max(0.,disc)))-earthCenter);
  float day=smoothstep(-.28,.26,dot(normal,daylight));
#ifdef EARTH_TEXTURES
  vec3 q=vec3(normal.x,normal.y*earthFrame.y-normal.z*earthFrame.x,normal.y*earthFrame.x+normal.z*earthFrame.y);
  vec2 uv=vec2(atan(q.x,q.z)*.15915494+earthFrame.z,asin(clamp(q.y,-1.,1.))*.31830989+.5);
  vec3 terrain=texture2D(land,uv,rough*5.).rgb;
  float clouds=texture2D(weather,uv,rough*4.).r;
  vec3 sea=mix(terrain*terrain+.015,vec3(.013,.079,.235),smoothstep(.006,.12,terrain.b-terrain.r));
  earth=mix(sea,vec3(.89,.896,.93),smoothstep(.07,.9,clouds));
  earth=mix(vec3(.016,.052,.123),earth,day);
#endif
  float limb=exp(-abs(horizon)/(.017+spread))*(1.-air);
  earth=mix(earth,vec3(.28,.19,.126),air);
  vec3 env=mix(sky,earth,hit);
  env+=vec3(.28,.61,1.14)*limb*(.78+day*.62);
#ifdef EARTH_TEXTURES
  // Match the warm low-orbit scattering layer in the horizon pass. Use
  // broad radiance lobes for cloudy regions instead of marching every ray.
  float orbit=smoothstep(.018835,.05023,h)*(1.-smoothstep(.12556,.28253,h));
  float mist=exp(-max(0.,disc)*4.79);
  vec3 twilight=mix(vec3(.036,.066,.059)+earth*.18,vec3(.89,.67,.422),mist);
  vec3 haze=mix(vec3(.01,.024,.026),vec3(.24,.54,.6),limb);
  haze+=vec3(.548,.247,.113)*limb*limb;
  env=mix(env,mix(haze,twilight,hit),orbit*.85);
#endif
  env+=vec3(.92,.755,.51)*pow(sat(dot(r,daylight)),24./max(.08,rough))*.87;
  return env;
}
#else
uniform float power,linerHeat;
varying vec3 sheet;
${plating}
${scarFragment}
Harm harmAt(vec3 at,vec3 face){Scar s=scarOf(at,face);return Harm(s.damage,s.hit,s.soot);}
${coverageGLSL}
// Gas light reaches the throat immediately. The incandescent liner is a
// separate, much dimmer source that persists in the absence of gas.
// Only marked metal within the three main bells can enter this function.
vec3 boreRadiance(){
  if(detail.w>=0.||(power<=0.&&linerHeat<=0.))return vec3(0.);
  vec3 side=vec3(local.xy,abs(local.z));
  vec3 q=side.z>2.4?(side-vec3(-12.,0.,4.55))/1.11:(side-vec3(-10.15,0.,0.))/.68;
  float r2=dot(q.yz,q.yz);
  float depth=smoothstep(.02,.83,q.x);
  float core=1.-smoothstep(.025,.69,r2);
  float heat=linerHeat*linerHeat;
  vec3 ember=vec3(.28,.047+.024*heat,.008)*heat*linerHeat*(.15+.85*depth);
  vec3 gas=mix(vec3(.026,.16,.60),vec3(.69,.84,1.),core);
  float energy=power*(.33+1.15*depth+3.35*core);
  return ember+gas*energy;
}
#endif

void main(){
  vec3 N=normalize(n),V=normalize(cameraPosition-p);
  float kind=abs(detail.w),rough=detail.z;
  bool tile=kind>1.&&kind<1.5;
  float metal=tile?.111:min(kind,.96);
  vec3 base=surface.rgb;
  float ao=surface.a;
#ifdef STATION
  vec3 atlas=texture2D(marks,detail.xy).rgb;
  vec2 at=detail.xy*1024.;
  // The name board has its paint below the sheet, in its own proportions.
  if(all(equal(floor(detail.xy*4.),vec2(2.))))at=vec2((at.x-512.)*3.359,at.y+512.);
  vec4 print=inkPaint(at,at/vec2(1024.,1280.));
  vec2 worn=vec2(local.x+.6*local.z,local.y-.4*local.z)*1.7;
  print*=mix(1.,inkWear(worn,.5*(length(dFdx(worn))+length(dFdy(worn)))),.3);
  base*=atlas*atlas*(1.-print.a)+print.rgb;
  if(kind>3.5){
    float signal=kind>5.5?.24+beacon*1.35:1.;
    gl_FragColor=vec4(pack(base*signal*4.),0.);
    lumenSurface(N,vec3(.1),.4,0.,1.,1.,1.,0.);
    return;
  }
  float scale=.32;
  // Object-locked mipmaps avoid crawling grain on panels smaller than a pixel.
  vec2 uv=vec2(local.x+.317*local.y,local.z+.761*local.y)*scale;
  vec4 fine=microstructure(uv*vec2(.47,.98))-.5;
  vec4 broad=microstructure(uv*.073)-.5;
  float scratch=fine.g*metal+fine.r*.51;
  float wear=dot(broad.ba,vec2(.6,.7));
  rough=clamp(rough+.087*scratch+.126*wear,.116,.86);
  base*=.978+.123*scratch+.154*wear;
  float oxide=smoothstep(.23,.48,wear-.21*scratch);
  base*=1.-oxide*vec3(.071,.102,.123);
  vec3 bump=vec3(fine.r,broad.g,fine.g)*(.035+.04*metal);
  if(kind>1.5&&kind<2.5){
    // The multi-layer blanket keeps broad crinkles after fine folds mip out.
    vec4 folds=microstructure(uv*.243)-.5;
    bump+=vec3(fine.b+folds.a,folds.b-fine.a,folds.a+fine.a)*.88;
    base*=vec3(1.25,.91,.59)*(1.08+.37*folds.a);
    rough=clamp(.32+.21*folds.b,.22,.53);
  }
  vec2 sheet=fract(detail.xy*4.);
  vec2 clearance=min(sheet,1.-sheet);
  float joint=exp(-min(clearance.x,clearance.y)*28.);
  if(kind<1.){
    float stain=smoothstep(-.15,.388,wear+.32*scratch);
    float oxide=(.13+.261*stain)*joint+.17*(1.-ao);
    base*=1.-vec3(.707,.836,.895)*oxide;
    rough=clamp(rough+.164*oxide-.093*stain,.22,.719);
    bump+=vec3(fine.a,fine.b,wear)*joint*.084;
  }
  if(kind<2.5)N=normalize(N+mat3(world)*bump);
  float nv=sat(dot(N,V));
  vec3 R=reflect(-V,N);
  if(kind>2.5){
    // Photovoltaic cover glass.
    R=normalize(R+mat3(world)*vec3(.005*sin(local.x*3.),-.046*(local.y-1.59),.004*local.z));
    base*=kind<3.125?.34:1.24;
    rough=kind<3.125?.13:.23;
  }
  vec3 env=reflection(R,rough);
  vec3 c=vec3(0.);
  float radius=length(local.xy);
  c+=vec3(.18,.237,.299)*base*max(0.,N.z)*ao*(.18+.82*pow(sat(dot(N,normalize(vec3(.132,.61,.534)))),3.));
  // Shore power illuminates the capture tunnel and wash around cabin windows.
  float port=exp(-abs(radius-5.23)*.66)*exp(-abs(local.z-39.8)*.34);
  float band=exp(-abs(radius-81.2)*.61)*smoothstep(6.,9.,abs(local.z));
  c+=vec3(.038,.153,.22)*port+vec3(.078,.044,.019)*band;
  // Four pairs of approach lamps spill onto the nickel latches. The flash
  // and physical lens use the same clock as their carrier quads.
  vec2 q=abs(local.xy);
  vec2 lobe=vec2(max(q.x,q.y),min(q.x,q.y));
  float jointLight=lamp(vec3(lobe,local.z),vec3(8.88,0.,40.34),1.498);
  vec3 dockGlow=vec3(.196,.351,.491)+beacon*vec3(.846,.143,.058);
  c+=dockGlow*jointLight*(.316+.91*base);
  c+=ao*sat(dot(N,normalize(key))+.17)*pow5(1.-nv)*(.071*keyTint+.06*env);
  float kindOut=1.;
  vec3 albedo=clamp(base,0.,.92);
  if(kind>2.5){kindOut=2.;albedo=vec3(.01,.013,.016);rough=kind<3.125?.02:.12;metal=0.;}
  if(kind>1.5&&kind<2.5){metal=.95;albedo=clamp(base,0.,1.)*vec3(1.,.82,.5);}
  vec3 nx=dFdx(N),ny=dFdy(N);
  rough=sqrt(sqrt(clamp(pow(rough,4.)+min(.18,.25*(dot(nx,nx)+dot(ny,ny))),0.,1.)));
  gl_FragColor=vec4(pack(max(c,vec3(0.))*.6),0.);
  lumenSurface(N,albedo,rough,metal,1.,mix(.5,1.,ao),kindOut,0.);
#else
  testHullCoverage();
  // Evaluate the gradients before branching. Derivatives within divergent
  // fragments are undefined on the narrow, grazing edges of decal quads.
  vec4 d=inkPaint(detail.xy*128.,detail.xy);
  vec2 scuffed=vec2(local.x*2.1,local.y*5.3+local.z*3.7);
  float scuffWidth=.5*(length(dFdx(scuffed))+length(dFdy(scuffed)));
  if(detail.x>=0.){
    // Outlines of the label, scuffed along the way the air runs.
    d*=inkWear(scuffed,scuffWidth);
    // Paint goes with the skin that carried it.
    Scar lost=scarOf(local,normalize(n*mat3(world)));
    if(d.a<.42||max(lost.damage,lost.hit)+.5*(wearNoise(local*2.3)*.7+wearNoise(local*17.)*.3)>.78)discard;
    base=pow(d.rgb/d.a,vec3(1./2.2));
    metal=.08;rough=.56;
  }
  if(kind>3.5){
    float k=kind>5.5?.56+.8*beacon:(kind>4.5?.69+power*.73:1.);
    gl_FragColor=vec4(pack(pow(base,vec3(2.2))*k*k*6.),0.);
    lumenSurface(N,vec3(.1),.3,0.,1.,1.,1.,1.);
    return;
  }
  base=pow(base,vec3(2.2));
  vec3 body=normalize(N*mat3(world)),bump=vec3(0.),glow=vec3(0.);
  Scar harmed=scarOf(local,body);
  vec3 dpx=dFdx(local),dpy=dFdy(local);
  float px=max(1e-5,.5*(length(dpx)+length(dpy))),solid=1.;
  vec2 q=vec2(-detail.x-(detail.x< -4.?5.:2.),detail.y),qx=dFdx(q),qy=dFdy(q);
  if(kind>2.5){solid=2.;base=vec3(.01,.013,.016);rough=kind<3.125?.02:.12;metal=0.;}
  else if(kind>1.5){
    // Foil blankets, quilted and creased.
    vec3 k=local*vec3(21.,23.,23.);
    bump=vec3(wearNoise(k),wearNoise(k+19.),wearNoise(k+43.))-.5;
    k*=2.7;
    bump=(bump+.45*(vec3(wearNoise(k),wearNoise(k+19.),wearNoise(k+43.))-.5))*.95*(1.-smoothstep(.01,.05,px));
    base=clamp(base*vec3(1.25,.91,.59),0.,1.)*vec3(1.,.82,.5);rough=.3;metal=.95;
  }else{
    vec3 along=vec3(1.,0.,0.),down=normalize(cross(body,along)+vec3(0.,1e-4,0.)),size=vec3(0.,0.,floor(sheet.z+.5));
    if(sheet.x>.05&&sheet.y>.05){
      size.xy=sheet.xy;
      float det=qx.x*qy.y-qx.y*qy.x;det=abs(det)<1e-14?1e-14:det;
      along=normalize((dpx*qy.y-dpy*qx.y)/det);down=normalize((dpy*qx.x-dpx*qy.x)/det);
    }
    vec3 side=vec3(local.xy,abs(local.z));
    // Three drives at the stern, and the mouths of the attitude jets.
    float fire=smoothstep(-6.6,-11.6,local.x);
    vec3 mouths[5]=vec3[5](vec3(-5.73,1.6,5.87),vec3(-5.73,-1.6,5.87),vec3(9.045,0.,2.6),vec3(-9.045,0.,6.6),vec3(-9.42,1.7,4.55));
    float jet=0.;
    for(int i=0;i<5;i++)jet=max(jet,lamp(side,mouths[i]+vec3(-.22,0.,0.),.62));
    jet=max(jet,lamp(side,vec3(9.2,2.3,1.04),.55));
    Harm harm=Harm(harmed.damage,harmed.hit,harmed.soot);
    Plate s=platingAt(local,body,q,along,down,size,tile,base,rough,metal,ao,fire,jet,harm,normalize(V*mat3(world)),px);
    base=s.albedo;rough=s.rough;metal=s.metal;ao=s.ao;bump=s.bump;
    glow+=scarGlow(scarHot*harmed.hit*(.2+.8*s.torn));
  }
  if(kind<2.5){
    bump+=harmed.bump;
    if(kind>1.5)base*=1.-.85*harmed.soot;
  }
  N=normalize(N+mat3(world)*bump);
  // Working lamps on the hull and the drives' own light on their cowls.
  vec3 side=vec3(local.xy,abs(local.z));
  glow+=boreRadiance();
  vec3 nav=local.z>0.?vec3(.028,.85,.62):vec3(1.,.043,.01);
  glow+=nav*(.023+.36*beacon)*lamp(side,vec3(-9.65,4.381,6.34),.363)*base;
  glow+=vec3(1.,.55,.21)*base*(.55*lamp(side,vec3(-8.238,2.753,5.65),.55)+.2*lamp(side,vec3(-8.098,2.327,1.448),.45));
  float reach=side.x-6.2,beam=smoothstep(-.12,.18,reach)*(1.-smoothstep(.64,2.51,reach));
  beam*=exp(-sq((side.y-.537+.341*reach)/(.078+.42*max(.0,reach)))-19.*sq(side.z-2.476));
  glow+=vec3(1.,.62,.3)*base*beam*.22;
  vec3 nx=dFdx(N),ny=dFdy(N);
  rough=sqrt(sqrt(clamp(pow(rough,4.)+min(.18,.25*(dot(nx,nx)+dot(ny,ny))),0.,1.)));
  gl_FragColor=vec4(pack(glow),0.);
  lumenSurface(N,base,rough,metal,1.,mix(.5,1.,ao),solid,1.);
#endif
}`

/** Both surfaces write material properties and emissive light only.
 * Globe and probe lighting are evaluated once in the frame lighting pass.
 * The station keeps its authored horizon accent on the docking lights. */
export function hardware(scene: Scene, name: string, labels: Marking, stationAtlas?: Uint8Array) {
  const station = !!stationAtlas
  const m = new ShaderMaterial(name, scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'normal', 'uv', 'uv2', 'color', ...(station ? [] : ['plate'])],
    uniforms: [
      'world', 'worldViewProjection', 'cameraPosition', 'beacon', 'inkGrid', 'inkPlace',
      ...(station
        ? ['earthCenter', 'earthFrame', 'daylight', 'studio', 'key', 'keyTint']
        : ['power', 'linerHeat', 'hullReveal', ...scarUniforms, ...foldUniforms]),
    ],
    samplers: ['inkMap', 'inkFar', ...(station ? ['marks'] : [])],
    defines: station ? ['STATION'] : [],
  })
  surfaceMaterial(m, station ? 'solid' : 'cutout')
  const ink = inkTextures(scene, labels)
  m.setTexture('inkMap', ink.map)
    .setTexture('inkFar', ink.small)
    .setVector4('inkGrid', Vector4.FromArray(ink.grid))
    .setVector4('inkPlace', Vector4.FromArray(ink.place))
  let marks: RawTexture | undefined
  if (stationAtlas) {
    marks = RawTexture.CreateRGBATexture(detailSheet(stationAtlas), 1024, 1024, scene, true, false)
    marks.name = 'station.surface'
    marks.anisotropicFilteringLevel = 8
    m.setTexture('marks', marks)
  } else m.setFloat('hullReveal', 1)
  const light = station ? stationLight(scene, m) : undefined
  return {
    material: m,
    update(_time: number, power: number, beacon: number, heat = 0) {
      m.setFloat('beacon', beacon)
      if (light) light()
      else m.setFloat('power', power).setFloat('linerHeat', heat)
    },
    dispose() {
      m.dispose()
      marks?.dispose()
      ink.map.dispose()
      ink.small.dispose()
    },
  }
}
