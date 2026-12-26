/** Colours by climate: low and high rock, scree, two soils, two turfs. Rock
 * sends back as much light as dry, weathered stone does: granite, gneiss and
 * slate 10 to 30 %, sandstone and red clay beds up to 50 % and more. */
export const palette = `
#ifdef GLOBE
// One planet has every climate, so its colours follow what the ground is made
// of: iron from grey to rust red, and pale from basalt and peat to salt.
vec3 rockLow=vec3(.17,.13,.1),rockHigh=vec3(.46,.38,.29),screeTint=vec3(.4,.33,.25);
vec3 soilLow=vec3(.36,.27,.17),soilHigh=vec3(.58,.47,.31),turfLow=vec3(.32,.3,.16),turfHigh=vec3(.54,.47,.27);
float kin=.45;vec3 coat=vec3(1.);
#define COAT coat
void settle(vec4 made,float arid){
  float iron=pow(clamp(made.x,0.,1.),.6),pale=made.y;
  vec3 hue=mix(vec3(1.02,1.,.95),vec3(1.4,.92,.6),iron);
  rockHigh=hue*(.09+.75*pale);rockLow=rockHigh*(.26+.2*pale);screeTint=rockHigh*.87;
  soilHigh=mix(vec3(1.07,1.,.84),vec3(1.46,.88,.46),iron)*(.03+1.08*pale);
  soilLow=soilHigh*mix(.55,.72,smoothstep(.3,.65,pale));
  kin=mix(.65,.25,iron);
  // Stones that lie bare in a desert for ages get a dark coat of varnish.
  coat=mix(vec3(1.),vec3(.78,.71,.65),arid);
}
#elif defined(BADLANDS)
const vec3 rockLow=vec3(.33,.165,.105),rockHigh=vec3(.735,.5,.345),screeTint=vec3(.53,.335,.225);
const vec3 soilLow=vec3(.44,.235,.15),soilHigh=vec3(.71,.51,.33),turfLow=vec3(.27,.245,.13),turfHigh=vec3(.5,.42,.235);
const float kin=.25;
#elif defined(DESERT)
const vec3 rockLow=vec3(.34,.21,.135),rockHigh=vec3(.7,.545,.385),screeTint=vec3(.61,.45,.29);
const vec3 soilLow=vec3(.66,.44,.25),soilHigh=vec3(.87,.685,.44),turfLow=vec3(.33,.3,.16),turfHigh=vec3(.55,.48,.28);
const float kin=.25;
// Stones that lie bare in a desert for ages get a dark coat of varnish.
#define COAT vec3(.78,.71,.65)
#elif defined(GLACIAL)
const vec3 rockLow=vec3(.085,.094,.105),rockHigh=vec3(.27,.285,.3),screeTint=vec3(.25,.265,.28);
const vec3 soilLow=vec3(.27,.29,.3),soilHigh=vec3(.47,.49,.49),turfLow=vec3(.2,.235,.17),turfHigh=vec3(.4,.4,.29);
const float kin=.65;
#else
const vec3 rockLow=vec3(.095,.091,.086),rockHigh=vec3(.3,.288,.268),screeTint=vec3(.27,.258,.238);
const vec3 soilLow=vec3(.25,.2,.14),soilHigh=vec3(.44,.375,.26),turfLow=vec3(.105,.165,.07),turfHigh=vec3(.36,.36,.17);
const float kin=.65;
#endif
#ifndef COAT
#define COAT vec3(1.)
#endif
// Loose rock came off the rock of the place. It keeps its light and dark and
// a part of its own hue, or it looks strewn over a land that isn't its own.
// Wind carries sand far, so on sand the stones may be of another rock.
vec3 belong(vec3 tone){
  float light=dot(tone,vec3(.3,.59,.11));
  vec3 here=mix(rockLow,rockHigh,.2+.8*smoothstep(.08,.5,light));
  return mix(tone,here,kin)*COAT;
}
`
