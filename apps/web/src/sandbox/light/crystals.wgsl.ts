/** Periodic slope, height and sparkle. Octave weights come from the
 * fresh-snow scan in recipes.ts. The grain tile is sampled at two scales. */
export const grainShader = /* wgsl */ `
varying vUV: vec2f;
fn h2(point: vec2i, n: i32, seed: u32) -> f32 {
  let p = ((point%n)+n)%n;
  let v = vec2u(p)*vec2u(1597334677u,3812015801u);
  let q = (v.x^v.y^(seed*2654435769u))*1597334677u;
  return f32(q>>8u)/16777216.;
}
fn dir(c: vec2i, n: i32, seed: u32) -> vec2f {
  let a = 6.2831853*h2(c,n,seed);
  return vec2f(cos(a),sin(a));
}
fn val(u: vec2f, n: i32, seed: u32) -> f32 {
  let p = u*f32(n);
  let f = fract(p);
  let w = f*f*f*(f*(f*6.-15.)+10.);
  let c = vec2i(floor(p));
  let a = dot(dir(c,n,seed),f);
  let b = dot(dir(c+vec2i(1,0),n,seed),f-vec2f(1.,0.));
  let d = dot(dir(c+vec2i(0,1),n,seed),f-vec2f(0.,1.));
  let e = dot(dir(c+vec2i(1),n,seed),f-1.);
  return .5+.78*mix(mix(a,b,w.x),mix(d,e,w.x),w.y);
}
fn height(u: vec2f) -> f32 {
  return val(u,4,1u)*.14+val(u,8,2u)*.15+val(u,16,3u)*.17+val(u,32,4u)*.16+
    val(u,64,5u)*.15+val(u,128,6u)*.13+val(u,256,7u)*.10;
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let e = vec2f(1./512.,0.);
  let p = input.vUV;
  let c = height(p);
  let g = vec2f(height(p+e.xy)-height(p-e.xy),height(p+e.yx)-height(p-e.yx))*7.;
  fragmentOutputs.color = vec4f(saturate(g*.5+.5),saturate((c-.5)*1.9+.5),h2(vec2i(input.position.xy)/2,256,9u));
}
`

/** Crystals grow on cold paint. The centre and both slope samples share
 * hashes, directions and lengths. Include the extra row or column when a
 * neighbouring tap crosses a lattice boundary. */
export const frostShader = /* wgsl */ `
varying vUV: vec2f;
fn h4(point: vec2i, n: i32, seed: u32) -> vec4f {
  let p = ((point%n)+n)%n;
  let hash = u32(p.x+p.y*n)+seed*7919u;
  var v = hash*vec4u(1597334677u,3812015801u,2798796415u,1979697957u);
  v = (v^(v>>vec4u(15)))*2246822519u;
  v = (v^(v>>vec4u(13)))*3266489917u;
  v ^= v>>vec4u(16);
  return vec4f(v>>vec4u(8))/16777216.;
}
fn needles(uv: vec2f, n: i32, seed: u32, late: f32, prior: vec4f) -> vec4f {
  let p = uv*f32(n);
  let q = (uv+1./1024.)*f32(n);
  let c = vec2i(floor(p));
  let next = vec2i(floor(q))-c;
  var high = prior.xyz;
  var first = prior.w;
  for (var j=-1; j<=1+next.y; j++) {
    for (var i=-1; i<=1+next.x; i++) {
      let cell = c+vec2i(i,j);
      let r = h4(cell,n,seed);
      let dx = vec3f(p.x,q.x,p.x)-f32(cell.x)-r.x;
      let dy = vec3f(p.y,p.y,q.y)-f32(cell.y)-r.y;
      let inside = vec3<bool>(i<=1 && j<=1, i>=next.x-1 && j<=1, i<=1 && j>=next.y-1);
      // The longest needle has length one and maximum half-width .135.
      if (all(dx*dx+dy*dy > vec3f(1.02))) { continue; }
      let e = h4(cell,n,seed+1u);
      for (var k=0; k<3; k++) {
        let a = 6.2831853*(r.z+f32(k)*(.23+.2*e.x));
        let len = .35+.65*fract(e.y+f32(k)*.38);
        let x = dx*cos(a)+dy*sin(a);
        let side = abs(dy*cos(a)-dx*sin(a));
        let wide = (.085+.05*e.w)*(1.-.75*x/len);
        let valid = inside & (x>=vec3f(0.)) & (x<=vec3f(len)) & (side<=wide);
        let h = (.45+.55*e.z)*(1.-.55*side/max(wide,vec3f(.0001)))*(.7+.3*x/len);
        if (valid.x && h.x>high.x) { first = min(first,late+.9*r.w+.35*x.x); }
        high = select(high,max(high,h),valid);
      }
    }
  }
  return vec4f(high,first);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.vUV;
  var f = needles(p,38,11u,.35,vec4f(0.,0.,0.,9.));
  f = needles(p,57,23u,.2,f);
  f = needles(p,96,41u,0.,f);
  f = needles(p,150,59u,0.,f);
  fragmentOutputs.color = vec4f(saturate((f.yz-f.x)*.6+.5),f.x,saturate(1.-f.w/2.4));
}
`
