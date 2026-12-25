import { localLight } from './crownLight.ts'
// Solar occlusion is computed on the physical heightfield. Cloud shadows
// share the sky density volume, advection and altitude of the lower deck.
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
uniform highp sampler3D bank;
#endif
varying vec3 veil;
varying vec3 illumination;
varying float transmission;
float sat(float x){return clamp(x,0.,1.);}
void illuminate(vec3 local,vec2 grid){
  vec3 p=(world*vec4(local,1.)).xyz;
  vec3 sight=p-cameraPosition;
  float distanceToEye=max(.01,length(sight));
  float wet=climateAir.y;
  float cloud=climateAir.x;
  float viewRange=max(.35,climateAir.z);
  float sunward=sat(dot(sight/distanceToEye,sun));
  float forward=pow(sunward,7.);
  float vapor=0.;
#ifdef CLOUDS
  float bottom=.85*(1.-cloud)-.48*wet;
#ifdef MARSH
  bottom+=1.46;
#elif defined(BADLANDS)
  bottom+=1.93;
#else
  bottom+=3.24;
#endif
  float drift=(bottom+.57-local.y*.001)/max(.08,sun.y);
  vec3 observer=local*.001+drift*sun-vec3(prevailing.x,0.,prevailing.y)*.001;
  vec3 deck=observer*vec3(.026,.062,.027)+vec3(.06,.413,.87);
  vapor=textureLod(bank,deck,.0).r;
  vapor=smoothstep(.29,.85,vapor+.36*cloud);
#endif
  vec3 shade=texture2D(exposure,grid).rgb;
  float beam=shade.r*(1.-.55*cloud*cloud-.42*wet)*(1.-vapor*smoothstep(.0,.33,cloud)*.72);
  illumination=vec3(beam,shade.g,shade.b);
#ifdef WOODLAND
  // A passing cloud removes the direct beam first. Diffuse sky remains,
  // but a deep wet bank attenuates it even on upward-facing leaves.
  float blanket=smoothstep(.417,.89,(.45+.496*vapor)*cloud+.418*wet);
  illumination.g*=1.-.083*blanket;
#endif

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
}
`
export const air = `
precision highp float;
${localLight}
varying vec3 veil,illumination;
varying float transmission;
uniform vec3 sun,climateAir;
float sat(float x){return clamp(x,0.,1.);}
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
vec3 beamTint(){return mix(vec3(1.31,.803,.442),vec3(1.04,.982,.91),smoothstep(.15,.635,sun.y));}
`
