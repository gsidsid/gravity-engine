import { turbulentClouds } from '../sky/turbulence'
import { approach, cloudBank } from '../sky/approach'
import {
  clouds,
  cloudSamplers,
  cloudUniforms,
  createCloudPicture,
  createCloudscape,
  setCloudCover,
} from '../sky/cloudscape'
import { cloudForm, cloudSize, cloudStyle, type CloudAir } from '../sky/form'
import { RADIUS } from '../simulation/body'
import { cloudLayer, cloudOrigin, opticalColumn } from '../sky/column'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'

export type PlanetWeather = {
  cloud: number
  precipitation: number
  wind_m_s: readonly [number, number, number]
  visibility_m: number
  /** How far the wind has carried what drifts over the drawn chart. */
  transport_m?: readonly [number, number, number]
  /** The same for the clouds in the sky, which are laid out from the whole planet. */
  aloft_m?: readonly [number, number, number]
  seconds: number
  /** Where the climate and the land decide and not the theme. */
  local?: import('../simulation/weather').Local
  /** Colours of this air, from `airColours`. */
  colours?: ReturnType<typeof import('../simulation/weather').airColours>
  /** Heights of the cloud layer above the reference sphere, and its kind. */
  base_m?: number
  top_m?: number
  kind?: 'clear' | 'cumulus' | 'stratus' | 'storm'
  clouds?: CloudAir
  theme: 'alpine' | 'dune' | 'ice' | 'ocean' | 'meadow' | 'badlands' | 'marsh'
  /** Equirectangular sRGB albedo. North at v=1, prime meridian at u=0.5. */
  map?: BaseTexture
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
#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 sight;
uniform vec3 center, sun, cameraAxis;
uniform float meridian, phase, mode, grain, height, site, planetKm;
uniform vec2 latitude;
uniform float generated, theme, atlasWidth;
uniform vec3 climate, advection;
uniform sampler2D terrain, lights, clouds, noiseMap;
#ifdef WEBGL2
uniform highp sampler3D cloudVolume;
${clouds}
#endif
const vec3 rayleigh=vec3(.005802,.013558,.0331);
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
  return uv+vec2(phase,0.);
}
// The satellite composite supplies the synoptic fronts. Break the deck
// into smaller, stretched cells without changing the direction of travel.
// Near each pole blend to a planar chart to avoid spoke-like longitudes.
vec2 detailMap(vec2 uv){
  uv.y=.204+.592*abs(2.*fract(uv.y)-1.);
  return uv;
}
vec3 weather(vec2 uv){
  float distanceToPole=.5-abs(uv.y-.5);
  float pole=1.-smoothstep(.061,.159,distanceToPole);
  float a=6.2831853*uv.x;
  vec2 cap=vec2(.83,.724)+vec2(sin(a),cos(a))*distanceToPole*vec2(.5,1.);
  vec2 p=pole>.5?cap:uv;
  vec2 km=p*vec2(4096.,2048.);
  vec2 gust=vec2(noise(km*.5),noise(km*.5+27.184))-.5;
  vec2 wave=vec2(noise(km*2.),noise(km*4.+49.481))-.5;
  vec2 shift=vec2(.00061,.00122)*(gust+.32*wave);
  float humidity=atlas(clouds,uv+shift).r;
  if(pole>0.)humidity=mix(humidity,atlas(clouds,cap+shift).r,pole);
  vec2 flow=gust+.33*wave;
  float fleck=.71*noise(km*6.+2.17*gust)+.29*noise(km*13.+2.*wave)-.5;
  float cells=atlas(clouds,detailMap(p*vec2(10.,9.)+vec2(.32,.37)+.005*flow)).r;
  float streak=atlas(clouds,detailMap(p*vec2(44.,49.)+vec2(.47,.61)+.018*flow)).r;
  float detail=.51*(cells-.27)+.345*(streak-.27)+.121*wave.x+.293*fleck;
  float fade=(1.-4.*pole*(1.-pole))*smoothstep(.014,.31,humidity);
  float column=humidity+detail*fade;
  return vec3(smoothstep(.067,.855,column),humidity,.5+detail*fade);
}
// Intersect concentric, planet-fixed decks from the surface beneath
// the camera ray. The same projection along the sun casts their shadows.
vec2 deck(vec3 ground,vec3 dir,float km){
  float mu=max(0.,dot(ground,dir));
  float h=km/planetKm;
  float distanceToDeck=h*(2.+h)/(sqrt(mu*mu+h*(2.+h))+mu);
  return wind(coordinates(normalize(ground+distanceToDeck*dir)));
}
// High ice is sheared by longer waves. Only an active front lays
// down a bright veil. The same motion carries all detail scales.
vec2 cirrus(vec2 uv){
  vec2 air=uv*vec2(512.,256.);
  vec2 flow=vec2(noise(air),noise(air+53.))-.5;
  float shear=noise(air*4.)+.34*noise(air*11.);
  vec2 ice=vec2(uv.x*8.-uv.y*4.,uv.x*9.+uv.y*18.)+flow*vec2(.027,.054)+.007*shear;
  float band=atlas(clouds,detailMap(ice+vec2(.59,.223))).r;
  float fine=atlas(clouds,detailMap(ice*5.+.007*shear)).r;
  // deck() already applied the planet's wind phase. A second shift made
  // the moisture race through its own ice filaments at orbital time warp.
  float moisture=atlas(clouds,uv+vec2(-.002,.0013)+flow*.002).r;
  float veil=(.009+.371*moisture)*smoothstep(.13,.84,.81*band+.48*fine);
  return vec2(veil,band)*(1.-smoothstep(.34,.464,abs(uv.y-.5)));
}
vec3 horizon(float mu,float angle){
  float day=smoothstep(-.155,.189,mu);
  float sunset=exp(-abs(mu-.026)*8.8)*exp(-angle*1.14);
  vec3 cold=mix(vec3(.048,.133,.292),vec3(.67,.814,.993),day);
  return mix(cold,vec3(1.32,.551,.197),sunset)+vec3(.53,.28,.128)*exp(-angle*4.6);
}
// The worker supplies an sRGB surface sample every 39–156 km. Keep those
// continental outlines. Resolve the intervening shelf and ice margin in
// planet coordinates, never in camera pixels. The green channel is the
// periodic three-octave erosion field already carried by the cloud volume.
float strata(vec3 p){
#ifdef WEBGL2
  return textureLod(cloudVolume,p,0.).g-.49;
#else
  return noise(12.*p.xz+vec2(9.,-7.)*p.y)-.5;
#endif
}
vec3 province(vec3 n,vec2 uv,float glint,float mu,out vec2 drift,out float humidity){
  vec3 geo=geographicFrame(n);
  float lon=6.2831853*uv.x;
  vec3 p=vec3(length(geo.xz)*vec2(sin(lon),cos(lon)),geo.y);
  vec3 dx=dFdx(n),dy=dFdy(n);
  float span2=max(dot(dx,dx)+dot(dy,dy),1.e-12);
  float span=sqrt(span2);
  vec2 fold=vec2(strata(p*.539),strata(.819*p.zxy+.42));
  float rock=strata(p.yzx*3.667+.22*fold.xyx);
  // Fine grain uses the prefiltered map, including at a grazing angle.
  vec2 s=p.xz*vec2(125.,154.)+p.y*vec2(67.,-99.)+4.*fold;
  vec2 chips=vec2(noise(s),noise(s.yx*2.88+rock*1.66))-.5;
  float broken=rock*(1.-smoothstep(.013,.043,span));
  float crag=1.-sat(abs(broken+.34*fold.x+.135*chips.x)*3.87);
  float ridges=crag*crag+.33*chips.y;
  // Small offsets in atlas pixels shrink as the chart fills in.
  // Longitude wraps at the date line and contracts near the pole.
  float cap=smoothstep(.02,.27,length(p.xy));
  vec2 shore=1.12*fold+1.18*vec2(broken,-broken)+.63*chips;
  vec2 coast=uv+clamp(shore,vec2(-.65),vec2(.65))*vec2(1.,2.)*(cap/atlasWidth);
  vec3 map=atlas(terrain,coast);
#ifdef WEBGL2
  // At 39 km spacing a single isolated sample can jump straight from
  // tundra to ocean. Reconcile it with the local shelf before deciding
  // the material, retaining the finer coastline at genuine boundaries.
  if(atlasWidth>256.){
    vec3 district=textureLod(terrain,coast,log2(atlasWidth/256.)).rgb;
    map=mix(map,district,.14+.48*smoothstep(130000.,1700000.,height));
  }
#endif
  // Open water has B-R >= 52/255; all solid palette blends, including
  // frozen seas, have B-R <= 13/255. A graded crossover resolves mixed
  // coastal texels. The local terrain and collision charts are unchanged.
  float blue=map.b-map.r;
  float water=smoothstep(.091,.163,blue+.042*chips.y);
  float ice=smoothstep(.535,.855,min(map.g,map.b));
  float green=smoothstep(.002,.097,map.g-map.r)*(1.-ice);
  float shelf=1.-smoothstep(.081,.213,blue);
  vec3 sea=mix(vec3(.024,.075,.128),vec3(.058,.235,.276),shelf);
  sea+=vec3(.0,.026,.05)*sat((map.g-.145)*7.);
  sea+=vec3(1.,.92,.72)*(.96*pow(glint,192.)+.16*pow(glint,27.))*(1.+.84*fold.x);
  // Infer small facets from a continuous ridge surface. Differentiate
  // the displaced sphere, so slopes darken on the actual lee of the sun.
  float ridged=(theme==1.||theme==3.||theme==6.?1.:.52)*(1.-.56*ice);
  float elevation=ridged*(.00028*ridges+.0013*fold.y+.00037*ice);
  float delta=(dFdx(elevation)*dot(dx,sun)+dFdy(elevation)*dot(dy,sun))/span2;
  float slope=clamp(-delta*1.25,-.21,.16)*smoothstep(-.03,.18,mu);
  vec3 soil=map*mix(vec3(.96,.92,.89),vec3(.69,.77,.72),green);
  vec3 snow=mix(vec3(.38,.50,.625),vec3(.823,.861,.878),sat(.70+1.16*fold.x+.16*broken+.06*chips.x));
  soil=mix(soil,snow,ice);
  soil*=1.+slope+.084*ridged*(ridges-.44)+.23*fold.y;
  // A local weather report describes the landing site. Use the planet's
  // humidity regime, polar air and large-scale fronts for the wider disc.
  float pole=abs(p.z);
  float moisture=theme==2. ? .25 : theme==6. ? .49 : (theme==7.||theme==4.) ? .91 : .77;
  humidity=sat(moisture+.28*(climate.x-.38)+.45*fold.x-.13*smoothstep(.64,.99,pole));
  drift=vec2(.317*theme+.024*fold.x,.036*fold.y*cap);
  return mix(soil,sea,water);
}
vec3 ocean(vec3 n,vec3 ray,float angle){
  vec2 uv=coordinates(n);
  float mu=dot(n,sun);
  float view=sat(dot(-ray,n));
  float day=smoothstep(-.097,.11,mu);
  float blueHour=smoothstep(-.24,.035,mu);
  float sunrise=exp(-abs(mu+.001)*23.);
  float cosine=sqrt(max(0.,mu));
  vec3 light=mix(vec3(1.13,.6,.36),vec3(1.01,.99,.966),smoothstep(-.035,.286,mu));
  float glint=sat(dot(reflect(ray,n),sun));
  vec2 drift=vec2(0.);
  float coverage=1.;
  vec3 ground=vec3(0.);
  if(generated>.5)ground=province(n,uv,glint,mu,drift,coverage);

  // Project a low sheet, a mid-level front and high ice separately.
  // Their relative parallax follows the height of each shell in km.
  vec2 layer=deck(n,-ray,2.3)+drift;
  vec3 bank=weather(layer);
  float grazing=1.-view;
  float low=coverage*bank.x;
  vec2 upperDeck=deck(n,-ray,6.4)+drift;
  vec2 high=cirrus(deck(n,-ray,10.8)+drift);
  vec2 front=upperDeck*vec2(1536.,768.);
  vec2 bend=vec2(noise(front),noise(front-39.))-.5;
  float mid=atlas(clouds,upperDeck+vec2(.00055,.0011)*bend).r;
  float cloudWave=atlas(clouds,detailMap(upperDeck*vec2(4.,5.)+vec2(.31,.221)+.008*bend)).r;
  float upper=coverage*smoothstep(.053,.792,mid+.42*(cloudWave-.26)+.17*(bank.z-.5))*(.42+.34*cloudWave+.21*bank.z);
  // Carry the low deck's planar chart all the way across each pole.
  // Unprojected detail and cast shadows would stretch into spokes.
  float polar=smoothstep(.34,.422,abs(uv.y-.5));
  upper=mix(upper,.65*coverage*smoothstep(.123,.84,bank.y),polar);
  float veil=coverage*high.x;
  float body=low+upper*(1.-low);
  float depth=body*(1.+.51*grazing*grazing*(1.-body));
  // Reuse the chart for the sunward slope and displaced shadow.
  // Only the visible deck needs the fine erosion and wind samples.
  float shade=0.;
  float slope=0.;
  if(mu>-.08){
    vec2 shadow=deck(n,sun,2.3)+drift;
    float waterPath=atlas(clouds,shadow).r;
    float texturePath=atlas(clouds,detailMap(shadow*vec2(10.,9.)+vec2(.32,.37))).r;
    shade=coverage*smoothstep(.05,.863,waterPath+.4*(texturePath-.29));
    vec2 offset=shadow-(wind(uv)+drift);
    offset.x=fract(offset.x+.5)-.5;
    float closer=atlas(clouds,layer+offset*.38).r;
    float nextBank=smoothstep(.067,.855,closer+.77*(bank.z-.5))*coverage;
    slope=clamp(low-nextBank,-.54,.56)*(1.-polar);
    shade=mix(shade,.74*low,polar);
  }

  // Deep water absorbs red light. Preserve the shallow shelf and relief
  // from the terrain, with a narrow sun glint inside a rougher specular lobe.
  float rough=.5;
  if(generated<.5){
    vec3 albedo=atlas(terrain,uv);
    float water=smoothstep(.013,.104,albedo.b-albedo.r);
    vec3 sea=vec3(.064,.093,.128)+albedo*vec3(.211,.624,.43);
    vec3 land=albedo*vec3(.87,.844,.76)+vec3(.021,.028,.044);
    ground=mix(land,sea,water);
    vec2 soil=uv*vec2(4608.,2304.);
    rough=mix(.68*noise(soil*5.)+.32*noise(soil*11.),.5,polar);
    float detail=(.62*noise(soil+.73*rough)+.38*noise(soil*2.5)-.5)*(1.-polar);
    ground*=1.+(1.-water)*(.25*detail+.175*(rough-.5));
    ground+=vec3(.99,.94,.81)*water*(pow(glint,280.)*(.65+.95*rough)+.37*pow(glint,40.));
  }
  ground*=light*mix(.4+.74*cosine,.228+.817*cosine,generated)*(1.-.49*shade);

  // Warm incandescent cores, colder districts and light diffused through
  // the underside of a passing cloud all follow the same night-light map.
  vec3 lamp=generated>.5?vec3(0.):atlas(lights,uv);
  float emission=max(0.,lamp.r-.32*lamp.b-.012)*(1.-generated);
  float settlement=smoothstep(.009,.367,emission);
  float street=smoothstep(.483,.701,rough+.19*bank.z);
  float core=settlement*(.29+1.31*street)+.33*emission;
  vec3 town=mix(vec3(1.,.49,.154),vec3(1.,.84,.61),street);
  vec3 night=vec3(.003,.012,.032)+ground*vec3(.055,.096,.195);
  night+=town*core*(1.-.68*depth);
  ground=mix(night,ground,day)+vec3(.028,.058,.1)*blueHour*(1.-.59*generated);

  float cloudDay=smoothstep(-.102,.092,mu);
  float relief=.116*slope+.111*(bank.z-.5)+.042*(high.y-.36);
  float brightness=(.787+.067*body+.144*cosine+relief);
  vec3 ice=vec3(.989,1.,1.036);
  vec3 lit=mix(vec3(1.,.653,.435),ice,smoothstep(-.024,.2,mu))*brightness;
  vec3 under=vec3(.031,.057,.086)+vec3(.168,.202,.254)*blueHour;
  under+=town*(.23*settlement+.087*core);
  vec3 cloud=mix(under,lit,cloudDay);
  cloud+=vec3(.462,.234,.099)*sunrise*(.17+.78*max(0.,slope)+.27*upper);
  vec3 result=mix(ground,cloud,depth);
  result=mix(result,mix(under,light,smoothstep(-.09,.1,mu)),veil);

  // The lower atmosphere filters the terrain more than the cloud tops.
  float optical=(1.-.603*depth-.12*veil)/sqrt(view*view+.002);
  vec3 haze=1.-exp(-optical*mix(vec3(.175,.216,.251),vec3(.061,.109,.169),generated));
  vec3 blue=mix(vec3(.019,.046,.117),vec3(.562,.677,.828),smoothstep(-.172,.037,mu));
  blue=mix(blue,vec3(.96,.617,.356),.29*sunrise*exp(-angle*1.74));
  result=mix(result,blue,haze);
  result=mix(result,horizon(mu,angle),exp(-view*17.));
  result+=vec3(.356,.179,.092)*sunrise*exp(-angle*3.2);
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
  vec3 high=mix(vec3(.026,.072,.205),vec3(.065,.319,.84),lit);
  high*=mix(vec3(1.),vec3(1.14,.93,.779),generated);
  vec3 air=mix(edge,high,1.-exp(-km*.076));
  air+=vec3(.48,.125,.036)*dusk*exp(-abs(km-6.)*.14);
  vec3 sky=mix(air,vacuum,transmittance);
  sky+=vec3(.019,.069,.129)*exp(-km*.036)*(1.-exp(-km*.16))*(.2+.8*lit);
  if(mode<.5)sky+=vec3(.022,.097,.071)*exp(-abs(km-86.)*.19)*(1.-exp(-km*.056))*(1.-lit);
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
${cloudBank}
#endif
${approach}
void main(){
  vec3 d=normalize(sight);
  float b=dot(center,d);
  float h=height/(planetKm*1000.);
  float c=h*(2.+h);
  float disc=b*b-c;
  float limb=length(cross(center,d))-1.;
  float pixel=max(.000001,length(dFdy(d)));
  float edge=max(.0000002,fwidth(limb));
  float angular=length(d-sun);
  vec3 color;
  float visibility=1.;
  float orbit=mode<.5?smoothstep(120000.,320000.,height)*(1.-smoothstep(800000.,1800000.,height)):0.;
  float air=mode<.5?1.-smoothstep(4800.,71000.,height):0.;
  float elevation=dot(d,-normalize(center))+(site>.5?0.:sqrt(c)/(1.+h));
  float weatherMix=(theme>.5&&mode<.5)?1.-smoothstep(3800.,10600.,height):0.;
  if(weatherMix>=1.){
    color=approach(d,angular,pixel);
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
      color=air<1.?cosmos(d,pixel)*smoothstep(24000.,69000.,height)*(1.-.69*orbit*smoothstep(-.28,.118,sun.y)):airHorizon;
      if(b>0.&&air<1.){
        float mu=dot(normalize(d*b-center),sun);
        vec3 atmosphere=limbColor(color,max(0.,limb*planetKm)/(1.+edge*245.),mu,angular);
        color=mix(color,atmosphere,smoothstep(0.,.08,b));
        visibility=smoothstep(.0,edge,limb);
      }
      if(air>0.){
        color=mix(color,skyColor(d,height,elevation,angular),air);
        visibility=mix(visibility,smoothstep(-.007,.012,elevation),air);
      }
    }
    // Skip the disc and both glare lobes when the planet hides the sun.
    if(visibility>0.){
      // Project the sun in world space. The subtle streak follows camera roll.
      float enabled=mode<.5?1.:.12;
      float streak=abs(dot(d-sun,cameraAxis));
      vec3 fire=vec3(1.,.64,.365)*(.114*exp(-angular*5.9)+.51*exp(-angular*18.));
      fire+=vec3(1.,.79,.593)*(.99*exp(-angular*54.)+1.6*exp(-angular*100.));
      fire+=vec3(1.,.965,.893)*(1.-smoothstep(.0075,.0086,angular))*2.2;
      fire+=vec3(1.,.69,.447)*exp(-streak*550.)*exp(-angular*7.)*.26;
      // Match the solar disc seen through the air. The wider halo is light.
      float discLight=1.-smoothstep(.00465-pixel*.55,.00465+pixel*.55,angular);
      vec3 glow=vec3(1.,.93,.79)*(.058*exp(-angular*4.5)+.246*exp(-angular*25.)+.94*exp(-angular*90.));
      color+=enabled*mix(fire,glow+vec3(5.4*discLight),orbit)*visibility;
    }
    if(weatherMix>0.)color=mix(color,approach(d,angular,pixel),weatherMix);
  }
  color+=vec3((hash(gl_FragCoord.xy)-.5)*grain);
  gl_FragColor=vec4(color,1.);
}`
// The same clouds alone, over the whole view.
const cloudOnly = `
precision highp float;precision highp int;
varying vec2 vUV;
uniform mat4 fromScreen;
uniform vec3 sun,climate,advection;
uniform float height,planetKm;
const vec3 rayleigh=vec3(.005802,.013558,.0331);
float sat(float x){return clamp(x,0.,1.);}
${clouds}
${cloudBank}
void main(){
  vec4 p=fromScreen*vec4(vUV*2.-1.,-1.,1.);
  gl_FragColor=bankAt(normalize(p.xyz/p.w),cloudShift());
}`
const bankUniforms = ['sun', 'climate', 'advection', 'height', 'opticalColumn', 'cloudDeck', 'cloudOrigin', 'groundHaze']
// A periodic density volume built once from overlapping, seeded puffs.
// Rendering can sample a full cloud bank with a single trilinear lookup.
function cumulus(scene: Scene) {
  const size = 96
  const density = new Uint8Array(size ** 3)
  let state = 74707
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  function puff(x: number, y: number, z: number, radius: number) {
    const scale = 54 / Math.max(1.4, radius)
    // Solve field > 0 for the radius, then rasterize only the chord
    // inside that sphere. Outside it the unsigned density cannot increase.
    const falloff = 124 / scale
    const halo = Math.sqrt(radius * radius + falloff)
    for (let k = Math.ceil(z - halo); k <= z + halo; k++) {
      const slab = ((k + size) % size) * size * size
      for (let j = Math.ceil(y - halo); j <= y + halo; j++) {
        const d = radius * radius - (j - y) ** 2 - (k - z) ** 2
        if (d + falloff <= 0) continue
        const width = Math.sqrt(d + falloff)
        const row = slab + ((j + size) % size) * size
        for (let i = Math.ceil(x - width); i <= x + width; i++) {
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
    turbulentClouds(density, size),
    size,
    size,
    size,
    Constants.TEXTUREFORMAT_RG,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  volume.wrapU = volume.wrapV = volume.wrapR = Texture.WRAP_ADDRESSMODE
  volume.name = 'Drifting vapour'
  return volume
}
const steps = 72
// Quarters of a pixel of the small picture, in the units of the screen.
const nudges = [[-0.5, -0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5]] as const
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
        'atlasWidth',
        'theme',
        'climate',
        'advection',
        'groundHaze',
        'cloudOrigin',
        'opticalColumn',
        'cloudDeck',
        ...cloudUniforms,
        'cloudView',
        'cloudDrawn',
        'cloudHigh',
      ],
      samplers: ['terrain', 'clouds', 'lights', 'noiseMap', 'cloudVolume', 'cloudPicture', ...cloudSamplers],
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
      detailed ? 'planet/world.topo.bathy.200408.3x5400x2700.jpg' : 'sandbox/land_ocean_ice_2048.jpg',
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
    engine.version > 1 ? Constants.TEXTUREFORMAT_R : Constants.TEXTUREFORMAT_LUMINANCE,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  noise.wrapU = noise.wrapV = Texture.WRAP_ADDRESSMODE
  shader.setTexture('noiseMap', noise)
  // Valley mist and coasts seen from orbit are made of this one.
  if (engine.version > 1) shader.setTexture('cloudVolume', cumulus(scene))
  const body = new Vector4()
  const style = new Vector4()
  const look = new Vector4()
  const lean = new Vector2()
  const kind = new Vector4()
  const middle = new Vector4()
  let cell = 1
  const lens = new Vector3()
  const toSun = new Vector3()
  let aloft = 0,
    low = false
  const scape = engine.version > 1 ? createCloudscape(scene) : undefined
  if (scape) {
    shader.setTexture('cloudBase', scape.base)
    shader.setTexture('cloudFine', scape.fine)
    shader.setTexture('cloudMap', scape.map)
    setCloudCover(scene, { map: scape.map, body, style, kind, lens })
    const picture = createCloudPicture(scene, cloudOnly, [...bankUniforms, ...cloudUniforms], cloudSamplers)
    scene.onDisposeObservable.addOnce(() => picture.dispose())
    let drawn: Camera | undefined
    shader.setTexture('cloudPicture', noise)
    scene.onBeforeDrawPhaseObservable.add(() => {
      const camera = scene.activeCamera!
      drawn = undefined
      if (!(Math.max(body.z, middle.z, kind.w) > 0.01 && low && scape.ready && sky.isEnabled())) return
      const ready = picture.draw(camera, nudges[count & 3], (effect) => {
        effect.setVector3('sun', toSun).setVector3('climate', climate).setVector3('advection', advection)
        effect.setFloat('height', aloft).setVector4('opticalColumn', column).setVector4('cloudDeck', deck)
        effect.setVector2('cloudOrigin', origin).setColor3('groundHaze', scene.fogColor)
        effect.setVector4('cloudBody', body).setVector4('cloudStyle', style).setVector4('cloudLook', look)
        effect.setVector2('cloudLean', lean).setVector4('cloudKind', kind).setVector4('cloudMiddle', middle)
        effect.setFloat('cloudCell', cell).setFloat('cloudBend', 500 / RADIUS)
        effect.setFloat('planetKm', RADIUS / 1000).setFloat('cloudSteps', steps).setFloat('tick', count)
        effect.setTexture('cloudBase', scape.base)
        effect.setTexture('cloudFine', scape.fine)
        effect.setTexture('cloudMap', scape.map)
      })
      if (ready) drawn = camera
    }, undefined, true)
    shader.onBindObservable.add(() => {
      const effect = shader.getEffect()
      const here = !!drawn && !scene.metadata?.portCapture && scene.activeCamera === drawn
      effect?.setFloat('cloudDrawn', here ? 1 : 0)
      if (!here) return
      effect?.setMatrix('cloudView', picture.toScreen)
      effect?.setTexture('cloudPicture', picture.texture)
    })
  }
  shader.setFloat('grain', 0.006)
  sky.material = shader
  const themes = {
    alpine: 1,
    dune: 2,
    ice: 3,
    ocean: 4,
    meadow: 5,
    badlands: 6,
    marsh: 7,
  }
  const latitudeBasis = new Vector2()
  const originalTerrain = maps.terrain
  const climate = new Vector3()
  const advection = new Vector3()
  const column = new Vector4()
  const deck = new Vector4()
  const origin = new Vector2()
  let count = 0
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
      shader.setFloat('atlasWidth', Math.max(1, albedo.getSize().width))
    }
    shader.setFloat('generated', weather?.map ? 1 : 0)
    shader.setFloat('theme', weather ? themes[weather.theme] : 0)
    shader.setFloat('planetKm', RADIUS / 1000)
    const height = Math.max(0, RADIUS * (center.length() - 1))
    if (weather) {
      const { wind_m_s: wind, seconds, cloud, precipitation, visibility_m } = weather
      shader.setVector3('climate', climate.set(cloud, precipitation, visibility_m * 0.001))
      shader.setColor3('groundHaze', scene.fogColor)
      shader.setVector2(
        'cloudOrigin',
        origin.set(...cloudOrigin(meridian, latitude, center.x, center.z)),
      )
      shader.setVector4(
        'opticalColumn',
        column.set(...opticalColumn(height * 0.001, visibility_m * 0.001, sun.y)),
      )
      const { base_m = 1200, top_m = base_m + 1800 } = weather
      const [base, thickness, ...dimmed] = cloudLayer(base_m * 0.001, top_m * 0.001, visibility_m * 0.001, sun.y)
      const top = base + thickness
      shader.setVector4('cloudDeck', deck.set(base, thickness, ...dimmed))
      const { convection, anvil: spread } = weather.clouds ?? {}
      // The climate gives amounts that change smoothly. Older worlds only name a kind.
      const storm = Math.max(spread ?? Number(weather.kind === 'storm'), Math.min(1, Math.max(0, (precipitation - 0.25) * 2)))
      // A sheet of cloud closes more of its gaps than single heaps do.
      const cover = Math.min(1, cloud * (1.3 - 0.12 * (convection ?? Number(weather.kind !== 'stratus'))))
      const form = cloudForm(weather.clouds ?? {}, storm, top - base, cloudStyle)
      shader.setVector4('cloudBody', body.set(base, top, cloud > 0.01 ? cover : 0, form.even))
      shader.setVector4('cloudStyle', style.set(cloudSize.tall, form.span, form.bite, form.water))
      shader.setVector4('cloudLook', look.set(form.firm, cloudStyle.shear, cloudStyle.glow, cloudStyle.shade))
      shader.setVector2('cloudLean', lean.set(...form.lean))
      const { rolls = 0, anvil = 0, veil = 0, wave = 0, middle: second } = weather.clouds ?? {}
      shader.setVector4('cloudKind', kind.set(rolls, anvil, veil, wave))
      // Lenses hang at the height of the middle layer, also where that is empty.
      const { cover: share = 0, base_m: from = 3200, top_m: to = from + 250, cell_m = 500, convection: lively = 0 } = second ?? {}
      shader.setVector4('cloudMiddle', middle.set(from * 0.001, to * 0.001, share, lively))
      shader.setFloat('cloudCell', (cell = Math.min(8, Math.max(0.3, cell_m * 0.001))))
      shader.setFloat('cloudBend', 500 / RADIUS)
      shader.setFloat('cloudHigh', weather.clouds?.cirrus ?? -1)
      shader.setFloat('cloudSteps', scape?.ready ? steps : 0)
      shader.setFloat('tick', (count = (count + 1) % 1024))
      const travel = weather.aloft_m ?? weather.transport_m
      shader.setVector3(
        'advection',
        travel
          ? advection.set(...travel).scaleInPlace(0.001)
          : advection.set(...wind).scaleInPlace(seconds * 0.001),
      )
      lens.set(origin.x - advection.x, height * 0.001, origin.y - advection.z)
    } else body.z = middle.z = kind.w = 0
    toSun.copyFrom(sun)
    aloft = height
    low = mode < 0.5 && height < 10600
    sky.position.copyFrom(eye)
    shader
      .setFloat('site', site ? 1 : 0)
      .setVector2('latitude', latitudeBasis.set(Math.cos(latitude), Math.sin(latitude)))
    shader.setFloat('height', height)
    shader
      .setVector3('center', center)
      .setVector3('sun', sun)
      .setVector3('cameraAxis', axis)
      .setFloat('meridian', meridian)
      .setFloat('phase', (elapsed * 0.0000008) % 1)
      .setFloat('mode', mode)
  }
}
