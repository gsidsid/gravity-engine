import { bankShift } from './phase.ts'
import { cloudExposure } from './handoff.ts'

// Work in relative radiance here, converting back to the scene's display
// encoding once, after the cloud, sun and intervening air have been combined.
/** Needs `tick`. */
export const chartShift = `
// Gradient noise that steps by the golden ratio from frame to frame.
float chartShift(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+tick*.61803399);}
`
/** The clouds in one direction, lit by the hour and the haze of the place. */
export const cloudBank = `
uniform vec4 opticalColumn,cloudDeck;
uniform vec2 cloudOrigin;
uniform vec3 groundHaze;
// How far away the clouds of the last look are on average, km.
float bankAway;
${cloudExposure}
vec4 columnAt(vec3 d,float shift,float altitude){
  float cloud=sat(climate.x),rain=sat(climate.y);
  float day=smoothstep(-.14,.15,sun.y);
  float dusk=exp(-abs(sun.y+.031)*14.)*smoothstep(-.16,-.04,sun.y);
  float wet=sat(.67*cloud*cloud+.66*rain);
  vec3 sunlight=vec3(1.12,1.11,1.14)*exp(-rayleigh*cloudDeck.z-cloudDeck.w);
  vec3 warm=vec3(1.,.233,.062)*dusk;
  vec3 beam=(sunlight*day+warm*.92);
  vec3 above=mix(vec3(.0034,.0048,.0085),mix(vec3(.21,.3,.43),vec3(.2,.215,.235),wet),day)+warm*.12;
  vec3 below=groundHaze*groundHaze*.13*day;
  vec3 still=vec3(cloudOrigin.x,altitude,cloudOrigin.y);
  vec4 bank=allClouds(still-advection,still,d,1e3,shift,beam,above,below,sun,rain,max(.3,climate.z),bankAway);
  return cloudTop(bank,altitude,cloudDeck.x+cloudDeck.y,sun.y,rain);
}
vec4 bankAt(vec3 d,float shift){return columnAt(d,shift,height*.001);}
${bankShift}
`
/** Ice high up, in strands that fall and trail behind the wind. */
export const iceLight = `
// Four strata, in kilometres. The overlay clips this same column.
const float iceFrom=8.8,iceStep=.35,iceTop=iceFrom+4.*iceStep;
// Light of the ice, by the height of the sun.
vec3 iceLight(float up){return vec3(.724,.812,.929)*smoothstep(-.14,.15,up)+vec3(.25,.058,.016)*exp(-abs(up+.031)*14.)*smoothstep(-.16,-.04,up);}
`
export const highIce = `
${iceLight}
uniform float cloudHigh;
float iceOver(vec3 d,float shift){
  float altitude=height*.001,e=d.y,cloud=sat(climate.x),rain=sat(climate.y);
  if(cloudHigh==0.||altitude>44.||rain>=1.&&altitude<8.)return 0.;
  // The horizon fade is zero for a downward look below 4 km. Above
  // the last strand every upward sample lies behind the observer.
  if(altitude<=4.&&e<=0.||altitude>=iceTop&&e>=0.)return 0.;
  // Nothing of it shows through the ground.
  if(altitude<8.&&e<0.&&e*e*planetKm>2.*altitude)return 0.;
  vec2 from=cloudOrigin-advection.xz*1.37;
  // Every strand bends the same way through its whole height.
  float middle=9.4-altitude,flat_=e*e+2.*middle/planetKm;
  float away=flat_>0.?2.*abs(middle)/(abs(e)+sqrt(flat_)):60.;
  float warp=1.36*fbm((from+d.xz*min(away,190.))*vec2(.092,.292)*2.8),all=0.;
  for(int i=0;i<4;i++){
    float H=iceFrom+iceStep*(float(i)+shift),rise=H-altitude,bent=e*e+2.*rise/planetKm;
    if(bent<=0.||rise<0.&&e>=0.)continue;
    // Where the ray meets this height, over a round planet.
    float t=2.*abs(rise)/max(1e-4,(rise>0.?e:-e)+sqrt(bent));
    // What the lens is in stays soft in front of it. Far below, the ice of the
    // whole planet takes over.
    float near=smoothstep(.05,1.6,t)*(rise>0.?1.-smoothstep(45.,190.,t):1.-smoothstep(40.,60.,t));
    if(near<=0.)continue;
    // Falling ice lags behind its source, more the lower it is.
    float drop=iceTop-H;
    vec2 q=(from+d.xz*t+vec2(-1.5,1.05)*drop*drop)*vec2(.092,.292)+warp;
    float strands=fbm(q);
    // The weather may say how much ice there is up high. Else it goes with the clouds.
    all+=near*(cloudHigh<0.?smoothstep(.48,.815,strands)*(.143+.46*cloud)*(1.-rain):smoothstep(.72-.34*cloudHigh,1.05-.32*cloudHigh,strands)*.62*sqrt(cloudHigh));
  }
  // Near the ground the haze at the horizon hides it.
  return .25*all*mix(1.-exp(-5.*max(0.,e)),1.,smoothstep(4.,9.,altitude));
}
// The low clouds with the ice behind them, or in front as seen from above.
// \`much\` is what the ice covers of the whole.
vec4 withIce(vec4 low,vec3 d,float shift,out float much){
  float ice=iceOver(d,shift);
  much=d.y>0.?ice*low.a:ice;
  return vec4(low.rgb*(d.y>0.?1.:1.-ice)+iceLight(sun.y)*much,low.a*(1.-ice));
}
`
export const approach = `
#ifndef WEBGL2
uniform vec4 opticalColumn;
uniform vec4 cloudDeck;
uniform vec2 cloudOrigin;
uniform vec3 groundHaze;
#else
// Clouds are drawn beforehand and found again by direction.
uniform sampler2D cloudPicture;
uniform mat4 cloudView;
uniform float cloudDrawn;
uniform float cloudReady;
#endif

// Single scattering in two exponential layers, with the light evaluated
// higher up for molecular scattering than for the aerosol near the camera.
vec3 clearAir(float e,float cosine,vec3 tint){
  float c=clamp(cosine,-1.,1.);
  float molecular=.0596831*(1.+c*c);
  const float g=.81;
  float mie=.0795775*(1.-g*g)*pow(1.+g*g-2.*g*c,-1.5);
  float forward=.000024*pow(.0023+1.905*(1.-c),-1.5);
  vec3 air=rayleigh*opticalColumn.x*inversesqrt(e*e+8./planetKm);
  float mist=opticalColumn.y*inversesqrt(e*e+1.24/planetKm);
  vec3 extinction=air+mist;
  vec3 direct=exp(-rayleigh*opticalColumn.z*.56-opticalColumn.w*.17);
  vec3 nearBeam=exp(-rayleigh*opticalColumn.z*.91-opticalColumn.w*.61);
  vec3 sky=air*molecular*(direct+vec3(.012,.054,.132));
  sky+=mist*(.093*mie+forward+.008)*tint*(nearBeam+.122);
  return (1.-exp(-extinction))*sky*18.6/max(vec3(.0001),extinction);
}

// The clouds of the low sky in one direction, and what passes them.
vec4 lowClouds(vec3 d,float angle){
  vec4 bank=vec4(0.,0.,0.,1.);
#ifdef WEBGL2
  vec4 there=cloudView*vec4(d,0.);
  vec2 seat=there.xy/max(1e-5,there.w);
  // The disc of the sun is far brighter than a cloud, so it wants the exact gap.
  if(cloudDrawn>.5&&there.w>0.&&max(abs(seat.x),abs(seat.y))<1.&&angle>.0055){
    // Four soft looks spread over the noise that the marching leaves in edges.
    vec2 spot=seat*.5+.5,rim=.5/vec2(textureSize(cloudPicture,0));
    bank=.25*(textureLod(cloudPicture,spot+rim,0.)+textureLod(cloudPicture,spot-rim,0.)
      +textureLod(cloudPicture,spot+rim*vec2(1.,-1.),0.)+textureLod(cloudPicture,spot+rim*vec2(-1.,1.),0.));
  }
  else{
    float shift=cloudShift(),much;
    bank=withIce(bankAt(d,shift),d,shift,much);
    bank=mix(vec4(0.,0.,0.,1.),bank,cloudReady);
  }
#else
  float much;
  bank=withIce(bank,d,.5,much);
#endif
  return bank;
}
// Above the weather they stay with the ship, and give way to the clouds of the
// whole planet on the way up.
float lowShare(){return theme>.5&&mode<.5&&cloudSteps>0.?1.-smoothstep(28.,44.,height*.001):0.;}

// The sky reaches below eye level, down to where the planet curves away.
bool underHaze(float e,float km){
  return e<=-sqrt(2.*max(0.,km)/planetKm)&&km<=cloudDeck.x;
}
vec3 approach(vec3 d,float angle,float pixel,vec4 bank){
  bool arid=theme>1.5&&theme<2.5||theme>5.5&&theme<6.5;
  bool badlands=theme>5.5&&theme<6.5;
  bool marsh=theme>6.5;
  float cloud=sat(climate.x);
  float rain=sat(climate.y);
  float range=max(.3,climate.z);
  float e=d.y;
  if(underHaze(e,height*.001))return groundHaze;
  float day=smoothstep(-.14,.15,sun.y);
  float dusk=exp(-abs(sun.y+.031)*14.)*smoothstep(-.16,-.04,sun.y);
  float wet=sat(.67*cloud*cloud+.66*rain);
  float mu=dot(d,sun);
  vec3 haze=groundHaze*groundHaze;
  vec3 tint=arid?vec3(1.12,.69,.375):vec3(1.,.976,.917);
  float sunward=exp(-angle*2.);
  vec3 source=exp(-rayleigh*opticalColumn.z-opticalColumn.w);
  vec3 warm=vec3(1.,.233,.062)*dusk;
  float skyward=max(.0,e);
  vec3 ambient=vec3(.066,.107,.179)+.24*haze;

  vec3 sky=vec3(0.);
  if(day>0.){
    sky=mix(clearAir(skyward,mu,tint),ambient,.59*wet)*day;
    sky+=warm*exp(-skyward*5.)*(.12+sunward*.68);
  }
  if(day<1.&&e>.04&&bank.a>.018){
    vec3 stars=cosmos(d,pixel);
    sky+=(1.-day)*.47*stars*stars*smoothstep(.04,.21,e);
  }
  sky+=(1.-day)*vec3(.00033,.00081,.00265);
  // By day the air in front outshines all but its brightest parts.
  vec4 moonlit=e>-.02?moonLook(d,sun,pixel):vec4(0.);
  if(moonlit.a>=.0001){
    // The beam in .zw follows the Sun. After sunset it grazes the
    // horizon even when the Moon is directly overhead. Project the
    // vertical air and aerosol columns along the lunar sightline.
    float mu2=skyward*skyward;
    vec3 moonThrough=exp(-rayleigh*opticalColumn.x*inversesqrt(mu2+8./planetKm)
                          -opticalColumn.y*inversesqrt(mu2+1.24/planetKm));
    sky=sky*(day+(1.-day)*(1.-moonlit.a))+moonlit.rgb*moonThrough*(1.-wet)*mix(1.,.42,day);
  }
  float veil=0.;
  // An even sheet of ice needles whitens the sky, bends light into a ring around
  // the sun at 22 degrees and leaves the sun a pale blot.
  float ice=cloudKind.z*smoothstep(-.01,.12,e);
  if(ice>.004){
    float ring=angle*57.2958-21.8;
    vec3 offset=vec3(ring,ring-.35,ring-.8)/vec3(.55,.6,.9);
    vec3 bow=exp(-offset*offset)+.35*exp(-max(0.,ring)*.22)*step(0.,ring);
    float thick=ice*(.75+.5*fbm((cloudOrigin-advection.xz*1.37)*.03+d.xz/(e+.12)*.35))*mix(1.5,.8,smoothstep(0.,.5,e));
    vec3 milk=(vec3(.62,.7,.8)+1.1*exp(-angle*7.)+.22*exp(-angle*2.)+.2*bow*smoothstep(-.02,.1,sun.y))*day+warm*.4;
    sky=mix(sky,milk,sat(.62*thick));
    veil=1.-(1.-veil)*(1.-.72*sat(thick));
  }
  // Solar angular radius at 1 AU. The cone footprint only softens the edge.
  float edge=max(.00025,.55*pixel);
  float disc=1.-smoothstep(.00465-edge,.00465+edge,angle);
  // Far clouds pale into the air, but the sun never shows in front of one.
  sky+=disc*cloudGap*cloudGap*source*54.*smoothstep(-.005,.02,sun.y)*(1.-.97*wet)*(1.-veil);
  float gradient=1.-exp(-skyward*mix(3.1,7.55,smoothstep(1.,25.,range)));
  sky=mix(haze,sky,gradient);
  return sqrt(max(vec3(0.),bank.rgb+sky*bank.a));
}
`
