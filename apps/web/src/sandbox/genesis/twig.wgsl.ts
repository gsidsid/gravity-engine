// A close shrub uses individual leaves where they are resolved and
// the coverage of a bunch where several leaves fall on one pixel.
export const bladeShape = /* wgsl */ `
fn bladeHalf(u: f32, side: f32, cut: vec4f, r: vec4f) -> f32 {
  if (u <= 0. || u >= 1.) { return 0.; }
  let x = select((1. - u)/(1. - cut.w),u/cut.w,u < cut.w);
  var h = pow(1. - (1. - x)*(1. - x),select(.6 + .35*r.y,.5 + .25*r.x,u < cut.w));
  h *= 1. + .05*sin(u*(34. + 14.*r.z) + 6.*r.w) + .07*sin(u*9. + side*3.14);
  if (cut.y > 1.) {
    let p = u*cut.y + .25*(r.z - .5) + .08*side*(r.w - .5);
    h *= 1. - cut.z*pow(.5 + .5*cos(6.283185*p),1.4)*smoothstep(0.,.12,u)*(1. - smoothstep(.86,1.,u));
  }
  return cut.x*(.9 + .2*r.y)*h;
}

`

export const twigDetail = bladeShape + /* wgsl */ `
fn leavesOn(a: f32, c: f32, extent: f32, key: u32, count: f32, broad: bool, foot: f32, leaf: Leaf) -> Leaf {
  let size = 1./count;
  if (a < -.3*size || a > extent + size || abs(c) > 1.25*size) { return leaf; }
  let cut = fragmentInputs.cut;
  let lean = select(.78,.95,broad);
  let slim = select(1.,clamp(cut.x/.46,.22,1.25),broad);
  let per = select(8.*count,1.25*count*clamp(1./slim,1.,2.6),broad);
  let ac = abs(c);
  let blur = smoothstep(.45,1.4,foot*per);
  var best = leaf;
  if (blur < 1.) {
    let start = floor((a - ac/tan(lean))*per);
    let spread = select(0,1,broad);
    for (var m = -spread; m <= spread; m++) {
      let j = start + f32(m);
      let slot = u32(i32(j)*2 + select(4096,4097,c > 0.));
      let r = fate(key,slot);
      let base = (j + .5 + select(0.,.7*(r.x - .5),broad))/per;
      if (base < 0. || base > extent) { continue; }
      let angle = lean*(1.12 - .4*base/extent) + select(.24,.7,broad)*(r.y - .5);
      let l = size*select(.72 + .5*r.z,.7 + .55*r.z,broad);
      let o = vec2f(a - base,ac);
      let d = vec2f(cos(angle),sin(angle));
      var u = dot(o,d)/l;
      let w = (o.x*d.y - o.y*d.x)/l;
      if (broad) {
        let stalk = .16 + .1*r.x;
        if (u > 0. && u < stalk && abs(w) < .014) {
          best.tone = .45; best.share = .35; best.cover = 1.; continue;
        }
        u = (u - stalk)/(1. - stalk);
        if (u <= 0. || u >= 1.) { continue; }
        let width = bladeHalf(u,select(fract(r.w*7.31),r.w,w > 0.),cut,r);
        if (abs(w) > width) { continue; }
        let q = fate(key ^ 0x51u,slot);
        if (q.x > .88 && length(vec2f(u - .25 - .5*q.y,w - .3*(q.z - .5)*width)) < .06 + .06*q.w) { continue; }
        let rib = 1. - smoothstep(0.,.035,abs(w));
        let vein = .5 + .5*cos((u - abs(w)*.75)*52.);
        best.tone = .44 + .24*q.y + .13*rib + .05*vein*(1. - foot*count*6.);
        best.hue = mix(vec3f(1.),vec3f(1.32,1.08,.62),smoothstep(.62,1.,q.z)*.8)*(.86 + .28*q.w);
        best.normal = vec3f(q.y - .5,.35*(q.w - .5) + .5*sign(w)*.25,q.z - .5);
      } else {
        if (u <= 0. || u >= 1. || abs(w) >= .036*(1.12 - u)) { continue; }
        best.tone = .38 + .34*r.w + .2*u;
        best.normal = .7*(r.yzw - .5);
      }
      best.share = 1.;
      best.cover = 1.;
    }
  }
  if (blur > 0.) {
    let r = fate(key,77u);
    let rag = .16*sin(a*count*2.7 + 6.*r.y) + .1*sin(a*count*6.1 + 6.*r.z + c*count*2.);
    var cover = (1. - smoothstep(.7,.9,ac*count/select(.72,.95,broad) + rag))*smoothstep(-.1*size,.1*size,a)
      *(1. - smoothstep(extent + .2*size,extent + .5*size,a));
    var tone = .5 + .24*(r.x - .5) + .5*rag;
    if (broad) {
      let col = floor(a*per*.4);
      let row = floor(c*count*2.2 + fract(.5*col));
      let seen = 1. - smoothstep(.5,1.1,foot*max(per*.4,count*2.2));
      let q = fate(key ^ 0x2Fu,u32(i32(col)*61 + i32(row) + 9000));
      cover *= mix(1.,step(q.x,mix(.62,.86,slim)),seen);
      tone += .22*(q.y - .5)*seen;
    }
    if (cover*blur > best.cover) {
      best.tone = tone; best.share = 1.; best.cover = max(best.cover*(1. - blur),cover*blur);
    }
  }
  return best;
}

fn spray(uv: vec2f, key: u32, n: vec3f, dx: vec2f, dy: vec2f) -> Leaf {
  let count = max(2.,fragmentInputs.organ.y*1023.98);
  let width = fragmentInputs.organ.z*8.;
  let broad = fragmentInputs.kind.z > .5;
  let r = fate(key,1u);
  var p = vec2f((uv.x - .5)*width,uv.y);
  p.x += .035*sin(uv.y*(4. + 3.*r.x) + 6.28*r.y)*uv.y;
  var foot = max(length(dx),length(dy));
  var lean = 1.f;
  if (broad) {
    let area = abs(dx.x*dy.y - dx.y*dy.x);
    let sum = dot(dx,dx) + dot(dy,dy);
    lean = 2.*area/max(1e-12,sum + sqrt(max(0.,sum*sum - 4.*area*area)));
    foot = min(foot,1.6*sqrt(area));
  }
  let stems = select(8. + floor(5.*r.z),5. + floor(3.*r.z),broad);
  let angle = select(.92,.85,broad);
  var best = leavesOn(p.y,p.x,.97,key,count,broad,foot,Leaf(vec3f(0.),vec3f(1.),vec2f(0.),0.,0.,0.,0.));
  if (abs(p.x) < max(.35*foot,.007*(1.1 - p.y)) && p.y < .97) {
    best.tone = .42; best.share = .12; best.cover = 1.;
  }
  let x = abs(p.x);
  let first = floor((p.y - x/tan(angle))*stems);
  for (var k = -1; k <= 1; k++) {
    let i = first + f32(k);
    if (i < 0. || i >= stems) { continue; }
    let slot = u32(i)*2u + select(0u,1u,p.x > 0.);
    let h = fate(key,slot + 16u);
    if (h.w < .07) { continue; }
    let y = (i + .15 + .7*h.x)/stems;
    let turn = angle*(1.15 - .35*y) + .35*(h.y - .5);
    let l = .47*width/sin(angle)*pow(1. - y,.55)*smoothstep(-.25,.3,y)*(.62 + .5*h.z);
    let o = vec2f(p.y - y,x);
    let d = vec2f(cos(turn),sin(turn));
    let a = dot(o,d);
    var c = o.x*d.y - o.y*d.x;
    c += .05*l*sin(a/l*3. + 6.*h.w);
    if (a > 0. && a < l && abs(c) < max(.3*foot,.004*(1. - a/l) + .0012)) {
      best.tone = .4; best.share = .2; best.cover = 1.;
    }
    best = leavesOn(a,c,l,key + (slot + 1u)*7919u,count,broad,foot,best);
  }
  best.cover *= smoothstep(.13,.22,lean);
  let bulge = fragmentInputs.bulge;
  best.normal = normalize(bulge + .45*n*sign(dot(n,bulge) + .001)) + .62*best.normal*best.share;
  return best;
}
`
