/** Surface response of an entire spray, shared by trees, ferns and grass. */
export const leafLight = /* wgsl */ `
// Diffuse transmission through two layers of pigment turns green towards
// yellow. A dead leaf transmits a weaker, browner light.
fn leafThin(body: vec3f) -> vec3f {
  return mix(vec3f(.58,.52,.36),vec3f(.89,1.04,.36),smoothstep(.85,1.15,body.g/max(body.r,.0001)));
}
fn leafDeep(body: vec3f) -> vec3f {
  let thin = leafThin(body);
  let both = body*(1.+thin);
  return both*mix(vec3f(dot(both,vec3f(.3,.5,.2))),both,.5)*.5*.3183;
}
fn leafSun(n: vec3f, v: vec3f, l: vec3f, body: vec3f, rough: f32) -> vec3f {
  let thin = leafThin(body);
  let cosine = dot(n,l);
  let front = max(0.,cosine);
  let toward = max(0.,-dot(v,l));
  let h = normalize(v+l+.0001*n);
  let nh = max(0.,dot(n,h));
  let vh = saturate(dot(v,h));
  let a = max(.2,rough*rough);
  let dd = nh*nh*(a*a-1.)+1.;
  let gap = 1.-vh;
  let f = .04+.3*gap*gap*gap*gap*gap;
  // Waxy leaves give a broad white shine. A whole spray never flashes.
  let shine = min(a*a/(3.14159*dd*dd)*.25,.9)*f*.15*min(1.,front*4.);
  return body*.3183*front*(1.-f)+shine*front
    +body*thin*.3183*max(0.,-cosine)*(1.+1.1*toward*toward*toward*toward);
}
`
