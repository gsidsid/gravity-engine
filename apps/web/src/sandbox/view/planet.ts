import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'

export type PlanetWeather = {
  cloud: number
  precipitation: number
  wind_m_s: readonly [number, number, number]
  visibility_m: number
  transport_m?:readonly [number,number,number]
  seconds: number
  theme: 'alpine' | 'dune' | 'ice' | 'ocean' | 'meadow' | 'badlands' | 'marsh'
  /** Equirectangular sRGB albedo. North at v=1, prime meridian at u=0.5. */
  map?: BaseTexture
}

// Skylight on level ground by the height of the sun in degrees, as a share of
// a clear morning. From measured clear-sky illuminance, down to nautical dusk.
const skyShare: readonly (readonly [number, number])[] = [
  [-12, 2e-6],
  [-6, 5e-4],
  [-3, 6e-3],
  [0, 0.11],
  [2, 0.26],
  [5, 0.51],
  [10, 0.85],
  [12.6, 1],
]
/** What the air leaves of daylight, each as a share of a clear day with the
 * sun well up: `sun` for the direct beam at the ground, `sky` for the light of
 * the open sky, `beam` for the share of the sun that comes through the clouds. */
export function daylight(sunUp: number, cloud: number, precipitation: number, sightKm: number) {
  const turbidity = Math.min(0.48, Math.max(0.004, 3.912 / Math.max(0.3, sightKm) - 0.012))
  // The path through a curved layer of air, in kilometres of ground density.
  const path = (e: number, layer: number) => layer / Math.sqrt(e * e + layer / 6371)
  const loss = (e: number, c: number) => c * path(e, 8) + turbidity * path(e, 1.24)
  // The disc sinks behind the horizon over half a degree.
  const seen = Math.min(1, Math.max(0, (sunUp + 0.012) / 0.012))
  const e = Math.max(0, sunUp)
  const sun = [0.005802, 0.013558, 0.0331].map((c) => seen * Math.min(1, Math.exp(loss(0.3, c) - loss(e, c)))) as [
    number,
    number,
    number,
  ]
  const degrees = (Math.asin(Math.max(-1, Math.min(1, sunUp))) * 180) / Math.PI
  let i = 1
  while (i < skyShare.length - 1 && degrees > skyShare[i][0]) i++
  const [a, u] = skyShare[i - 1],
    [b, v] = skyShare[i]
  const t = Math.min(1, Math.max(0, (degrees - a) / (b - a)))
  const sky = Math.exp(Math.log(u) * (1 - t) + Math.log(v) * t)
  return { sun, sky, beam: Math.max(0.03, 1 - 0.55 * cloud * cloud - 0.42 * precipitation) }
}

// Ray / sphere intersection stays in Earth radii, while the ship and port
// keep metre coordinates. Only the camera-relative sky dome enters the depth buffer.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 sight;
void main(){
  sight=position;
  gl_Position=worldViewProjection*vec4(position,1.);
  gl_Position.z=.999999*gl_Position.w;
}`
const fragmentSource = `
precision highp float;
varying vec3 sight;
uniform vec3 center, sun, cameraAxis;
uniform float meridian, phase, mode, grain, height, site;
uniform vec2 latitude;
uniform float generated, theme;
uniform vec3 climate, advection, sunShare;
uniform float skyShare, tick;
uniform sampler2D terrain, lights, clouds, noiseMap;
// Single scattering in exponential molecular and aerosol layers (kilometres).
// The curvature term bounds the optical column along a near-horizontal ray.
const vec3 rayleigh=vec3(.005802,.013558,.0331);
float column(float z,float e,float scaleHeight){
  return exp(-z/scaleHeight)*scaleHeight*inversesqrt(e*e+scaleHeight/6371.);
}
vec3 daylightSky(float z,float e,float visibility,float cosine,vec3 sunlight){
  float c=clamp(cosine,-1.,1.);
  float rayPhase=.0596831*(1.+c*c);
  // Henyey-Greenstein approximation to the aerosol forward lobe.
  const float g=.79;
  float miePhase=.0795775*(1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);
  vec3 molecular=rayleigh*column(z,e,8.);
  float turbidity=clamp(3.912/visibility-.012,.004,.48);
  float aerosol=turbidity*column(z,e,1.24);
  vec3 optical=molecular+aerosol;
  vec3 incident=exp(-rayleigh*column(z,sun.y,8.)-turbidity*column(z,sun.y,1.24));
  vec3 scatter=(molecular*rayPhase+aerosol*miePhase*sunlight)/max(optical,vec3(.0001));
  return sqrt((1.-exp(-optical))*scatter*incident*10.2);
}
const vec3 airHorizon=vec3(.73,.795,.832);
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){return texture2D(noiseMap,p*(1./256.)).r;}
float fbm(vec2 uv){
  // An integer octave basis keeps periodic world noise seamless at ±180°.
  mat2 m=mat2(2.,-1.,1.,2.);
  float a=.52 * noise(uv);uv=m*uv;
  a+=.26 * noise(uv);uv=m*uv;
  a+=.14 * noise(uv);uv=m*uv;
  return a+.08 * noise(uv);
}
float hash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  h+=dot(h,h.yxz+19.19);
  return fract((h.x+h.y)*h.z);
}
// Stereographic hemispheres keep the star footprints round even when the
// orbital map looks straight at a pole. Fade the two charts at their equator.
vec3 stars(vec2 p,float pixel,float scale,float density){
  vec2 cell=p*scale;
  vec2 tile=floor(cell);
  float h=hash(tile);
  float lum=pow(hash(tile+41.),5.);
  vec2 delta=fract(cell)-.5-.7*(vec2(hash(tile+10.),hash(tile+7.))-.5);
  float r=.00015+.00038*lum;
  float footprint=r*r+.215*pixel*pixel;
  float d=dot(delta,delta)/(scale*scale*footprint);
  float aperture=r*r/footprint;
  float intensity=step(1.-density,h)*(.28+lum)*aperture;
  vec3 tint=mix(vec3(1.,.77,.59),vec3(.65,.8,1.),hash(tile+3.));
  return tint*intensity*(1.67*exp(-d)+.063*lum*exp(-.087*d));
}
vec3 starChart(vec3 d,float pixel,float dust){
  vec2 p=d.xy/(1.+d.z);
  pixel/=1.+d.z;
  return stars(p,pixel,74.,.069)+.73*stars(p,pixel,155.,.086)
     +(.19+.31*dust)*stars(p,pixel,272.,.112);
}
vec3 cosmos(vec3 d,float pixel){
  vec3 g=vec3(dot(d,normalize(vec3(-.24,.93,.22)))+.24,d.x,d.z);
  float milk=exp(-abs(g.x)*7.5);
  vec2 uv=g.yz*vec2(3.9,7.6)+g.x*vec2(2.,12.);
  float n=fbm(uv+1.3*fbm(uv*1.71));
  float haze=milk*pow(sat(n*1.94-.39),3.);
  vec3 c=vec3(.006,.011,.024)+vec3(.089,.148,.218)*haze*(.44+fbm(uv*5.));
  float front=smoothstep(-.22,.22,d.z);
  if(front>0.)c+=front*starChart(d,pixel,milk);
  if(front<1.)c+=(1.-front)*starChart(vec3(-d.x,d.y,-d.z),pixel,milk);
  return c;
}
vec3 geographicFrame(vec3 p){
  if(mode>.5)return p;
  // East, up and south to the planet's longitudinal section.
  return vec3(p.x,p.y*latitude.y-p.z*latitude.x,p.y*latitude.x+p.z*latitude.y);
}
vec2 coordinates(vec3 p){
  vec3 g=geographicFrame(p);
  return vec2(atan(g.x,g.z)*.159154943+meridian,asin(clamp(g.y,-1.,1.))*.318309886+.5);
}
// Derivatives must follow the shortest route around a wrapped map. Otherwise
// atan's date-line jump selects the coarsest mip and draws a visible stripe.
vec3 atlas(sampler2D imageMap,vec2 uv){
#ifdef WEBGL2
  return textureGrad(imageMap,uv,fract(dFdx(uv)+.5)-.5,fract(dFdy(uv)+.5)-.5).rgb;
#else
  return texture2D(imageMap,uv).rgb;
#endif
}
vec2 wind(vec2 uv){
  return uv+vec2(.126+phase,.03*(1.-smoothstep(.126,.421,abs(uv.y-.5))));
}
// Resolve a moist weather front into smaller banks and wisps. The repeated
// finer samples track the same winds as the large-scale satellite coverage.
vec2 detailMap(vec2 uv){
  // Mirror the latitude in the middle of the texture to avoid the polar cap.
  uv.y=.204+.592*abs(2.*fract(uv.y)-1.);
  return uv;
}
vec3 weather(vec2 uv){
  // Near a pole switch to a planar weather chart. Longitudes converge
  // there, so a repeated equirectangular detail map would form spokes.
  float distanceToPole=.5-abs(uv.y-.5);
  float pole=1.-smoothstep(.061,.159,distanceToPole);
  float a=6.2831853*uv.x;
  vec2 cap=vec2(.83,.724)+vec2(sin(a),cos(a))*distanceToPole*vec2(.5,1.);
  vec2 p=pole>.5?cap:uv;
  float cell=fbm(p*vec2(3840.,1920.));
  vec2 warp=vec2(cell,noise(p*vec2(6400.,3200.)))-.5;
  float humidity=atlas(clouds,uv+warp*.00044).r;
  if(pole>0.)humidity=mix(humidity,atlas(clouds,cap+warp*.00044).r,pole);
  uv=p;
  float cells=atlas(clouds,detailMap(uv*vec2(13.,11.)+vec2(.41,.37)+.009*warp)).r;
  float detail=atlas(clouds,detailMap(uv*vec2(61.,47.)+vec2(.33,.66)+.016*warp)).r;
  float structure=.63*(cells-.315)+.391*(detail-.29)+.427*(cell-.5);
  float column=humidity+structure*smoothstep(.01,.3,humidity)*(1.-3.9*pole*(1.-pole));
  float opacity=smoothstep(.103,.914,column);
  return vec3(opacity,cell,detail);
}
// Intersect concentric cloud decks, measured from a point on the unit
// sphere. Project along the camera for parallax, along the sun for shadows.
vec2 deck(vec3 ground,vec3 dir,float km){
  float mu=max(0.,dot(ground,dir));
  float h=km/6371.;
  float distanceToDeck=h*(2.+h)/(sqrt(mu*mu+h*(2.+h))+mu);
  return wind(coordinates(normalize(ground+distanceToDeck*dir)));
}
vec3 horizon(float mu,float angle){
  float day=smoothstep(-.155,.189,mu);
  float sunset=exp(-abs(mu-.026)*8.8)*exp(-angle*1.14);
  vec3 cold=mix(vec3(.048,.133,.292),vec3(.67,.814,.993),day);
  return mix(cold,vec3(1.32,.551,.197),sunset)+vec3(.53,.28,.128)*exp(-angle*4.6);
}
vec3 ocean(vec3 n,vec3 ray,float angle){
  vec2 uv=coordinates(n);
  vec3 albedo=atlas(terrain,uv);
  float water=smoothstep(.013,.104,albedo.b-albedo.r)*(1.-generated);
  float mu=dot(n,sun);
  float view=sat(dot(-ray,n));
  float day=smoothstep(-.097,.11,mu);
  float blueHour=smoothstep(-.24,.035,mu);
  float sunrise=exp(-abs(mu+.001)*23.);
  float cosine=sqrt(max(0.,mu));
  vec3 light=mix(vec3(1.13,.6,.36),vec3(1.01,.99,.966),smoothstep(-.035,.286,mu));

  vec2 layer=deck(n,-ray,4.8);
  vec3 bank=weather(layer);
  vec2 shadow=deck(n,sun,4.8);
  float coverage=generated>.5?sat(climate.x*1.66):1.;
  bank.x*=coverage;
  float shade=weather(shadow).x*coverage;
  // A shorter displacement along the same light ray picks out the
  // self-shadowed side of the cloud top independently of the ground shadow.
  vec2 towardSun=deck(n,sun,1.25)-wind(uv);
  towardSun.x=fract(towardSun.x+.5)-.5;
  float neighbour=weather(layer+towardSun).x*coverage;
  float slope=clamp((bank.x-neighbour)*1.85,-.49,.53);
  float cirrus=atlas(clouds,deck(n,-ray,10.8)+vec2(.011+phase,-.004)).r;
  float veil=coverage*smoothstep(.2,.92,cirrus)*(.085+.21*bank.y)*(1.-smoothstep(.35,.457,abs(uv.y-.5)));

  // Deep water absorbs red light. Preserve the shallow shelf and relief
  // from the terrain, with a narrow sun glint inside a rougher specular lobe.
  vec3 sea=vec3(.012,.063,.139)+albedo*vec3(.24,.68,.49);
  vec3 land=albedo*vec3(.87,.844,.76)+vec3(.021,.028,.044);
  vec3 ground=mix(mix(land,sea,water),albedo,generated);
  float glint=sat(dot(reflect(ray,n),sun));
  float rough=fbm(uv*vec2(23552.,11776.));
  ground+=vec3(.99,.94,.81)*water*(pow(glint,280.)*(.65+.95*rough)+.37*pow(glint,40.));
  ground*=light*(.4+.74*cosine)*(1.-.59*shade);

  // Warm incandescent cores, colder districts and light diffused through
  // the underside of a passing cloud all follow the same night-light map.
  vec3 lamp=atlas(lights,uv);
  float emission=max(0.,lamp.r-.32*lamp.b-.012)*(1.-generated);
  float settlement=smoothstep(.009,.367,emission);
  float street=smoothstep(.483,.701,rough+.19*bank.z);
  float core=settlement*(.29+1.31*street)+.33*emission;
  vec3 town=mix(vec3(1.,.49,.154),vec3(1.,.84,.61),street);
  vec3 night=vec3(.003,.012,.032)+ground*vec3(.055,.096,.195);
  night+=town*core*(1.-.68*bank.x);
  ground=mix(night,ground,day)+vec3(.028,.058,.1)*blueHour;

  float illumination=sat(.56+.25*cosine+slope+.28*(bank.y-.5)+.19*(bank.z-.3));
  vec3 tops=mix(vec3(.29,.399,.55),vec3(1.08,1.06,1.02),illumination);
  vec3 under=vec3(.027,.052,.1)+illumination*vec3(.12,.163,.219);
  under+=vec3(.087,.142,.24)*blueHour;
  under+=town*(.32*settlement+.15*core);
  float cloudDay=smoothstep(-.055,.11,mu);
  vec3 cloud=mix(under,tops*light*(.65+.43*cosine),cloudDay);
  cloud+=vec3(.82,.364,.148)*sunrise*(.14+.77*max(0.,slope)+.26*illumination);
  vec3 result=mix(ground,cloud,bank.x);
  result=mix(result,mix(under,light,day),veil);

  // Optical path through a spherical atmosphere saturates at grazing angles.
  float optical=1./sqrt(view*view+.002)-.999;
  float haze=1.-exp(-.087*optical);
  vec3 blue=mix(vec3(.029,.084,.21),vec3(.214,.466,.776),blueHour);
  result=mix(result,blue,haze*.82);
  result=mix(result,horizon(mu,angle),exp(-view*16.));
  result+=vec3(.48,.255,.112)*sunrise*exp(-angle*2.96);
  return result;
}
// Integrate the limb analytically in altitude bands. Red drops out first,
// leaving a thin cyan edge, then deep blue above the stratosphere.
vec3 limbColor(vec3 vacuum,float km,float mu,float angle){
  float lit=smoothstep(-.275,.093,mu);
  float dusk=exp(-abs(mu-.04)*10.)*exp(-angle);
  // Half of the Gaussian column through the atmosphere at tangent altitude.
  vec3 transmittance=exp(-rayleigh*283.*exp(-km/8.)-.78*exp(-km/1.24));
  vec3 edge=horizon(mu,angle);
  vec3 high=mix(vec3(.026,.072,.205),vec3(.055,.375,.895),lit);
  vec3 air=mix(edge,high,1.-exp(-km*.076));
  air+=vec3(.48,.125,.036)*dusk*exp(-abs(km-6.)*.14);
  vec3 sky=mix(air,vacuum,transmittance);
  sky+=vec3(.024,.121,.262)*exp(-km*.029)*(.2+.8*lit);
  if(mode<.5)sky+=vec3(.026,.132,.112)*exp(-abs(km-86.)*.18)*(1.-lit);
  return sky;
}
// A camera inside the atmosphere sees a nearly straight horizon. Elevation
// rather than limb distance keeps the air visible at a few metres above ground.
vec3 skyColor(vec3 d,float altitude,float elevation,float angular){
  float e=sat(elevation);
  float depth=smoothstep(0.,51000.,altitude);
  vec3 blue=mix(vec3(.087,.313,.59),vec3(.006,.044,.143),depth);
  vec3 sky=mix(airHorizon,blue,1.-exp(-pow(e,.81)*(2.72+11.*depth)));
  float air=exp(-e*6.);
  sky+=vec3(.16,.087,.042)*air*exp(-angular*1.9);
  sky+=vec3(.38,.32,.262)*exp(-angular*4.8);
  if(e>.012&&altitude<12000.){
    vec2 plane=d.xz/(e+.045)*vec2(5.,13.);
    float wisps=fbm(plane+.88*fbm(plane*3.)+phase*35.);
    sky=mix(sky,vec3(.97,.979,1.),.54*smoothstep(.54,.83,wisps)*smoothstep(.04,.3,e)*(1.-smoothstep(5500.,12000.,altitude)));
  }
  return sky;
}
// Outside the instrumented range a ground pass follows geographic coordinates.
// It stays on the solver's spherical surface without spawning a pad below a pilot.
vec3 surface(vec3 d,float t){
  vec2 uv=coordinates(normalize(t*d-center));
  vec3 albedo=atlas(terrain,uv);
  float water=smoothstep(.006,.113,albedo.b-albedo.r)*(1.-generated);
  vec2 tile=vec2(256.,128.)*uv;
  float high=fbm(tile*281.);
  float ridge=fbm(tile*1266.+3.*high);
  float grit=fbm(tile*9163.+2.7*ridge);
  float sunlit=pow(sat(dot(reflect(d,vec3(0.,1.,0.)),sun)),30.);
  vec3 soil=(.3+.63*high+.57*ridge+.35*grit)*mix(vec3(.36,.29,.19),albedo,.68);
  vec3 sea=vec3(.023,.116,.21)+vec3(.016,.172,.219)*(.32*high+.51*ridge+.13*grit)+vec3(1.,.87,.74)*sunlit*(.27+.65*grit);
  return mix(mix(soil,sea,water),airHorizon,1.-exp(-t*465.));
}
#ifdef WEBGL2
uniform highp sampler3D cloudVolume,cloudDetail;
vec3 weatherFrame(vec3 v){
  vec3 g=geographicFrame(v);
  float a=6.2831853*(meridian+phase-.487);
  return vec3(g.x*cos(a)+g.z*sin(a),g.y,g.z*cos(a)-g.x*sin(a));
}
float body(vec3 p){return textureLod(cloudVolume,p,0.).r;}
float moisture(vec3 p){
  float bank=body(p);
  if(bank<.01)return 0.;
  return sat(bank-.29+.32*body(p*3.7+vec3(.51,.19,.72))+.246*body(p*12.2))*smoothstep(.0,.26,bank);
}
// Front-to-back integration through a thin spherical shell. Step positions
// are planet-fixed. Secondary samples march toward the actual sun so shaded
// sides stay cold while the edges facing the light pick up a warm rim.
vec3 storm(vec3 beneath,vec3 d,float b,float disc,float angle,float orbit){
  const float top=.0104;
  const float base=.001;
  const float scale=5.43;
  const vec3 drift=vec3(.4,.2,.3);
  if(b<=0.||disc+top*(2.+top)<=0.)return beneath;
  float nearT=b-sqrt(disc+top*(2.+top));
  float farT=b-sqrt(max(0.,disc+base*(2.+base)));
  float stepT=(farT-nearT)/24.;
  vec3 direction=weatherFrame(d);
  vec3 source=weatherFrame(sun);
  vec3 middle=(nearT+farT)*.5*d-center;
  float mu=dot(normalize(middle),sun);
  float lit=smoothstep(-.392,-.020,mu);
  float lightFacing=exp(-angle*1.56);

  float fog=exp(-max(0.,disc)*9.3);
  vec3 vertical=weatherFrame(normalize(middle));
  vec3 sky=vec3(1.027,.843,.678)*(.835+.26*lightFacing);
  vec3 light=vec3(1.05,.926,.788)*(.83+.49*lightFacing);
  vec3 ambient=mix(vec3(.089,.144,.141),vec3(.183,.238,.223),lit);
  float jitter=hash(gl_FragCoord.xy)-.5;
  float t=nearT+(.5+.34*jitter)*stepT;
  vec3 p=weatherFrame(t*d-center)*scale+drift;
  vec3 stepP=direction*stepT*scale;
  vec3 total=vec3(0.);
  float trans=1.;
  for(int i=0;i<24;i++){
    float cloud=moisture(p);
    if(cloud>.002){
      float h=(dot(d*t-center,d*t-center)-1.-2.*base)/((top-base)*2.);
      float shape=1.-pow(abs(h*2.-.93),2.);
      float density=max(0.,cloud+.71*shape-.864);
      if(density>.002){
        float edge=body(p+source*.017+vertical*.01);
        float shade=edge+.6*body(p+source*.034+vertical*.019)+.28*body(p+source*.071);
        float beam=exp(-shade*1.59)*(.544+.55*max(.0,cloud-edge));
        vec3 luminance=ambient*(.9+.58*h)+light*lit*(beam+.21*exp(-shade*.9));
        float alpha=1.-exp(-density*min(stepT*1198.,3.72));
        total+=alpha*trans*luminance;
        trans*=1.-alpha;
      }
    }
    if(trans<.015)break;
    p+=stepP;
    t+=stepT;
  }
  if(disc>.0){
    vec3 n=normalize(b*d-center-d*sqrt(disc));
    vec3 from=weatherFrame(n)*scale+drift;
    float travel=.0102/(sqrt(mu*mu+.0102)+max(mu,0.));
    float occ=.6*body(from+source*travel*scale)+.4*body(from+source*travel*scale*.69);
    beneath*=1.-.23*occ*lit*trans*(1.-fog);
  }
  vec3 bank=mix(total,sky*(1.-trans),.59*fog*lit);
  return mix(beneath,bank+beneath*trans,orbit*smoothstep(-.009,.025,disc));
}
#endif
// Scene light and the display values that the film stage turns back into it.
vec3 reveal(vec3 shown){
  vec3 y=pow(clamp(shown,0.,.97),vec3(2.2));
  vec3 a=2.51-2.43*y,b=.03-.59*y,c=-.14*y;
  vec3 x=(-b+sqrt(max(vec3(0.),b*b-4.*a*c)))/(2.*a);
  return pow(pow(max(x,vec3(0.)),vec3(1./2.2))+3.4*max(shown-.97,vec3(0.)),vec3(2.2));
}
vec3 display(vec3 x){
  x=max(x,vec3(0.));
  const float top=2.42;    // the light that shows as .97
  vec3 y=min(x,vec3(top));
  y=pow(clamp(y*(2.51*y+.03)/(y*(2.43*y+.59)+.14),0.,1.),vec3(1./2.2));
  return y+max(pow(x,vec3(1./2.2))-1.4945,vec3(0.))/3.4;
}
// Sunlight that reaches a height, in the units of the shading stage. From a
// height the sun sets later, and the last light has crossed the lower air twice.
vec3 sunAt(float z,float turbidity){
  float dip=sqrt(max(0.,z)*.000314),e=sun.y+dip;
  float twice=1.+sat(-sun.y/max(.001,dip));
  vec3 lost=(rayleigh*column(z,max(0.,sun.y),8.)+turbidity*column(z,max(0.,sun.y),1.24))*twice;
  // Ozone takes the yellow out of long paths, which leaves dusk pink and blue.
  lost+=vec3(.00065,.00188,.00009)*15./sqrt(sun.y*sun.y+.0075);
  // The eye takes the light of a high sun for white.
  vec3 beam=exp(-lost)*vec3(1.05,1.14,1.3);
  beam=mix(vec3(dot(beam,vec3(.3,.5,.2))),beam,.8);
  return 5.6*beam*smoothstep(-.004,.012,e);
}
float lobe(float c,float g){return (1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);}
// The lower edge coincides with the scene fog. Both decks advect in the same
// east/up/south frame as the aircraft, using simulation time (including pause).
#ifdef WEBGL2
// Where a cloud stands. Ground shadows read the same volume, along the sun's
// ray to 570 m above the base, so the plan of a cloud stays that of its shadow.
const vec3 deckScale=vec3(.026,.062,.027);
float standing(vec3 q,float bottom,float cloud,float sheet){
  float y=bottom+.57+(q.y-bottom-.57)*.35;
  float bulk=body(vec3(q.x,y,q.z)*deckScale+vec3(.06,.413,.87));
  float c=sat((bulk+.36*cloud-.29)*1.786);
  // A broken layer keeps to the neighbourhood of the larger clouds.
  sheet*=mix(smoothstep(.02,.34,bulk),1.,smoothstep(.72,.95,cloud));
  return max(c*smoothstep(0.,.2,cloud),sheet);
}
float carve(vec3 q,float period,float grain_){
  return textureLod(cloudDetail,q/period,max(0.,log2(grain_*64./period))).r;
}
#endif
vec3 approach(vec3 d,float angle){
  bool desert=theme>1.5&&theme<2.5;
  bool ice=theme>2.5&&theme<3.5;
  bool marine=theme>3.5&&theme<4.5;
  bool meadow=theme>4.5&&theme<5.5;
  bool badlands=theme>5.5&&theme<6.5;
  bool marsh=theme>6.5;
  vec3 fog=marine?vec3(.578,.711,.764):ice?vec3(.729,.814,.865):
    desert?vec3(.806,.606,.432):vec3(.63,.687,.698);
  if(meadow)fog=vec3(.71,.746,.713);
  if(badlands)fog=vec3(.66,.48,.365);
  if(marsh)fog=vec3(.511,.607,.539);
  float cloud=sat(climate.x);
  float rain=sat(climate.y);
  float range=max(.3,climate.z);
  float airborne=height*.001;
  float cosine=dot(d,sun);
  float turbidity=clamp(3.912/range-.012,.004,.48);
  float wet=sat(.54*cloud*cloud+.69*rain);
  // Low sun: the sky keeps its own colours, the haze below it takes the sun's.
  float low=1.-smoothstep(.06,.2,sun.y);
  float beside=.5+.5*cosine;
  vec3 dusk=mix(vec3(.88,.94,1.12),vec3(1.5,.9,.52)*(1.+1.6*pow(beside,6.)),pow(beside,2.)*(1.-wet));
  vec3 veil=reveal(fog)*skyShare*mix(vec3(1.),dusk,low);
  if(d.y<=0.)return display(veil*pow(skyShare,-.72*low));
  float e=d.y;
  vec3 zenith=marine?vec3(.067,.275,.476):ice?vec3(.112,.298,.472):
    desert?vec3(.239,.299,.349):vec3(.079,.236,.402);
  if(meadow)zenith=vec3(.092,.29,.497);
  if(badlands)zenith=vec3(.31,.235,.23);
  if(marsh)zenith=vec3(.114,.217,.252);
  vec3 sunlight=desert||badlands?vec3(1.,.747,.462):meadow?vec3(1.,.849,.578):vec3(1.,.884,.68);
  vec3 stormSky=mix(vec3(.425,.48,.509),vec3(.129,.181,.23),rain);
  if(badlands)stormSky*=vec3(1.02,.81,.68);
  if(marsh)stormSky*=vec3(.96,1.,.87);
  float haze=smoothstep(1.,22.,range);
  vec3 scatter=daylightSky(airborne,e,range,cosine,sunlight);
  vec3 sky=mix(mix(zenith,scatter,.41*(1.-low)),stormSky,wet);
  float sunward=exp(-angle*2.);
  vec3 open=reveal(sky)*skyShare;
  if(low>0.){
    // Air high above the ground still stands in a whiter sun, so the light
    // runs from red at the horizon over yellow to blue overhead.
    vec3 lit=sunAt(airborne+mix(.6,14.,smoothstep(0.,.42,e)),turbidity)*.178;
    float mass=1.-exp(-(.35+1.9*exp(-e*7.)));
    vec3 clear=mix(reveal(zenith)*vec3(1.1,1.05,.86)*1.5*skyShare,lit*skyShare*2.1*(.35+1.5*pow(beside,3.)),mass*exp(-e*3.2)*(.15+.85*beside));
    open=mix(open,mix(clear,open,wet),low);
  }
  vec3 disc=sunShare*(1.-wet);
  vec3 airlight=open;
  open=reveal(display(open)+sunlight*(.42*sunward+.66*exp(-angle*9.))*disc);
  // Stars, once the sky is dark enough. Haze near the horizon and cloud hide them.
  float night=1.-smoothstep(.0003,.02,skyShare);
  if(night>0.&&wet<1.)open+=reveal(cosmos(d,max(.000001,length(dFdy(d)))))*(night*(1.-wet)*exp(-(.12+turbidity*1.24)/max(.03,e))*4.)*pow(skyShare,.72*low);
  vec3 origin=vec3(-6371.*center.x,airborne,-6371.*center.z);
  // Thin feathered cloud sheet above the main deck.
  vec2 upper=origin.xz+d.xz*max(0.,9.4-airborne)/max(.049,e)-advection.xz*1.37;
  vec2 iceUV=upper*vec2(.092,.292);
  float strands=fbm(iceUV+1.36*fbm(iceUV*2.8));
  float cirrus=smoothstep(.492,.82,strands)*(.13+.3*cloud)*(1.-rain)*(1.-rain);
  vec3 skylight=reveal(mix(zenith,fog,.6))*skyShare*1.55;
  vec3 feather=sunAt(9.4,turbidity*.02)*pow(skyShare,.32*low)*(.18+.05*min(3.,lobe(cosine,.6)))+skylight*.7;
  open=mix(open,feather,cirrus*smoothstep(.05,.163,e));
  open+=sunlight*4.*(1.-smoothstep(.005,.007,angle))*disc;
  // Horizon gets broader in marine haze, blowing sand and low visibility.
  float gradient=1.-exp(-pow(e,1.03)*mix(2.2,6.51,haze));
  vec3 result=mix(veil,open,gradient);
#ifdef WEBGL2
  if(cloud>.01&&e>.02){
    float bottom=(marine?2.38:marsh?1.46:badlands?1.93:3.24)+.85*(1.-cloud)-.48*rain;
    float roof=bottom+1.25+1.95*cloud;
    float deep=roof-bottom;
    float sheet=smoothstep(.528,.994,cloud)*(.42+.3*rain);
    float start=max(0.,(bottom-airborne)/e);
    float finish=min(min(110.,start+46.),(roof-airborne)/e);
    float stroll=clamp((finish-start)/20.,.22,1.5);
    // The offset changes every frame, and the frames are averaged.
    float speck=52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)));
    float shift=fract(speck+tick*.75487767),second=fract(speck+.41+tick*.56984029);
    float t=start+stroll*shift;
    float pixel=max(length(dFdx(d)),length(dFdy(d)));
    vec3 from=origin-advection;
    // Direct light once scattered, and two rounds of light that has been
    // scattered more often: it goes deeper and has lost its direction.
    vec3 lobes=vec3(min(2.8,.7*lobe(cosine,.76)+.3*lobe(cosine,-.18)),lobe(cosine,.36),1.);
    lobes*=vec3(.42,.36,.3);
    vec3 beam=sunAt(bottom+.5*deep,turbidity*.4)*.3183*1.55*pow(skyShare,.32*low);
    vec3 ahead=normalize(vec3(sun.x,max(sun.y,.05),sun.z));
    float trans=1.;
    vec3 total=vec3(0.);
    float reach=0.,block=0.;int blank=9;
    for(int i=0;i<32;i++){
      if(t>finish||trans<.05)break;
      vec3 q=from+d*t;
      q.y=airborne+e*t;
      float h=sat((q.y-bottom)/deep);
      float c=standing(q,bottom,cloud,sheet);
      float walk=(.115+.006*t)*(1.+2.6*(1.-trans));
      float crown=pow(h,1.5);
      if(c*1.4-crown<=0.){
        if(blank<3){blank++;t+=max(walk,stroll*.25);}else{blank=9;t+=stroll;}
        continue;
      }
      // Step back to where the cloud may begin, then walk it finely.
      if(blank>8){t=max(start,t-stroll*.85)+walk*second;blank=0;continue;}
      float grain_=pixel*t;
      vec3 r=vec3(q.x*.83+q.z*.55,q.y,q.z*.83-q.x*.55);
      float broad=smoothstep(.38,.84,carve(r,6.9,grain_));
      float knobs=smoothstep(.3,.88,carve(r+vec3(.3,.7,.1),2.35,grain_));
      // Billows above, torn shreds along an uneven base.
      float torn=smoothstep(.2,.03,h);
      float carved=mix(1.-knobs,knobs*.8,torn);
      float shape=c*(.42+1.02*broad)-crown-(.46*carved+.2*(1.-broad))*(1.-.5*sheet);
      float fine=.5;
      if(shape>-.09&&shape<.3&&trans>.3){
        fine=carve(r.zxy+.4,.61,grain_);
        shape+=.26*(mix(fine,1.-fine,torn)-.72);
      }
      float hem=.15*(1.-broad)+.035*(1.-knobs);
      float density=sat(shape*4.2)*smoothstep(hem-.03,hem+.05,h);
      float alpha=1.-exp(-density*walk*mix(12.,16.,rain));
      if(alpha>.004){
        blank=0;
        // How much cloud lies toward the sun: near relief first, then bulk.
        // What lies deeper keeps the answer of the part in front of it.
        if(trans>.35){
          vec3 a=q+ahead*.17;
          vec3 ra=vec3(a.x*.83+a.z*.55,a.y,a.z*.83-a.x*.55);
          float up=ahead.y*.17/deep;
          float relief=shape+.52*(smoothstep(.3,.88,carve(ra+vec3(.3,.7,.1),2.35,grain_))-knobs)*(1.-2.*torn)-1.5*sqrt(h)*up;
          block=.26*sat(relief*4.2+.08);
          float far=.6;
          for(int j=0;j<2;j++){
            vec3 s=q+ahead*far;
            float k=max(0.,(s.y-bottom)/deep);
            if(k<1.)block+=sat((standing(s,bottom,cloud,sheet)*.95-k*sqrt(k)-.2)*2.8)*far*(j==0?1.:1.5);
            far*=3.;
          }
        }
        vec3 deepness=exp(-block*8.*vec3(1.,.36,.09));
        // A thin edge has little water to send light aside. Only toward the sun
        // does it glow, because droplets pass most light nearly straight on.
        float thin=1.-exp(-density*walk*9.-6.*max(0.,shape)-1.1*(1.-trans));
        deepness*=mix(mix(.3,1.,thin),1.,smoothstep(.72,.97,cosine));
        // Light reaches the hollows between the knobs from fewer sides.
        float hollow=mix(.5,1.,smoothstep(.1,.85,mix(knobs,fine,.3))*(.6+.4*broad));
        float direct=dot(deepness*lobes,vec3(1.))*mix(hollow,1.,.35)*(1.-.62*rain);
        // The sky lights a cloud through what lies above the point.
        float over=max(0.,c*1.2-crown)*(1.-h);
        float above=hollow*mix(1.,.3+.75*broad,rain)/(1.+over*mix(1.6,3.4,rain));
        vec3 lum=beam*direct+skylight*above+veil*.14*(1.-h);
        total+=trans*alpha*lum;
        reach+=trans*alpha*t;
        trans*=1.-alpha;
      }else blank=min(blank+1,8);
      t+=walk*(blank>2?1.8:1.);
    }
    if(trans<.995){
      trans=sat((trans-.05)/.95);
      // Haze lies low, so a ray that climbs soon leaves it behind.
      float at=reach/max(.01,1.-trans);
      float path=(turbidity+.012)*(exp(-airborne)-exp(-(airborne+e*at)))/e
        +.0116*8.*(exp(-airborne/8.)-exp(-(airborne+e*at)/8.))/e;
      float seen=exp(-path)*smoothstep(.02,.065,e);
      vec3 between=mix(veil,airlight,.35*gradient);
      result=result*trans+total*seen+between*(1.-trans)*(1.-seen);
    }
    // Short haze integration through the shadows below the cloud base.
    // Each segment projects back to the deck along the current solar ray.
    if(start>0.&&sun.y>.035){
      float span=min(14.,start)/4.;
      float shafts=0.;
      for(int i=0;i<4;i++){
        float s=(float(i)+shift)*span;
        vec3 fogPoint=origin+d*s;
        float castLength=(bottom+.61-fogPoint.y)/sun.y;
        vec3 samplePoint=(fogPoint+sun*castLength-advection)*deckScale+vec3(.06,.413,.87);
        shafts+=exp(-fogPoint.y/1.24-s*3.912/range)*(.37-body(samplePoint))*span;
      }
      result=reveal(display(result)+sunlight*sunShare*shafts*(.055+.16*sunward)*cloud*(1.-rain)*smoothstep(.025,.15,e)*gradient);
    }
  }
#endif
  // The eye opens as the day goes, though not enough to make up for it.
  return display(result*pow(skyShare,-.72*low));
}
void main(){
  vec3 d=normalize(sight);
  float b=dot(center,d);
  float h=height/6371000.;
  float c=h*(2.+h);
  float disc=b*b-c;
  float limb=length(cross(center,d))-1.;
  float pixel=max(.000001,length(dFdy(d)));
  float edge=max(.0000002,fwidth(limb));
  float angular=length(d-sun);
  vec3 color;
  float visibility=1.;
  float twilight=1.-smoothstep(.2,.5,abs(dot(normalize(center),sun)));
  float orbit=mode<.5?smoothstep(120000.,320000.,height)*(1.-smoothstep(800000.,1800000.,height)):0.;
  float air=mode<.5?1.-smoothstep(4800.,71000.,height):0.;
  float elevation=dot(d,-normalize(center))+(site>.5?0.:sqrt(c)/(1.+h));
  float weatherMix=(theme>.5&&mode<.5)?1.-smoothstep(3800.,10600.,height):0.;
  if(weatherMix>=1.){
    color=approach(d,angular);
  } else if(mode>1.5){
    color=mix(vec3(.008,.015,.024),vec3(.064,.094,.126),sat(.4+.36*d.y));
    color+=vec3(.042,.061,.085)*pow(max(0.,dot(d,normalize(vec3(.12,.2,-1.)))),3.);
  } else {
    bool ground=b>0.&&disc>=0.;
    if(ground&&site<.5){
      // Near root in rationalized form avoids cancellation near touchdown.
      float t=c/max(1e-8,b+sqrt(max(0.,disc)));
      vec3 n=normalize(t*d-center);
      float low=1.-smoothstep(5100.,35500.,height);
      if(low>=1.)color=surface(d,t);
      else {
        color=ocean(n,d,angular);
        color=mix(color,airHorizon,air*mix(.47,1.,exp(-24.*abs(elevation))));
        if(low>0.)color=mix(color,surface(d,t),low);
      }
      visibility=0.;
    } else {
      color=air<1.?cosmos(d,pixel)*smoothstep(24000.,69000.,height):airHorizon;
      if(b>0.&&air<1.){
        float mu=dot(normalize(d*b-center),sun);
        vec3 atmosphere=limbColor(color,max(0.,limb*6371.)/(1.+edge*245.),mu,angular);
        color=mix(color,atmosphere,smoothstep(0.,.08,b));
        visibility=smoothstep(.0,edge,limb);
      }
      if(air>0.){
        color=mix(color,skyColor(d,height,elevation,angular),air);
        visibility=mix(visibility,smoothstep(-.007,.012,elevation),air);
      }
    }
    if(orbit>0.){
      float sunward=exp(-angular*.93);
      if(ground){
        float mist=exp(-disc*4.28);
        vec3 dim=vec3(.129,.168,.151)+color*vec3(.19,.195,.162);
        vec3 sunrise=vec3(1.,.836,.663)*(.704+.363*sunward);
        vec3 haze=mix(dim,sunrise,mist);
        color=mix(color,haze,orbit*twilight);
      } else {
        vec3 sky=vec3(.084,.123,.115)+color*.36;
        float km=max(0.,limb*6371.);
        float depth=exp(-km*.00397)*smoothstep(.0,.215,b);
        vec3 rim=mix(vec3(.487,.811,.873),vec3(.997,.827,.661),exp(-km*.027));
        color=mix(color,mix(sky,rim,depth),orbit*twilight);
      }
#ifdef WEBGL2
      color=storm(color,d,b,disc,angular,orbit);
#endif
    }
    // Project the sun in world space. The subtle streak follows camera roll.
    float enabled=mode<.5?1.:.12;
    float streak=abs(dot(d-sun,cameraAxis));
    vec3 fire=vec3(1.,.64,.365)*(.114*exp(-angular*5.9)+.51*exp(-angular*18.));
    fire+=vec3(1.,.79,.593)*(.99*exp(-angular*54.)+1.6*exp(-angular*100.));
    fire+=vec3(1.,.965,.893)*(1.-smoothstep(.0075,.0086,angular))*2.2;
    fire+=vec3(1.,.69,.447)*exp(-streak*550.)*exp(-angular*7.)*.26;
    float discLight=1.-smoothstep(.0202-pixel*.55,.0202+pixel*.55,angular);
    vec3 glow=vec3(1.,.93,.79)*(.114*exp(-angular*4.5)+.53*exp(-angular*25.)+.31*exp(-angular*60.));
    color+=enabled*mix(fire,glow+vec3(1.35*discLight),orbit)*visibility;
    if(weatherMix>0.)color=mix(color,approach(d,angular),weatherMix);
  }
  color+=vec3((hash(gl_FragCoord.xy)-.5)*grain);
  gl_FragColor=vec4(color,1.);
}`
// A periodic density volume built once from overlapping, seeded puffs.
// Rendering can sample a full cloud bank with a single trilinear lookup.
function cumulus(scene: Scene) {
  const size = 96
  const density = new Uint8Array(size ** 3)
  let state = 74707
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  function puff(x: number, y: number, z: number, radius: number) {
    const halo = radius + 3
    const scale = 54 / Math.max(1.4, radius)
    for (let k = Math.ceil(z - halo); k <= z + halo; k++) {
      const slab = ((k + size) % size) * size * size
      for (let j = Math.ceil(y - halo); j <= y + halo; j++) {
        const row = slab + ((j + size) % size) * size
        const d = radius * radius - (j - y) ** 2 - (k - z) ** 2
        for (let i = Math.ceil(x - halo); i <= x + halo; i++) {
          const at = row + ((i + size) % size)
          const field = 124 + scale * (d - (i - x) ** 2)
          if (field > density[at]) density[at] = Math.min(255, field)
        }
      }
    }
  }
  for (let i = 0; i < 290; i++) {
    const x = random() * size,
      y = random() * size,
      z = random() * size
    const radius = 3 + random() * 4.65
    puff(x, y, z, radius * 0.67)
    for (let j = 0; j < 21; j++) {
      const turn = random() * Math.PI * 2
      const rise = random() * 2 - 1
      const reach = radius * Math.sqrt(1 - rise * rise) * (0.71 + 0.6 * random())
      puff(
        x + reach * Math.cos(turn),
        y + reach * Math.sin(turn),
        z + radius * rise,
        radius * (0.173 + random() * 0.422),
      )
    }
  }
  const volume = new RawTexture3D(
    density,
    size,
    size,
    size,
    Constants.TEXTUREFORMAT_R,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.WRAP_ADDRESSMODE
  return volume
}

// Rounded lobes of two sizes, high at their middles, periodic. The clouds are
// carved with it at several scales. Coarser levels keep far clouds calm.
function billows(scene: Scene) {
  const size = 64
  const field = new Float32Array(size ** 3)
  let state = 40693
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  for (const [cells, share] of [
    [8, 0.68],
    [16, 0.32],
  ]) {
    const width = size / cells,
      reach = Math.ceil(width)
    const near = new Float32Array(size ** 3).fill(1)
    for (let c = 0; c < cells ** 3; c++) {
      const x = ((c % cells) + random()) * width,
        y = ((Math.floor(c / cells) % cells) + random()) * width,
        z = (Math.floor(c / cells ** 2) + random()) * width
      const i0 = Math.round(x),
        j0 = Math.round(y),
        k0 = Math.round(z)
      for (let k = k0 - reach; k <= k0 + reach; k++)
        for (let j = j0 - reach; j <= j0 + reach; j++) {
          const row = (((k + size) % size) * size + ((j + size) % size)) * size
          const flat = (j - y) ** 2 + (k - z) ** 2
          for (let i = i0 - reach; i <= i0 + reach; i++) {
            const at = row + ((i + size) % size),
              d = (flat + (i - x) ** 2) / (width * width)
            if (d < near[at]) near[at] = d
          }
        }
    }
    for (let i = 0; i < field.length; i++) field[i] += share * (1 - near[i])
  }
  const volume = new RawTexture3D(
    Uint8Array.from(field, (v) => Math.min(255, Math.max(0, v * 255))),
    size,
    size,
    size,
    Constants.TEXTUREFORMAT_R,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  volume.name = 'Cloud billows'
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.WRAP_ADDRESSMODE
  return volume
}

export function createPlanet(scene: Scene, onFault: (s: string) => void) {
  const sky = CreateSphere('sky', { diameter: 1200, segments: 24 }, scene)
  sky.isPickable = false
  sky.alwaysSelectAsActiveMesh = true
  const shader = new ShaderMaterial(
    'Horizon',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: [
        'worldViewProjection',
        'center',
        'sun',
        'meridian',
        'phase',
        'mode',
        'grain',
        'cameraAxis',
        'height',
        'site',
        'latitude',
        'generated',
        'theme',
        'climate',
        'advection',
        'sunShare',
        'skyShare',
        'tick',
      ],
      samplers: ['terrain', 'clouds', 'lights', 'noiseMap', 'cloudVolume', 'cloudDetail'],
    },
  )
  shader.backFaceCulling = false
  shader.disableDepthWrite = true
  shader.onError = (_e, why) => {
    console.error(why)
    onFault('The horizon shader did not compile.')
  }
  // Share the same map instances with the vessel and station reflections.
  const maps: Record<string, BaseTexture> = {}
  shader.metadata = maps
  const engine = scene.getEngine()
  // Select one set before upload. Keep the original maps on smaller displays
  // to avoid paying for both large RGBA mip chains on memory-limited GPUs.
  const detailed = engine.getCaps().maxTextureSize >= 6144 && engine.getRenderWidth() >= 1100
  for (const [key, path] of [
    [
      'terrain',
      detailed
        ? 'planet/world.topo.bathy.200408.3x5400x2700.jpg'
        : 'sandbox/land_ocean_ice_2048.jpg',
    ],
    ['clouds', 'sandbox/cloud_combined_2048.jpg'],
    ['lights', detailed ? 'planet/black-marble-2016.jpg' : 'night.jpg'],
  ]) {
    const t = new Texture(
      '/' + path,
      scene,
      false,
      true,
      Texture.TRILINEAR_SAMPLINGMODE,
      undefined,
      () => onFault('Missing map ' + path),
    )
    t.wrapV = Texture.CLAMP_ADDRESSMODE
    t.anisotropicFilteringLevel = 4
    maps[key] = t
    shader.setTexture(key, t)
  }
  let seed = 19331
  const pixels = Uint8Array.from({ length: 256 * 256 }, () => {
    seed = (seed * 16807) % 2147483647
    return seed & 255
  })
  const noise = new RawTexture(
    pixels,
    256,
    256,
    Constants.TEXTUREFORMAT_R,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  noise.wrapU = noise.wrapV = Texture.WRAP_ADDRESSMODE
  shader.setTexture('noiseMap', noise)
  if (engine.version > 1) {
    // Ground shadows and valley mist take the first volume of this material.
    shader.setTexture('cloudVolume', cumulus(scene))
    shader.setTexture('cloudDetail', billows(scene))
  }
  shader.setFloat('grain', 0.006)
  sky.material = shader
  const themes = { alpine: 1, dune: 2, ice: 3, ocean: 4, meadow: 5, badlands: 6, marsh: 7 }
  const latitudeBasis = new Vector2()
  const originalTerrain = maps.terrain
  const climate = new Vector3()
  const advection = new Vector3()
  const sunShare = new Vector3()
  let tick = 0
  return (
    eye: Vector3,
    center: Vector3,
    axis: Vector3,
    sun: Vector3,
    meridian: number,
    elapsed: number,
    mode: number,
    latitude: number,
    site: boolean,
    weather?: PlanetWeather,
  ) => {
    const albedo = weather?.map ?? originalTerrain
    if (maps.terrain !== albedo) {
      maps.terrain = albedo
      shader.setTexture('terrain', albedo)
    }
    shader.setFloat('generated', weather?.map ? 1 : 0)
    shader.setFloat('theme', weather ? themes[weather.theme] : 0)
    if (weather) {
      const { wind_m_s: wind, seconds, cloud, precipitation, visibility_m } = weather
      shader.setVector3('climate', climate.set(cloud, precipitation, visibility_m * 0.001))
      const { sun: beam, sky: open } = daylight(sun.y, cloud, precipitation, visibility_m * 0.001)
      tick = (tick + 1) % 64
      shader.setVector3('sunShare', sunShare.set(...beam)).setFloat('skyShare', open).setFloat('tick', tick)
      const travel = weather.transport_m
      shader.setVector3('advection', travel ? advection.set(...travel).scaleInPlace(0.001) : advection.set(...wind).scaleInPlace(seconds*0.001))
    }
    sky.position.copyFrom(eye)
    shader
      .setFloat('site', site ? 1 : 0)
      .setVector2('latitude', latitudeBasis.set(Math.cos(latitude), Math.sin(latitude)))
    shader.setFloat('height', Math.max(0, 6371000 * (center.length() - 1)))
    shader
      .setVector3('center', center)
      .setVector3('sun', sun)
      .setVector3('cameraAxis', axis)
      .setFloat('meridian', meridian)
      .setFloat('phase', (elapsed * 0.0000008) % 1)
      .setFloat('mode', mode)
  }
}
