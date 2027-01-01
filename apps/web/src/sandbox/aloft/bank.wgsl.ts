// The same noise volume supplies the local deck and the finer weather
// on the planet. Lengths are kilometres in the planet's rotating frame.
export const bankDensity = /* wgsl */ `
const FOOT = 1.;
const CREST = 5.;
const turnA = mat3x3f(2.,2.,-1.,-1.,2.,2.,2.,-1.,2.)*(1./3.);
const turnB = mat3x3f(2.,3.,6.,3.,-6.,2.,6.,2.,-3.)*(1./7.);
struct Weather { cover: f32, heaped: f32, ice: f32, bend: vec3f }
fn grown(g: vec3f, period: f32, seen: f32) -> vec4f {
  let lod = max(0.,log2(max(1e-6,seen*128./period)));
  return textureSampleLevel(cloudBase,cloudBaseSampler,g/period,lod);
}
fn even(n: vec4f) -> vec4f { return (n-vec4f(.59,.479,.45,.496))*vec4f(10.2,10.2,10.2,11.); }

// Signed distance to the rim in standard deviations, and the crown height.
fn bankOver(g: vec3f, w: Weather, seen: f32) -> vec2f {
  let q = g+w.bend;
  let a = even(grown(turnA*q,210.,seen));
  let gap = clamp(1.-w.cover,.002,.998);
  let gate = 4.91*(pow(gap,.14)-pow(1.-gap,.14));
  let broad = mix(.62*a.a+.36*a.r,.42*a.a+.2*a.r,w.heaped);
  var inside = broad-gate;
  if (inside < -2.6) { return vec2f(inside,FOOT); }
  let m = even(grown(turnB*q+17.,67.,seen));
  inside+=mix(.4*m.a+.25*m.r,.45*m.r,w.heaped);
  if (inside < -2.2) { return vec2f(inside,FOOT); }
  let b = even(grown(turnB*(turnA*q)+(a.arg+m.gar)*.35+9.,26.,seen));
  inside+=mix(.3*b.r,.5*b.r+.25*b.g,w.heaped);
  let e = even(grown(turnA*(turnB*g)+b.rgb*.12,8.3,seen));
  inside+=mix(.14*e.r,.4*e.r+.2*e.g,w.heaped);
  let dome = sqrt(saturate(inside*.3));
  let tower = smoothstep(.9,2.1,broad+.3*m.r-gate*.5)*w.heaped*w.cover;
  let tuft = .2+(.5+.4*w.cover)*dome+(.16*b.r+.1*e.r)*dome*(1.-.6*tower)+2.*tower*dome;
  var top = FOOT+mix(.3+.4*dome+.05*b.r,tuft,w.heaped);
  let fine = 1.-smoothstep(.08,.3,seen);
  if (fine>0.) {
    let f = even(grown(g+b.rgb*.06,2.9,seen));
    inside += fine*mix(.1,.3,w.heaped)*f.r;
    top += fine*dome*mix(.03,.09,w.heaped)*f.r;
  }
  return vec2f(inside,top);
}
fn filled(inside: f32, heaped: f32, seen: f32) -> f32 {
  let lost = smoothstep(1.,14.,seen);
  let rim = mix(1.5,.8,heaped)+1.1*lost;
  return smoothstep(-rim*mix(.4,1.,lost),rim,inside)*mix(.12,1.,smoothstep(-.4,2.2,inside));
}
fn waterAt(g: vec3f, z: f32, w: Weather, seen: f32, blunt: f32) -> f32 {
  if (z>CREST || z<FOOT-.15-.5*blunt) { return 0.; }
  // even().r <= (1-.59)*10.2. Bound the tallest sheet and tower,
  // include their fine heads, the soft rim and 10 m for rounding.
  let red = 4.2;
  let heads = (.16+.1)*red;
  let sheetHeight = .7+.05*red;
  let tower = .7+.4*w.cover+heads+(2.-.6*heads)*w.heaped*w.cover;
  let fine = 1.-smoothstep(.08,.3,seen);
  let cap = mix(sheetHeight,tower,w.heaped)+fine*mix(.03,.09,w.heaped)*red;
  if (z>FOOT+cap+.13+.4*blunt) { return 0.; }
  let bank = bankOver(g,w,seen);
  let lid = 1.-smoothstep(bank.y-.25-blunt,bank.y+.12+.4*blunt,z);
  return filled(bank.x,w.heaped,seen)*lid*smoothstep(FOOT-.15-.5*blunt,FOOT+.1+.3*blunt,z);
}
`
