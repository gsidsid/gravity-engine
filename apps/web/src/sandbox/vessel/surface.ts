import { pipelineOf } from '../light/pipeline'
import { response, surfaceOutputs } from '../light/glsl'
import { plating } from '../light/plating'
import { wear } from '../light/wear'
import { foldUniforms, foldVertex } from './folds'
import { scarFragment, scarUniforms } from './scars'
import { coverageGLSL } from './reveal'
import { cladding } from './cladding'
import { inkGLSL } from '../light/ink'
import { inkTextures, type Marking } from '../light/marks'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { environment, environmentUniforms } from './environment'

// One mipmapped sheet for both structures. R stores powder-coat grain, G a
// brushed finish, BA the slope of staggered facets in thermal insulation.
function detailSheet(pixels: Uint8Array, station: boolean) {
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
  if (!station) cladding(pixels)
  return pixels
}

const vertexSource = `
precision highp float;
attribute vec3 position,normal,bent,transfer;
#ifndef STATION
attribute vec3 plate;
#endif
uniform vec3 skyIrradiance[9];
attribute vec4 color;
attribute vec2 uv,uv2;
uniform mat4 world,worldViewProjection;
varying vec3 n,p,local,skyFill,indirectTint;
varying vec4 surface,detail;
#ifndef STATION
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
  vec3 b=normalize(mat3(world)*bent);
  skyFill=skyIrradiance[0]+skyIrradiance[1]*b.y+skyIrradiance[2]*b.z+skyIrradiance[3]*b.x+
    skyIrradiance[4]*(b.x*b.y)+skyIrradiance[5]*(b.y*b.z)+skyIrradiance[6]*(3.*b.z*b.z-1.)+
    skyIrradiance[7]*(b.x*b.z)+skyIrradiance[8]*(b.x*b.x-b.y*b.y);
  indirectTint=transfer;
}`

const fragmentSource = `
precision highp float;
#ifdef LUMEN
${surfaceOutputs}
${response}
#ifndef STATION
${plating}
#endif
#endif
varying vec3 n,p,local,skyFill,indirectTint;
varying vec4 surface,detail;
uniform sampler2D marks;
#ifndef STATION
varying vec3 sheet;
#ifndef LUMEN
${wear}
#endif
${scarFragment}
#ifdef LUMEN
Harm harmAt(vec3 at,vec3 face){Scar s=scarOf(at,face);return Harm(s.damage,s.hit,s.soot);}
#endif
${coverageGLSL}
#endif
uniform highp sampler2D inkMap;
uniform sampler2D inkFar;
uniform vec4 inkGrid,inkPlace;
${inkGLSL}
#ifdef HARDWARE_RADIANCE
  uniform samplerCube gravityRadiance;
  uniform float maxRadianceMip;
#endif
vec4 microstructure(vec2 q){
  // Explicit derivatives do not jump at wrapped coordinates.
  vec2 origin=vec2(.25,.75);
  vec2 uv=origin+(.003+.244*fract(q));
  return textureGrad(marks,uv,dFdx(q)*.244,dFdy(q)*.244);
}
#ifndef STATION
vec4 ceramic(vec2 q){
  vec2 scale=vec2(.496,.246);
  return textureGrad(marks,vec2(.502,.752)+scale*fract(q),dFdx(q)*scale,dFdy(q)*scale);
}
vec4 repair(vec2 q){
  return textureGrad(marks,vec2(.002,.752)+.246*fract(q),dFdx(q)*.246,dFdy(q)*.246);
}
#endif
uniform vec3 cameraPosition,key,rim,keyTint,rimTint;
uniform float fill,time,power,beacon,linerHeat;
uniform vec3 earthCenter,daylight;
uniform vec4 earthFrame;
uniform float studio;
uniform mat4 world;
#ifdef EARTH_TEXTURES
 uniform sampler2D land,weather,cities;
#endif
#ifdef HARDWARE_PCF
 uniform highp sampler2DShadow hardwareDepth;
 uniform mat4 hardwareLight;
 uniform float hardwareTexel;
#endif
float sunlight(vec3 pos){
#ifdef HARDWARE_PCF
  vec3 uv=(hardwareLight*vec4(pos,1.)).xyz*.5+.5;
  if(min(min(uv.x,uv.y),uv.z)<0.||max(max(uv.x,uv.y),uv.z)>1.)return 1.;
  vec3 d=vec3(.54*hardwareTexel,.54*hardwareTexel,0.);
  float s=texture2D(hardwareDepth,uv+d)+texture2D(hardwareDepth,uv-d)
     +texture2D(hardwareDepth,uv+vec3(d.x,-d.y,0.))
     +texture2D(hardwareDepth,uv+vec3(-d.x,d.y,0.));
  return mix(.055,1.,s*.25);
#else
  return 1.;
#endif
}
float sat(float v){return clamp(v,0.,1.);}
float sq(float v){return v*v;}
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
  vec2 wind=vec2(.126+earthFrame.w,.03*(1.-smoothstep(.126,.421,abs(uv.y-.5))));
  float clouds=texture2D(weather,uv+wind,rough*4.).r;
  float lights=texture2D(cities,uv,rough*3.).r;
  vec3 sea=mix(terrain*terrain+.015,vec3(.013,.079,.235),smoothstep(.006,.12,terrain.b-terrain.r));
  earth=mix(sea,vec3(.89,.896,.93),smoothstep(.07,.9,clouds));
  earth=mix(vec3(.016,.052,.123)+vec3(1.,.42,.138)*lights*(1.-clouds),earth,day);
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

vec3 light(vec3 base,vec3 N,vec3 V,vec3 L,vec3 color,vec3 f0,float metal,float rough){
  float nl=max(dot(N,L),0.),nv=max(.045,dot(N,V));
  vec3 H=normalize(L+V);
  float nh=sat(dot(N,H)),vh=sat(dot(V,H));
  float a2=max(.003,sq(rough*rough));
  // Brushed conductors broaden the GGX lobe along the machine direction.
  vec3 T=mat3(world)[0];
  if(abs(dot(T,N))>.931)T=mat3(world)[1];
  T=normalize(T-N*dot(T,N));
  vec3 B=cross(N,T);
  float aspect=1.+.78*smoothstep(.42,.72,metal);
  float d=a2/sq(max(.003,sq(dot(H,T))/aspect+sq(dot(H,B))*aspect+a2*nh*nh));
  vec3 f=f0+(1.-f0)*pow5(1.-vh);
  float k=sq(rough+1.)*.125;
  float mask=1./max(.04,mix(nl,1.,k)*mix(nv,1.,k));
  vec3 result=base*(1.-.78*metal)*(1.-f)+.097*f*d*mask;
  // A thin dielectric clear coat on painted surfaces, attenuating the
  // underlying layer by the amount reflected at the outer interface.
  float coat=(1.-smoothstep(.22,.42,metal))*(.034+.18*pow5(1.-vh));
  float gloss=.008/sq(1.-.992*nh*nh);
  return color*nl*mix(result,vec3(.047*gloss),coat);
}
float lamp(vec3 pos,vec3 origin,float width){
  vec3 r=(pos-origin)/width;
  return 1./sq(1.+dot(r,r));
}

#ifndef STATION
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
    #ifdef LUMEN
      gl_FragColor=vec4(pack(base*signal*4.),0.);
      lumenSurface(N,vec3(.1),.4,0.,1.,1.,1.,0.);
    #else
    gl_FragColor=vec4(sqrt(max(vec3(0.),base))*signal,1.);
    #endif
    return;
  }
  float scale=.32;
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
    #ifdef LUMEN
      gl_FragColor=vec4(pack(pow(base,vec3(2.2))*k*k*6.),0.);
      lumenSurface(N,vec3(.1),.3,0.,1.,1.,1.,1.);
    #else
    gl_FragColor=vec4(base*k,1.);
    #endif
    return;
  }
  base=pow(base,vec3(2.2));
  float scale=1.;
#ifdef LUMEN
  {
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
    return;
  }
#endif
#endif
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
#ifndef STATION
  // Project cladding along the longitudinal grain. The tangent-to-keel
  // transition blends only at the chine, keeping panels stable when banked.
  vec3 ln=normalize(N*mat3(world));
  float sideWeight=smoothstep(.47,.89,abs(ln.z));
  vec2 top=vec2(local.x-.106*abs(local.z),local.z+.082*local.y);
  vec2 flank=vec2(local.x+.067*local.y,local.y-.103*abs(local.z));
  vec4 brick=mix(ceramic(top*vec2(.194,.417)),ceramic(flank*vec2(.198,.394)),sideWeight);
  vec4 scar=repair(uv*vec2(.148,.243));
  vec4 pitting=repair(uv*.581);
  float nozzle=1.-smoothstep(-11.8,-7.43,local.x);
  float sooty=1.-smoothstep(.027,.513,ao);
  float zinc=smoothstep(.081,.91,scar.r);
  float chip=smoothstep(.143,.573,scar.g+pitting.g*.967);
  if(tile){
    base*=mix(.643,1.281,brick.r);
    rough=clamp(rough+.288*(brick.g-.551)+.098*scar.b,.22,.843);
    vec3 slope=vec3(brick.b-.5,(brick.a-.5)*sideWeight,(brick.a-.5)*(1.-sideWeight));
    bump+=slope*.382;
    // Hot deposits leach progressively into the porous substrate.
    float carbon=(1.-brick.r)*.77+scar.b*(.53+.37*nozzle);
    base*=1.-min(vec3(.693),vec3(.207,.241,.31)*carbon);
  }
  // Border coordinates are relative to an actual indexed shell patch.
  // Normalise by screen derivatives for subpixel coverage at orbital scale.
  float edge=0.;
  vec2 q=vec2(-detail.x-(detail.x< -4.?5.:2.),detail.y);
  vec2 aa=max(fwidth(q),vec2(.00001));
  vec2 meter=aa/max(.0001,length(fwidth(local)));
  if(detail.x< -1.8){
    vec2 dist=min(q,1.-q)/max(meter,.0001);
    float d=min(dist.x,dist.y);
    float pixel=length(fwidth(local));
    float width=mix(.009,.019,smoothstep(.27,.83,scar.b));
    float seam=1.-smoothstep(-.09,1.03,(d-width)/pixel);
    float highlight=1.-smoothstep(-.03,1.12,abs(d-width-.009)/pixel);
    float fade=1.-smoothstep(.063,.372,pixel);
    float corner=length(dist-vec2(.078,.079));
    float fastener=(1.-smoothstep(.005,.019+pixel*.57,corner))*fade;
    edge=exp(-d*13.)*fade;
    base*=1.-min(.894,(.66*seam+.479*fastener)*fade);
    base+=vec3(.083,.073,.053)*highlight*fade*(.46+chip);
    float trapped=(.082+.31*scar.b+.151*pitting.b)*edge;
    base*=1.-trapped;
    rough+=.082*trapped;
    if(kind<1.49){
      float exposed=max(chip,.26*scar.a)*edge;
      base=mix(base,vec3(.18,.144,.099),exposed*.64);
      metal=mix(metal,.758,exposed);
      rough=mix(rough,.349,exposed);
    }
  }
  if(kind<1.5&&detail.x<0.){
    float pits=clamp(chip+pitting.a*.34,0.,1.);
    float scored=clamp(scar.a+.41*pitting.a,0.,1.);
    float corner=smoothstep(.043,.362,1.-ao);
    float erosion=clamp((.087+.542*nozzle+.371*corner)*pits,0.,.841);
    // Patches of replacement undercoat and polished rivet heads. Wear
    // exposes pale zinc over graphite, dark titanium through pale enamel.
    float pale=smoothstep(.07,.293,base.g);
    vec3 undercoat=mix(vec3(.191,.171,.146),vec3(.133,.119,.104),pale);
    base=mix(base,undercoat,erosion*.706);
    base*=1.-(.214*zinc+.18*scar.b+.253*corner*pitting.b);
    base+=vec3(.021,.019,.016)*scored;
    float scorch=nozzle*(.234+.704*scar.b+.68*pitting.b+.19*sooty);
    base*=1.-min(vec3(.691),scorch*vec3(.34,.419,.536));
    rough=clamp(rough+.134*erosion-.178*zinc+.11*scored+.087*scar.b,.122,.84);
    bump+=vec3(scored,erosion,scar.b)*.062;
    vec3 portSide=vec3(local.xy,abs(local.z));
    float baked=lamp(portSide,vec3(-10.93,.41,5.93),2.29);
    float pit=baked*pits;
    bump.z+=pit*.237;
    base*=1.-.29*baked-.51*pit;
  }
#endif
#ifdef STATION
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
#endif
#ifndef STATION
  // The plain look has no sheets to tear. It shows bare metal, dents and soot.
  Scar harmed=scarOf(local,normalize(N*mat3(world)));
  if(kind<2.5&&scarCount>.5){
    float worn=max(harmed.damage,harmed.hit),grain=wearNoise(local*3.1)*.6+wearNoise(local*11.)*.4;
    base=mix(base,vec3(.34,.33,.32),.8*smoothstep(1.02-worn*.8,1.1-worn*.8,grain+.12*worn)*step(.02,worn));
    base=mix(base,vec3(.022,.02,.018),harmed.soot*(.5+.5*grain));
    rough=mix(rough,.85,harmed.soot);
    bump+=harmed.bump+worn*.5*(vec3(wearNoise(local*2.7),wearNoise(local*2.7+9.),wearNoise(local*2.7+23.))-.5);
  }
#endif
  if(kind<2.5)N=normalize(N+mat3(world)*bump);
  float nv=sat(dot(N,V));
  vec3 R=reflect(-V,N);
  float fres=pow5(1.-nv);
  if(kind>2.5){
    // Coated cockpit glazing and colder photovoltaic cover glass.
    R=normalize(R+mat3(world)*vec3(.005*sin(local.x*3.),-.046*(local.y-1.59),.004*local.z));
    base*=kind<3.125?.34:1.24;
    metal=.61;
    rough=kind<3.125?.13:.23;
  }
  vec3 env=reflection(R,rough);
#ifdef HARDWARE_RADIANCE
  // Scene capture is display-encoded. Decode before Fresnel and roughness
  // weighting. Use explicit levels to avoid shimmering at polished edges.
  float level=clamp(rough*rough*1.52+.051,0.,1.)*maxRadianceMip;
  // Babylon RH cubemap faces reverse the Y and Z directions.
  vec3 observed=textureLod(gravityRadiance,R*vec3(1.,-1.,-1.),level).rgb;
  vec3 radiance=pow(max(observed,vec3(0.)),vec3(2.2));
  float hot=smoothstep(.77,.996,max(max(observed.r,observed.g),observed.b));
  radiance*=1.+hot*1.45*(1.-rough);
  env=mix(env,radiance,.923-.344*rough);
#endif
  vec3 f0=mix(vec3(.043),base,metal);
  float sunVisibility=sunlight(p);
  vec3 direct=light(base,N,V,normalize(key),keyTint*sunVisibility,f0,metal,rough)
       +light(base,N,V,normalize(rim),rimTint,f0,metal,rough);
  vec3 ambient=mix(vec3(.151,.216,.361),vec3(.36,.422,.526),N.y*.5+.5);
  vec3 sky=max(skyFill,vec3(.002));
  vec3 indirect=base*(.71*ambient*fill+.216*sky)*(1.-.49*metal);
  // One diffuse bounce from nearby surfaces combines baked visibility and
  // albedo with this frame's environment. It excludes moving neighbours.
  vec3 bounce=base*indirectTint*(sky*.36+vec3(.048,.039,.024))*(1.-.53*metal);
  vec3 specular=env*(f0*(1.-rough*.56)+(.28+.5*metal)*fres);
  if(kind>1.5&&kind<2.5){
    // Thin gold plating returns warm highlights even under blue Earthshine.
    float energy=dot(specular,vec3(.39,.55,.06));
    specular=mix(specular,vec3(1.56,.76,.158)*energy,.73);
    indirect+=vec3(.034,.014,.003);
  }
  if(kind>2.5){
    specular=env*mix(vec3(.192,.426,.593),vec3(.83,.95,1.12),fres)*(kind<3.125?.74:.47);
    specular+=vec3(.004,.012,.026)*(1.+1.7*fres);
    if(kind<3.125){
      float edge=smoothstep(.01,.11,abs(local.y-1.698));
      specular*=.42+.43*fres+.16*edge;
      float reflectionBand=exp(-abs(dot(R,earthCenter)-sqrt(max(0.,dot(earthCenter,earthCenter)-1.)))*58.);
      specular+=vec3(.231,.58,.873)*reflectionBand*.69;
      // The recessed control strip is behind the windscreen. Project to
      // its local plane so the reflection and cabin move independently.
      vec3 look=V*mat3(world);
      vec3 inside=local-look*.33/max(.28,nv);
      vec2 consoleUV=vec2(local.x>10.31?inside.z:inside.x-8.,inside.y-1.343);
      float glass=smoothstep(.04,.18,nv);
      float lampStrip=exp(-sq(consoleUV.y*67.))*smoothstep(.14,.39,fract(consoleUV.x*4.23));
      float lampBank=exp(-sq((consoleUV.y-.32)*36.))*(1.-smoothstep(.081,.146,abs(fract(consoleUV.x*2.172)-.5)));
      specular+=glass*(vec3(.43,.192,.041)*lampStrip+vec3(.14,.241,.233)*lampBank)*.248;
    } else specular*=.42;
  }
  float microShadow=sat(dot(N,normalize(key))+.18+ao);
  vec3 c=indirect*ao+bounce+direct*(.51+.32*ao)*(.69+.31*microShadow)+specular*mix(.217,1.,ao);
#ifndef STATION
  if(kind<2.5)c+=scarGlow(scarHot*harmed.hit);
#endif
#ifdef LUMEN
  // The light stage supplies sun, sky and reflections. Keep the lamps.
  c=vec3(0.);
#endif
#ifdef STATION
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
  c+=ao*sat(dot(N,normalize(key))+.17)*pow5(1.-nv)*(.071*keyTint+.06*env)*sunVisibility;
#else
  vec3 side=vec3(local.xy,abs(local.z));
  // Daylight skims exposed rims. Soften this edge lobe with roughness
  // and suppress it inside a blocked pressure well.
  float grazing=sq(1.-nv)*(1.-nv)*(1.-.43*rough)*ao;
  float glint=smoothstep(-.124,.421,dot(normalize(key),N));
#ifndef LUMEN
  c+=grazing*(.182*sky+.109*keyTint*glint*sunVisibility+.145*env);
#endif
  float plume=lamp(side,vec3(-12.,0.,4.55),1.76)+.44*lamp(side,vec3(-10.15,0.,0.),1.16);
  float trace=lamp(side,vec3(-9.65,4.381,6.34),.363);
  vec3 nav=local.z>0.?vec3(.028,.85,.62):vec3(1.,.043,.01);
  c+=boreRadiance()+vec3(.024,.217,.77)*plume*.69*power;
  c+=nav*(.023+.36*beacon)*trace;
  c+=vec3(.361,.174,.034)*lamp(side,vec3(7.79,1.158,2.41),.47)*.33;
  // A warm, shielded work light grazes the enamel rather than tinting the
  // entire ship. The beam opens out from the physical lamp above the name.
  float reach=side.x-6.2;
  float beam=smoothstep(-.12,.18,reach)*(1.-smoothstep(.64,2.51,reach));
  beam*=exp(-sq((side.y-.537+.341*reach)/(.078+.42*max(.0,reach)))-19.*sq(side.z-2.476));
  c+=vec3(1.,.497,.126)*beam*(.094+.815*base);
  vec3 window=vec3(max(0.,abs(side.x-7.49)-.83),side.y-1.89,side.z-2.32);
  c+=vec3(1.,.647,.257)*.068/(1.+dot(window,window)*81.);
  vec3 nose=vec3(max(0.,abs(side.x+8.76)-1.01),side.y+.478,side.z-8.91);
  c+=vec3(.141,.33,.438)*.136/(1.+dot(nose,nose)*29.);
  float finWash=lamp(side,vec3(-8.238,2.753,5.65),.713);
  float rail=lamp(side,vec3(-8.098,2.327,1.448),.584);
  c+=vec3(.983,.493,.192)*(finWash*.851+rail*.317)*(.167+base);
  vec3 cargoEdge=vec3(max(0.,abs(side.x-1.036)-1.389),side.y-1.755,side.z-1.41);
  c+=vec3(.335,.572,.69)*.039/(1.+dot(cargoEdge,cargoEdge)*9.);
  // Reflected arc scatter just ahead of the nozzle lip.
  float burner=lamp(side,vec3(-11.45,.43,4.49),2.14);
  c+=vec3(.029,.136,.314)*.211*power*burner;
  if(kind>1.5&&kind<2.5)c=mix(c,vec3(1.39,.695,.142)*dot(c,vec3(.49,.425,.085)),.47);

#endif
#ifdef LUMEN
  {
    float kindOut=1.,frame=1.;
    vec3 albedo=clamp(base,0.,.92);
    if(kind>2.5){kindOut=2.;albedo=vec3(.01,.013,.016);rough=kind<3.125?.02:.12;metal=0.;}
    if(kind>1.5&&kind<2.5){metal=.95;albedo=clamp(base,0.,1.)*vec3(1.,.82,.5);}
    #ifdef STATION
      frame=0.;
    #endif
    vec3 nx=dFdx(N),ny=dFdy(N);
    rough=sqrt(sqrt(clamp(pow(rough,4.)+min(.18,.25*(dot(nx,nx)+dot(ny,ny))),0.,1.)));
    gl_FragColor=vec4(pack(max(c,vec3(0.))*.6),0.);
    lumenSurface(N,albedo,rough,metal,1.,mix(.5,1.,ao),kindOut,frame);
    return;
  }
#endif
  // A continuous highlight shoulder retains hot metallic detail in LDR.
  c=max(c,vec3(.0009));
  c=c/(1.+max(c-.735,vec3(0.)));
  gl_FragColor=vec4(pow(c,vec3(.455)),1.);
}`

export function hardware(
  scene: Scene,
  name: string,
  pixels: Uint8Array,
  station = false,
  labels?: Marking,
) {
  const m = new ShaderMaterial(
    name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: [
        'position',
        'normal',
        'uv',
        'uv2',
        'color',
        'bent',
        'transfer',
        ...(station ? [] : ['plate']),
      ],
      uniforms: [...environmentUniforms, 'power', 'beacon', 'hullReveal', 'linerHeat', 'inkGrid', 'inkPlace', ...(station ? [] : [...scarUniforms, ...foldUniforms])],
      samplers: ['marks', ...(labels ? ['inkMap', 'inkFar'] : [])],
      defines: [...(station ? ['STATION'] : []), ...(pipelineOf(scene) ? ['LUMEN'] : [])],
    },
  )
  const marks = RawTexture.CreateRGBATexture(
    detailSheet(pixels, station),
    1024,
    1024,
    scene,
    true,
    false,
  )
  marks.name = station ? 'station.surface' : 'Kestrel • hull transfer sheet'
  marks.anisotropicFilteringLevel = 8
  m.setTexture('marks', marks).setFloat('hullReveal', 1)
  const ink = labels && inkTextures(scene, labels)
  if (ink)
    m.setTexture('inkMap', ink.map)
      .setTexture('inkFar', ink.small)
      .setVector4('inkGrid', Vector4.FromArray(ink.grid))
      .setVector4('inkPlace', Vector4.FromArray(ink.place))
  const light = environment(scene, m, station)
  function update(time: number, power: number, beacon: number, heat = 0) {
    light(time)
    m.setFloat('power', power).setFloat('beacon', beacon).setFloat('linerHeat', heat)
  }
  return {
    material: m,
    update,
    dispose() {
      m.dispose()
      marks.dispose()
      ink?.map.dispose()
      ink?.small.dispose()
    },
  }
}
