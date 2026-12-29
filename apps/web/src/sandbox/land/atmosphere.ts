import { cloudGround } from '../sky/shade.ts'
import { localLight } from './crownLight.ts'
// Solar occlusion is computed on the physical heightfield. Cloud shadows
// follow the drawn clouds. The light stage draws them for every pixel instead.
// Advect the slow gust front through every scale of vegetation. Separate
// local flutter remains on the smaller leaves and stems.
export const front = `
float gustPhase(vec2 site,vec2 transport){
  return dot(site-transport,vec2(.247,-.139));
}
`

export const lighting = `
precision highp float;
${localLight}
uniform mat4 world,worldViewProjection;
uniform vec3 sun,cameraPosition,mist,climateAir;
uniform vec4 prevailing;
${front}
uniform sampler2D exposure;
uniform float viewDistance;
#ifdef CLOUDS
${cloudGround}#endif
varying vec3 illumination;
#ifndef DEFER_AIR
varying vec3 veil;
varying float transmission;
#endif
float sat(float x){return clamp(x,0.,1.);}
void illuminate(vec3 local,vec2 grid){
#ifndef DEFER_AIR
  vec3 p=(world*vec4(local,1.)).xyz;
  vec3 sight=p-cameraPosition;
  float distanceToEye=max(.01,length(sight));
  float viewRange=max(.35,climateAir.z);
  float sunward=sat(dot(sight/distanceToEye,sun));
  float forward=pow(sunward,7.);
#endif
  float wet=climateAir.y;
  float cloud=climateAir.x;
  float vapor=0.;
#ifdef CLOUDS
  vapor=1.-cloudShade(vec3(local.x-prevailing.x,local.y,local.z-prevailing.y)*.001,sun);
#endif
  vec3 shade=texture2D(exposure,grid).rgb;
  float beam=shade.r*(1.-.55*cloud*cloud-.42*wet)*(1.-vapor);
  illumination=vec3(beam,shade.g,shade.b);
#ifdef WOODLAND
  // A passing cloud removes the direct beam first. Diffuse sky remains,
  // but a deep wet bank attenuates it even on upward-facing leaves.
  float blanket=smoothstep(.417,.89,(.45+.496*vapor)*cloud+.418*wet);
  illumination.g*=1.-.083*blanket;
#endif

#ifndef DEFER_AIR
#ifdef CLOSE_GROWTH
  // The near ground cover spans only a few metres. Share the same sky
  // occlusion and rely on the depth pass for the short atmospheric path.
  veil=vec3(0.);
  transmission=1.;
#else
  // Optical thickness through an exponential layer, integrated along the
  // inclined view ray. A second, moving layer settles in sheltered valleys.
  float km=distanceToEye*.001;
  float dh=sight.y*.00074;
  float upper=exp(-max(.0,(local.y-sight.y)*.00074));
  float lower=exp(-max(.0,local.y*.00074));
  float thickness=abs(dh)<.01?.5*(upper+lower):(upper-lower)/dh;
  float heightFog=km*(.039+.077*thickness+2.03/viewRange+.076*wet);
  float pool=smoothstep(.03,.47,km)*exp(-max(0.,local.y-260.)*.0025);
  float driftPhase=(local.x+.69*local.z-prevailing.x)*.0027;
  heightFog+=pool*(.032+.112*wet+.018*sin(driftPhase))*(1.+.29*sin(local.z*.008+1.34*sin(driftPhase)));
  heightFog*=.67+.41*smoothstep(.6,7.85,km);
  float depth=1.-exp(-heightFog)*(1.-smoothstep(.55,1.,distanceToEye/viewDistance));
  vec3 scatter=mix(mist*vec3(.624,.751,.889),mist,smoothstep(.21,.86,depth));
  scatter+=vec3(.21,.128,.051)*forward*(1.-wet)*(1.-smoothstep(.59,1.,depth));
  // Store radiance and optical depth separately to interpolate in linear
  // view-space quantities without another height integral per fragment.
  veil=scatter*depth;
  transmission=1.-depth;
#endif
#endif
}
`
export const air = `
precision highp float;
${localLight}
varying vec3 illumination;
uniform vec3 sun,climateAir;
float sat(float x){return clamp(x,0.,1.);}
#ifndef DEFER_AIR
varying vec3 veil;
varying float transmission;
vec3 haze(vec3 lit){
#ifdef WOODLAND
  // Both the soil and foliage receive the cooler, less chromatic skylight.
  // Keep the rain veil separate so a distant crown cannot outshine the air.
  float low=sat(.684*climateAir.y+.633*climateAir.x*climateAir.x-.209)*(1.-.702*illumination.r);
  float gray=dot(lit,vec3(.283,.563,.154));
  lit=mix(lit,gray*vec3(.889,.961,1.137),.329*low);
#endif
  return veil+lit*transmission;
}
#endif
vec3 beamTint(){return mix(vec3(1.31,.803,.442),vec3(1.04,.982,.91),smoothstep(.15,.635,sun.y));}
`
