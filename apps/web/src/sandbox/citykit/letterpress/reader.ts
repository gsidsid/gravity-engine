// The label over a service hatch stays on. A two-state light box switches
// both its bulletin and its indicator on the same frame. The trade mark,
// on the left, stays on a separate constant-current circuit.
export const counterGLSL=String.raw`
vec3 counterPrint(vec2 sheet,vec4 plate,float row,float phase,float seconds,float span,float night){
  float side=step(1860.,sheet.x);
  vec2 cover=vec2(clamp((plate.r-.0706)*1.129,0.,1.),plate.a);
  if(span<1.04){
    // Two close impressions in otherwise empty calibration gutters.
    // Level zero only. A derivative through either fold is meaningless.
    float lower=step(230.,sheet.y);
    vec2 fold=vec2(1860.,249.-35.*lower)+2.*(sheet-vec2(1764.+190.*side,230.));
    fold.y+=mod(row+4.+4.*lower,12.)*256.;
    vec4 tap=textureLod(cityPosters,fold/vec2(2048.,3072.),0.);
    vec2 nearInk=mix(tap.rg,tap.ba,side);
    cover=mix(nearInk,cover,smoothstep(.48,1.04,span));
  }
  float alternate=side*step(.5,impression(reel(row,seconds,phase)));
  float ink=mix(cover.x,cover.y,alternate);
  vec3 dye=signInk(row);
  // Pale phosphor and a separate anodised diffuser for the steam pictogram.
  // Tone down the white core at night so the small counters stay open.
  float emblem=1.-step(1719.,sheet.x);
  vec3 paper=mix(vec3(1.,.939,.816),vec3(.654,.847,.819),emblem);
  float bleed=(.59-.29*smoothstep(.67,2.6,span));
  vec3 lamp=mix(paper,dye,bleed*(1.-.78*ink));
  return vec3(.0042,.0074,.009)+dye*.004+lamp*ink*mix(1.31,.83,night);
}
`
