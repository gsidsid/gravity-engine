/** Colours by climate: low and high rock, scree, two soils, two turfs. Rock
 * sends back as much light as dry, weathered stone does: granite, gneiss and
 * slate 10 to 30 %, sandstone and red clay beds up to 50 % and more. */
export const palette = `
#if defined(BADLANDS)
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
// The forward materials mix their albedos in display space. Granite, slate
// and scree are authored as linear reflectances, unlike sand and red clay.
// Use the same conversion on both sides of the loose stone / cliff boundary.
vec3 stoneColor(vec3 tone){
#if defined(FORWARD_DAYLIGHT) && !defined(BADLANDS) && !defined(DESERT)
  return sqrt(max(tone,vec3(0.)));
#else
  return tone;
#endif
}
// Loose rock came off the rock of the place. It keeps its light and dark and
// a part of its own hue, or it looks strewn over a land that isn't its own.
// Wind carries sand far, so on sand the stones may be of another rock.
vec3 belong(vec3 tone){
  float light=dot(tone,vec3(.3,.59,.11));
  vec3 here=mix(rockLow,rockHigh,.2+.8*smoothstep(.08,.5,light));
  return mix(tone,stoneColor(here),kin)*COAT;
}
`
