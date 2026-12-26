import { pavementBounds } from './layout'
const { west, east, north, south } = pavementBounds
// Authored in the site's east/south metres. The two windy climates share
// nearly the same prevailing direction. Use a wind-aligned coordinate for
// long drifts, then break the crests with shorter crosswind ripples. Fade
// the small detail explicitly when its wavelength drops below a pixel.
export const siteNoise = String.raw`
  float siteHash(vec2 p) {
    vec3 a=fract(p.xyx*.1031);
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float siteNoise(vec2 p) {
    vec2 i=floor(p), u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(siteHash(i),siteHash(i+vec2(1.,0.)),u.x),
              mix(siteHash(i+vec2(0.,1.)),siteHash(i+vec2(1.)),u.x),u.y);
  }`

/** Whether a rectangle of deck stays clear of the broken outline below. Rays
 * can't see where the shader drops a pixel, so the outer deck must stay out of
 * their way, or it hides the sky from the lower ground beside it. */
export const wholeDeck = (x: number, z: number, halfX: number, halfZ: number) =>
  Math.min(x - halfX - west, east - x - halfX, z - halfZ - north, south - z - halfZ) > 110

// The broken outline of the pavement, in metres inside it. The deck stops
// where this is zero and the ground lays its gravel from there, so both must
// ask the same function. Grain holds sweep, hump, notch and cut.
export const yardOutline = String.raw`
  float siteBand(vec2 p,float footprint){
    return mix(siteNoise(p),.5,smoothstep(.19,.83,footprint));
  }
  vec2 siteWind(vec2 p){
    return vec2(.917*p.x+.399*p.y,.917*p.y-.399*p.x);
  }
  float yardReach(vec2 p,float pixel,out vec4 grain){
    vec2 w=siteWind(p);
    float sweep=siteNoise(w*vec2(.0046,.0121));
    float hump=siteBand(w*vec2(.0183,.0707)+1.53*sweep,pixel*.0707);
    float notch=siteBand(p*.168,pixel*.168);
    float cut=siteBand(w*vec2(.137,.763)+1.761*hump,pixel*.763);
    grain=vec4(sweep,hump,notch,cut);
    vec2 mid=vec2(${(east + west) / 2}.,${(south + north) / 2}.);
    vec2 halfSize=vec2(${(east - west) / 2}.,${(south - north) / 2}.);
    vec2 border=abs(p-mid)-halfSize+292.;
    float inside=292.-(min(max(border.x,border.y),0.)+length(max(border,vec2(.0))));
    return inside-9.-74.*sweep*sweep-25.*hump-13.*notch-3.*cut;
  }`

export const deposits =
  yardOutline +
  String.raw`
  // How much of the deck lies under the gravel at its edge.
  float siteMargin=0.;
  vec3 sitePowder(vec3 direct,float crystals){
    bool frozen=portClimate==1.;
    vec3 albedo=frozen?vec3(.613,.756,.862):
      portClimate==2.?vec3(.626,.379,.193):vec3(.304,.273,.183);
    vec3 sky=frozen?vec3(.171,.228,.269):vec3(.107,.136,.159);
    return albedo*(min(vec3(1.12),direct)*.812+sky)*(.871+.258*crystals);
  }`

// Windward caps pick up snow and silt. Avoid windows and lamp panels, and
// keep handling tracks and quay lighting working through the deposit.
export const roofDeposit = String.raw`
  if(portClimate>.5){
    float pixel=length(fwidth(siteP));
    vec2 w=siteWind(siteP.xz+siteP.y*.239);
    float bank=siteNoise(w*vec2(.033,.106));
    float crust=siteBand(w*vec2(.192,.631),.631*pixel);
    float incline=smoothstep(.45,.948,localNormal.y+.198*localNormal.x);
    float cap=incline*smoothstep(.267,.693,.62*bank+.234*crust+.21*wet);
    float foot=(1.-smoothstep(.0,.15+1.17*bank+.51*crust,siteP.y))*.56;
    float cover=max(cap,foot)*(portClimate==1.?.895:.468);
    #ifdef DIFFUSE
      if(vDiffuseUV.x>.5&&vDiffuseUV.y>.875)cover=0.;
    #endif
    color.rgb=mix(color.rgb,sitePowder(diffuseBase,crust),cover);
  }`

// Serviced tracks are swept independently of the prevailing wind, so the
// banks pile up along the runway rather than across the painted threshold.
// There is a second, connecting service road beyond each runway end.
export const infield = String.raw`
  float meter=length(fwidth(p));
  float within=smoothstep(0.,3.,1050.-a.y);
  float spine=1.-smoothstep(38.6,44.1,a.x);
  float threshold=1.-smoothstep(771.,801.,a.y);
  float crossLane=abs(a.y-927.);
  float sidetrack=abs(a.x-95.);
  float taxi=min(min(abs(a.y-218.),abs(a.y-105.)),a.y);
  float westEast=(1.-smoothstep(9.,13.,taxi))*(1.-smoothstep(121.,157.,a.x));
  float bridge=1.-smoothstep(13.,17.3,crossLane);
  float loop=(1.-smoothstep(9.5,12.6,sidetrack))*within;
  float plate=1.-smoothstep(40.,47.,length(p));
  float cleared=max(plate,max(spine*threshold,max(westEast,max(bridge,loop))));
  float ridge=max(edgeFade(abs(crossLane-17.1),2.3),edgeFade(abs(sidetrack-12.8),2.1)*within);
  ridge=max(ridge,edgeFade(abs(a.x-48.5),4.6)*threshold*(1.-westEast));
  ridge=max(ridge,edgeFade(abs(a.y-804.),4.5)*spine);
  // Fresh patching along the service cut blends back into the old apron.
  if(a.y>798.||(a.x>74.&&a.y>243.)){
    float mineral=siteNoise(p*.019+siteNoise(p*.083)*.45);
    color.rgb*=1.154+.174*(mineral-.5);
    vec2 cord=crossLane<sidetrack?vec2(p.x,crossLane):vec2(p.y,sidetrack);
    float road=crossLane<sidetrack?13.:9.;
    float lane=edgeFade(cord.y,road+1.74);
    float track=edgeFade(abs(abs(cord.y-road*.48)-1.2),1.322);
    float dash=edgeFade(cord.y,.237)*step(.28,fract(cord.x/8.2));
    float line=max(dash,edgeFade(abs(cord.y-road),.278));
    float paintFade=1.-smoothstep(.16,2.12,meter);
    color.rgb*=1.-lane*(.126+.228*track);
    color.rgb+=line*vec3(.443,.328,.181)*paintFade;
    if(a.x<37.&&a.y<888.){
      float bar=abs(fract((a.y-.51*a.x)/16.5)-.5);
      color.rgb*=.862;
      color.rgb+=vec3(.314,.167,.024)*edgeFade(bar,.056)*(1.-smoothstep(1.,4.5,meter));
    }
  }`

export const access = String.raw`
  // Deck-plate trim is below 6 cm. The overlaid service lanes and high
  // apron lanes are distinct, plowed routes between the buildings.
  float raised=step(2.,siteP.y);
  float roadway=step(.06,siteP.y)*(1.-raised);
  float marked=max(roadway,step(.1,fract(siteP.y))*raised);
  float cleared=marked*.894;
  float ridge=.0;`

// Feather the underlying concrete into the exposed terrain by breaking
// the silhouette in world metres. Cover transitions from disturbed earth
// through compacted gravel into raked windrows. This is a purely optical
// treatment of the common flat grade, without a relief or collision offset.
export const yardDeposit = String.raw`
  {
    float pixel=length(fwidth(p));
    vec4 grain;
    float reach=yardReach(p,pixel,grain);
    float sweep=grain.x,hump=grain.y,notch=grain.z,cut=grain.w;
    float gritty=siteBand(p*2.365,pixel*2.365);
    float groundLevel=1.-smoothstep(.052,.084,siteP.y);
    if(groundLevel>.999&&reach<0.)discard;
    float outskirts=1.-smoothstep(-20.,185.,reach);
    float margin=(1.-smoothstep(-6.,63.,reach))*groundLevel;
    float grains=.373*cut+.342*notch+.285*gritty;
    // Gravel spills over the concrete in tongues, thinner towards the yards.
    siteMargin=groundLevel*(1.-smoothstep(-.12,.12,reach/55.-.95*grains-.1));
    float dark=1.-smoothstep(1.,7.,abs(reach-4.));
    float height=.44*sweep+.37*hump+.28*grains;
    float pack=height+.782*outskirts+ridge*.489-cleared*.476;
    bool ice=portClimate==1.;
    float sediment=smoothstep(.461,.846,pack);
    float loose=ice?.977:portClimate==2.?.686:.212;
    float coverage=max(margin*.947,loose*sediment);
    vec3 powder=sitePowder(diffuseBase,grains);
    float thaw=ice?1.:.38;
    vec3 wearColor=mix(vec3(.477,.393,.297),vec3(.372,.459,.511),thaw);
    color.rgb=mix(color.rgb,color.rgb*.65+wearColor*.281,sediment);
    powder*=.853+.22*hump+.123*gritty-.132*dark;
    color.rgb=mix(color.rgb,powder,coverage);
    color.rgb*=1.-.137*thaw*edgeFade(abs(pack-.558),.076);
  }`
