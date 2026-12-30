/** Ice high up, in strands that fall and trail behind the wind. */
export const iceLight = `
// Four strata, in kilometres. The overlay clips this same column.
const float iceFrom=8.8,iceStep=.35,iceTop=iceFrom+4.*iceStep;
// Light of the ice, by the height of the sun.
vec3 iceLight(float up){return vec3(.724,.812,.929)*smoothstep(-.14,.15,up)+vec3(.25,.058,.016)*exp(-abs(up+.031)*14.)*smoothstep(-.16,-.04,up);}
`
