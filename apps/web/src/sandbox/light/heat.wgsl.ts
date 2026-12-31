/** The four structural temperatures are the backing, not the faces in
 * the air. Match the convective/radiative balance in environment/skin.rs
 * and sample Planck radiance at 610, 550 and 465 nm. */
export const hotSkin = /* wgsl */ `
uniform toShip: mat4x4f;
uniform skinK: vec4f;
uniform stream: vec4f;
uniform entryFilm: vec3f;
fn heated() -> bool {
  return any(uniforms.skinK > vec4f(620.)) || (uniforms.entryFilm.x > 0. && uniforms.entryFilm.y > 620.);
}

// Approximate the representative radii from skinOf, in body metres.
// A thin wing leading edge takes more flux than the broad upper skin.
fn edgeRadius(p: vec3f, n: vec3f) -> f32 {
  let aft = mix(1.5,2.5,smoothstep(-9.3,-6.5,p.x));
  let radius = mix(aft,.9,smoothstep(8.5,11.6,p.x));
  let wing = smoothstep(3.,4.5,abs(p.z)) * smoothstep(.25,.75,n.x) * (1.-smoothstep(.2,.7,abs(n.y)));
  let fin = smoothstep(3.,4.5,abs(p.z)) * smoothstep(1.7,2.6,p.y) * smoothstep(.3,.6,n.x);
  return mix(mix(radius,.12,wing),.1,fin);
}

fn skinHeat(p: vec3f, n: vec3f, grain: f32) -> f32 {
  let skin = uniforms.skinK;
  let drive = mix(skin.w,skin.z,smoothstep(-9.,-6.5,p.x));
  let cabin = mix(drive,skin.y,smoothstep(3.5,6.5,p.x));
  let k = mix(cabin,skin.x,smoothstep(8.5,11.5,p.x));
  let film = uniforms.entryFilm;
  if (film.x<=0.) { return k; }
  let c = clamp(dot(n,uniforms.stream.xyz),-1.,1.);
  let portion = .05+select(.04*c,.95*pow(max(c,0.),1.5),c>0.);
  let h = max(film.z,film.x*portion*inverseSqrt(edgeRadius(p,n)));
  // h*(recovery-T) + backing*(k-T) = radiation*(T⁴ - surroundings⁴).
  // Both the radiation-only and conduction-only roots are upper bounds.
  // Four Newton steps from the tighter one converge from above.
  const radiation = .85*5.670374419e-8;
  const backing = 5.;
  let incoming = h*film.y + backing*k + radiation*4472485000.;
  let linear = h + backing;
  var t = min(incoming/linear,sqrt(sqrt(incoming/radiation)));
  for (var i = 0; i < 4; i++) {
    let r = radiation*t*t*t;
    t -= ((r+linear)*t-incoming)/(4.*r+linear);
  }
  return t*(1.+.05*(grain-.5));
}
fn embers(t: f32) -> vec3f {
  let e = vec3f(1.,1.68,3.9)*exp(-vec3f(23587.,26160.,30942.)/max(t,300.)+23587./1350.);
  return e*min(1.,pow(max(dot(e,vec3f(.2126,.7152,.0722)),1e-9),-.36))*.75;
}
`
