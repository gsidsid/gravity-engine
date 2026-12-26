// The shared volume, clock and wind match the cloud shadows on the ground.
// Work in relative radiance here, converting back to the scene's display
// encoding once, after the cloud, sun and intervening air have been combined.
export const approach = `
uniform vec4 opticalColumn,cloudDeck;
uniform vec2 cloudOrigin;
uniform vec3 groundHaze;

// Single scattering in two exponential layers, with the light evaluated
// higher up for molecular scattering than for the aerosol near the camera.
vec3 clearAir(float e,float cosine,vec3 tint){
  float c=clamp(cosine,-1.,1.);
  float molecular=.0596831*(1.+c*c);
  const float g=.81;
  float mie=.0795775*(1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);
  float forward=.000024*pow(.0023+1.905*(1.-c),-1.5);
  vec3 air=rayleigh*opticalColumn.x*inversesqrt(e*e+8./6371.);
  float mist=opticalColumn.y*inversesqrt(e*e+1.24/6371.);
  vec3 extinction=air+mist;
  vec3 direct=exp(-rayleigh*opticalColumn.z*.56-opticalColumn.w*.17);
  vec3 nearBeam=exp(-rayleigh*opticalColumn.z*.91-opticalColumn.w*.61);
  vec3 sky=air*molecular*(direct+vec3(.012,.054,.132));
  sky+=mist*(.093*mie+forward+.008)*tint*(nearBeam+.122);
  return (1.-exp(-extinction))*sky*18.6/max(vec3(.0001),extinction);
}

#ifdef WEBGL2
const vec3 deckScale=vec3(.026,.062,.027);
float layerAt(float h){
  return smoothstep(.0,.18,h)*(1.-smoothstep(.54,1.,h));
}

// A secondary ray to the sun uses the same low-frequency field as the
// view ray. Clip each sample to the cloud layer, including its thin crest.
float opticalSample(vec3 p,float h,float cover){
  float layer=layerAt(h);
  if(layer<=0.)return 0.;
  vec2 bank=textureLod(cloudVolume,p,0.).rg;
  return layer*max(.0,dot(bank,vec2(.705,.919))+.67*layer+cover-1.8245);
}

// Accumulate moments of the visible density before evaluating illumination.
// A short light ray issued at the mean interaction point replaces the two
// shadow samples and four exponentials formerly needed at each occupied step.
// Return RGB premultiplied by opacity, with opacity in alpha.
vec4 scatterCloud(vec3 origin,vec3 d,vec3 sunColor,vec3 haze,float start,float span,
                  float bottom,float thickness,float cloud,float rain,float range,
                  float day,float angle,bool marsh,bool badlands){
  const int steps=11;
  float stride=span/float(steps);
  // Interleaved gradient noise (Jimenez, 2014). No new random sample
  // when paused, when restoring a replay or when drawing a reflection.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float t=start+stride*(.456+.088*jitter);
  vec3 base=(origin-advection)*deckScale;
  vec3 p=base+d*t*deckScale+vec3(.06,.413,.87);
  vec3 stepP=d*stride*deckScale;
  float height0=(origin.y-bottom)/thickness;
  float vertical=d.y/thickness;
  float storm=smoothstep(.57,.94,cloud);
  float cover=.915*cloud+.437*storm;
  float cloudCover=smoothstep(.01,.21,cloud);
  float roughness=1.-.43*smoothstep(.29,.86,stride);
  float trans=1.;
  float mean=0.;
  for(int i=0;i<steps;i++){
    float layer=layerAt(height0+t*vertical);
    vec2 bank=textureLod(cloudVolume,p,0.).rg;
    float bulk=dot(bank,vec2(.705,.919))+.67*layer+cover-2.0105;
    if(bulk>-.57){
      vec2 swell=textureLod(cloudVolume,p*2.73,0.).rg;
      float erosion=min(.57,.186+dot(swell-vec2(.32,.464),vec2(.179,.725))*roughness);
      float density=max(.0,bulk+erosion)*layer*cloudCover;
      float remaining=trans*exp(-density*stride*3.61);
      mean+=(trans-remaining)*t;
      trans=remaining;
      if(trans<.018)break;
    }
    p+=stepP;
    t+=stride;
  }
  float opacity=1.-trans;
  if(opacity<.001)return vec4(0.);
  float distanceKm=mean/opacity;
  float h=sat(height0+distanceKm*vertical);
  vec3 q=base+d*distanceKm*deckScale;
  // Keep high-frequency structure continuous when a foreground puff
  // passes across a second, distant bank on the same line of sight.
  vec3 detailP=base+d*mix(start+span*.38,distanceKm,.42)*deckScale;
  vec2 puff=textureLod(cloudVolume,detailP*4.76,0.).rg;
  vec2 wisp=textureLod(cloudVolume,detailP*12.7+.027*puff.g,0.).rg;
  float cell=textureLod(cloudVolume,detailP*28.6+.043*puff.g+.018*wisp.g,0.).g;
  float detail=.49*(puff.g-.48)+.44*(wisp.g-.49)+.172*(wisp.r-.33)+.35*(cell-.49);
  opacity*=1.+clamp(2.26*detail,-.92,.92)*trans;

  vec3 shade=mix(vec3(.102,.14,.201),vec3(.041,.058,.088),rain);
  shade=mix(vec3(.0034,.0048,.0085),shade,day);
  if(marsh)shade*=vec3(.87,.96,.83);
  if(badlands)shade*=vec3(1.,.73,.529);
  vec3 lit=shade*(.58+1.17*h);
  if(day>0.){
    vec3 toSun=sun*deckScale;
    float climb=sun.y/thickness;
    vec3 point=q+vec3(.06,.413,.87);
    float nearCloud=opticalSample(point+toSun*.28,h+climb*.28,cover);
    float middle=opticalSample(point+toSun*.91,h+climb*.91,cover);
    float farCloud=opticalSample(point+toSun*2.15,h+climb*2.15,cover);
    float optical=(.59*nearCloud+.86*middle+1.45*farCloud+.43*opacity*(1.-h))*cloudCover;
    // Forward and broad scattering have different penetration depths.
    // Thin, backlit edges scatter toward the solar disc most strongly.
    float forward=1./(1.+angle*angle*29.);
    float single=exp(-optical*2.07);
    float diffuse=exp(-optical*.61);
    float powder=1.-exp(-opacity*2.7);
    float multiple=(.235+.46*h)*diffuse+.075*powder;
    float direct=(.343+.49*h+1.25*forward+.37*exp(-angle*2.))*single;
    lit+=sunColor*(direct+multiple)*(1.-.79*rain);
  }
  float path=exp(-distanceKm*(.022+.53/range));
  // The last visible turbulent layer also perturbs the thickness of
  // rain shafts. Preserve tonal detail in the shorter, denser paths.
  vec3 rainLight=haze*(1.+detail*rain*.36);
  lit=mix(rainLight,lit*(1.+.86*detail),path);
  opacity*=1.-smoothstep(16.,40.,start);
  return vec4(lit*opacity,opacity);
}
#endif

vec3 approach(vec3 d,float angle,float pixel){
  bool arid=theme>1.5&&theme<2.5||theme>5.5&&theme<6.5;
  bool badlands=theme>5.5&&theme<6.5;
  bool marsh=theme>6.5;
  float cloud=sat(climate.x);
  float rain=sat(climate.y);
  float range=max(.3,climate.z);
  float altitude=height*.001;
  float e=d.y;
  float bottom=cloudDeck.x;
  float thickness=cloudDeck.y;
  float roof=bottom+thickness;
  if(e<=0.&&altitude<=bottom)return groundHaze;
  float day=smoothstep(-.14,.15,sun.y);
  float dusk=exp(-abs(sun.y+.031)*14.)*smoothstep(-.16,-.04,sun.y);
  float wet=sat(.67*cloud*cloud+.66*rain);
  float mu=dot(d,sun);
  vec3 haze=groundHaze*groundHaze;
  vec3 tint=arid?vec3(1.12,.69,.375):vec3(1.,.976,.917);
  float sunward=exp(-angle*2.);
  vec3 source=exp(-rayleigh*opticalColumn.z-opticalColumn.w);
  vec3 sunlight=vec3(1.12,1.11,1.14)*exp(-rayleigh*cloudDeck.z-cloudDeck.w);
  vec3 warm=vec3(1.,.233,.062)*dusk;
  float skyward=max(.0,e);
  vec3 ambient=vec3(.066,.107,.179)+.24*haze;

  vec4 bank=vec4(0.);
#ifdef WEBGL2
  if(cloud>.01&&(altitude<roof||e<0.)){
    float direction=e<0.?-max(.001,-e):max(.001,e);
    float start=max(.0,((e<0.?roof:bottom)-altitude)/direction);
    float finish=min(40.,((e<0.?bottom:roof)-altitude)/direction);
    if(finish>start){
      vec3 origin=vec3(cloudOrigin.x,altitude,cloudOrigin.y);
      bank=scatterCloud(origin,d,sunlight*day+warm*.92,haze,start,min(13.,finish-start),
                        bottom,thickness,cloud,rain,range,day,angle,marsh,badlands);
    }
  }
#endif
  vec3 sky=vec3(0.);
  if(day>0.){
    sky=mix(clearAir(skyward,mu,tint),ambient,.59*wet)*day;
    sky+=warm*exp(-skyward*5.)*(.12+sunward*.68);
  }
  if(day<1.&&e>.04&&bank.a<.982){
    vec3 stars=cosmos(d,pixel);
    sky+=(1.-day)*.47*stars*stars*smoothstep(.04,.21,e);
  }
  sky+=(1.-day)*vec3(.00033,.00081,.00265);
  // A sheared cirrus layer softens both the solar disc and night stars.
  float veil=0.;
  if(e>.05&&rain<1.){
    vec2 upper=cloudOrigin+d.xz*max(0.,9.4-altitude)/e-advection.xz*1.37;
    vec2 iceUV=upper*vec2(.092,.292);
    float warp=1.36*fbm(iceUV*2.8);
    vec2 q=iceUV+warp;
    float strands=fbm(q);
    veil=smoothstep(.48,.815,strands)*(.143+.46*cloud)*(1.-rain)*smoothstep(.05,.21,e);
    sky=mix(sky,vec3(.724,.812,.929)*day+warm*.25,veil);
  }
  // Solar angular radius at 1 AU. The cone footprint only softens the edge.
  float edge=max(.00025,.55*pixel);
  float disc=1.-smoothstep(.00465-edge,.00465+edge,angle);
  sky+=disc*source*54.*smoothstep(-.005,.02,sun.y)*(1.-.97*wet)*(1.-veil);
  float gradient=1.-exp(-skyward*mix(3.1,7.55,smoothstep(1.,25.,range)));
  sky=mix(haze,sky,gradient);
  return sqrt(max(vec3(0.),bank.rgb+sky*(1.-bank.a)));
}
`
