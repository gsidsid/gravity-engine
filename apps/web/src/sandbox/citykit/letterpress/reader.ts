// The label over a service hatch stays on. A two-state light box switches
// both its bulletin and its indicator on the same frame. The trade mark,
// on the left, stays on a separate constant-current circuit.
export const counterPrint = /* wgsl */ `
fn counterPrint(sheet: vec2f, plate: vec4f, row: f32, phase: f32, seconds: f32, span: f32, night: f32) -> vec3f {
  let side = step(1860.,sheet.x);
  var cover = vec2f(clamp((plate.r-.0706)*1.129,0.,1.),plate.a);
  if (span<1.04) {
    // Two close impressions in otherwise empty calibration gutters.
    // Level zero only. A derivative through either fold is meaningless.
    let lower = step(230.,sheet.y);
    var fold = vec2f(1860.,249.-35.*lower)+2.*(sheet-vec2f(1764.+190.*side,230.));
    fold.y+=((row+4.+4.*lower)%12.)*256.;
    let tap = textureSampleLevel(cityPosters,cityPostersSampler,fold/stockSize,0.);
    let nearInk = mix(tap.rg,tap.ba,side);
    cover=mix(nearInk,cover,smoothstep(.48,1.04,span));
  }
  let alternate = side*step(.5,impression(reel(row,seconds,phase)));
  let ink = mix(cover.x,cover.y,alternate);
  let dye = signInk(row);
  // Pale phosphor and a separate anodised diffuser for the steam pictogram.
  // Tone down the white core at night so the small counters stay open.
  let emblem = 1.-step(1719.,sheet.x);
  let paper = mix(vec3f(1.,.939,.816),vec3f(.654,.847,.819),emblem);
  let bleed = (.59-.29*smoothstep(.67,2.6,span));
  let lamp = mix(paper,dye,bleed*(1.-.78*ink));
  return vec3f(.0042,.0074,.009)+dye*.004+lamp*ink*mix(1.31,.83,night);
}
`
