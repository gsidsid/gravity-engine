// The profile on a packed corner selects a plant organ. Evaluate its
// coordinates before any cutouts, so neighbouring fragments remain
// available for antialiasing and the normal along a vein.
export const herbDetail = /* wgsl */ `
fn blossom(uv: vec2f, key: u32, n: vec3f, foot: f32) -> Leaf {
  let p = uv*2. - 1.;
  let petals = max(3.,fragmentInputs.organ.y*1023.98);
  let disc = fragmentInputs.organ.z*8.;
  let radius = length(p);
  if (radius < disc) {
    let tone = .5 + .12*sin(radius*90.)*(1. - smoothstep(.02,.06,foot));
    return Leaf(n,fragmentInputs.middle,vec2f(0.),tone,1.,1.,0.);
  }
  let rings = select(1.,2.,petals > 12. && disc < .3);
  let s = (atan2(p.y,p.x)/6.28318 + fate(key,1u).x)*petals/rings;
  let i = floor(s);
  let u = radius/(.86 + .14*fate(key,u32(i32(i) + 40)).x);
  let w = pow(saturate(u*1.35),.7)*pow(saturate((1. - u)*3.2),.5);
  var cover = 1. - smoothstep(w - .12,w + .12,abs(s - i - .5)*2.*select(1.,.8,rings > 1.));
  if (rings > 1.) {
    let inner = pow(saturate(u*1.6),.7)*pow(saturate((.72 - u)*4.),.5);
    cover = max(cover,1. - smoothstep(inner - .1,inner + .1,abs(fract(s + .5) - .5)*2.));
  }
  if (foot*petals > 1.2) { cover = mix(cover,step(u,1.)*.75,.7); }
  return Leaf(n + .31*vec3f(p.x,0.,p.y),vec3f(.8 + .25*u),vec2f(0.),.55,cover,1.,0.);
}

fn bristle(p: vec2f, key: u32, n: vec3f, foot: f32) -> Leaf {
  let count = max(3.,fragmentInputs.organ.y*1023.98);
  let radius = length(p);
  let s = atan2(p.x,p.y)/3.14159*count + count*.5;
  let i = floor(s);
  let h = fate(key,u32(i32(i) + 40));
  let off = abs(s - i - .5 - (h.y - .5)*.6)/count*3.14159*radius;
  let extent = .45 + .55*h.x;
  if (radius > extent) { discard; }
  let width = .022*(1.05 - radius/extent);
  let shown = max(width,.5*foot);
  let cover = saturate((shown - off)/max(1e-4,.5*foot) + .5)*min(1.,width/shown + .06);
  return Leaf(n,vec3f(1.),vec2f(0.),.5 + .2*h.z,cover,1.,0.);
}

// Nodes of a jointed stem, or the cushions of spines between ribs.
fn stem(uv: vec2f, key: u32, n: vec3f, blur: vec3f) -> Leaf {
  let ribs = fragmentInputs.organ.y*1023.98;
  let marks = fragmentInputs.organ.z*256.;
  var leaf = greenStem(uv,n,blur.x);
  if (marks <= .5) { return leaf; }
  let spine = fragmentInputs.middle;
  if (spine.x < 0.) {
    if (ribs < .5) {
      let q = fract(uv.y*marks);
      leaf.tone *= 1. - .35*(1. - smoothstep(.03,.06 + blur.y,min(q,1. - q)))*(1. - smoothstep(.4,1.,blur.y));
    }
  } else {
    let y = uv.y*marks;
    let x = uv.x*max(5.,ribs) + select(.5,fract(.5*floor(y)),ribs < .5);
    let e = fract(vec2f(x,y)) - .5;
    let h = fate(key,u32(i32(floor(x))*131 + i32(floor(y)) + 7));
    let fine = 1. - smoothstep(.35,1.1,max(blur.z,blur.y));
    let radius = length(e);
    let ray = abs(fract(atan2(e.y,e.x)/6.28318*7. + h.x) - .5)*2.;
    let hit = max(1. - smoothstep(.07,.11,radius),
      (1. - smoothstep(.12,.3,(1. - ray)*radius*2.6))*(1. - smoothstep(.32,.46,radius))*.8);
    leaf.hue = mix(vec3f(1.),spine,mix(.1,hit,fine));
  }
  return leaf;
}

fn ears(uv: vec2f, key: u32, n: vec3f, x: f32, foot: f32) -> Leaf {
  let count = fragmentInputs.organ.y*1023.98;
  if (fragmentInputs.organ.z == 0. || count == 0.) {
    let p = uv*2. - 1.;
    let cover = select(1.,1. - smoothstep(.8,1.,dot(p,p)),count > 0.);
    let tone = .42 + .2*fate(u32(uv.x*37.)*97u + u32(uv.y*61.),5u).x;
    return Leaf(select(n,-n,dot(n,fragmentInputs.eye) < 0.),vec3f(1.),vec2f(0.),tone,cover,1.,0.);
  }
  let v = uv.y;
  let d = abs(x);
  let wide = (.35 + .65*smoothstep(0.,.3,v))*pow(max(0.,1. - v),.55);
  if (d >= wide) { discard; }
  var cover = 0.f;
  var tone = .5f;
  for (var j = 0; j < 2; j++) {
    let s = (v - d*select(.85,1.5,j == 1))*count + .5*f32(j);
    if (s < 0.) { continue; }
    let i = floor(s);
    let h = fate(key,u32(i)*4u + u32(j)*2u + select(300u,301u,x > 0.));
    if (d > wide*(.6 + .4*h.y)) { continue; }
    let c = s - i - .5 + (h.x - .5)*.5;
    let q = d*(9. + 4.*h.z) + h.w;
    let k = fract(q) - .5;
    let near = foot*count;
    let knot = (c - .12*(fract(floor(q)*.5)*4. - 1.))/.24;
    let husk = 1. - smoothstep(.75,1. + near*2.,length(vec2f(knot,k/.46)));
    let thread = 1. - smoothstep(.03,.05 + near*.6,abs(c));
    let hair = .28*(1. - smoothstep(.1,.5,abs(c)))*step(.45,fate(key,u32(q*7.) + u32(i)*61u + u32(j)*977u).x);
    let here = mix(max(max(husk,thread*.8),hair),.62,smoothstep(.35,1.1,near));
    if (here > cover) { cover = here; tone = .36 + .2*h.z + .12*husk + .2*hair; }
  }
  cover = max(cover,1. - smoothstep(.012,.02 + foot,d));
  let straw = fate(key,1u).y;
  let hue = mix(vec3f(.6,.44,.4),vec3f(.95,.86,.74),straw*straw);
  return Leaf(n,hue,vec2f(0.),tone,cover,1.,0.);
}

// Local coordinates along a broad blade, its main veins and cross veins.
fn across(key: u32, x: f32, v: f32) -> vec4f {
  let side = select(-1.,1.,x > 0.);
  return fate(key,u32(i32(floor(v))*2 + i32(side) + 900));
}
fn veins(uv: vec2f, key: u32, r: vec4f) -> vec4f {
  let split = fragmentInputs.cut.z;
  let part = floor(fragmentInputs.organ.y*1023.98 + .5);
  let x = select(uv.x*2. - 1.,select(uv.x,uv.x - 1.,part < 1.5),part > .5);
  let y = abs(x);
  let many = mix(11.,34.,split) + 5.*r.x;
  let v = (uv.y - .16*y*(1. + y)*(1. - split))*many + select(-.19,.19,x > 0.) + .12*sin(9.*uv.y + 6.*r.y);
  let c = fract(v) - .5;
  let h = across(key,x,v);
  let w = y*(15. + 6.*r.z) + h.y + (h.w - .5)*c + .1*sin(6.28318*c + 9.*h.x);
  return vec4f(x,uv.y,v,w);
}

// Leaf shape, weathered edges, holes and folds. All four derivatives
// arrive together so the profile can be evaluated after the depth cut.
fn broadBlade(n: vec3f, key: u32, path: vec4f, dx: vec4f, dy: vec4f, px: vec3f, py: vec3f) -> Leaf {
  let r = fate(key,3u);
  let side = select(-1.,1.,path.x > 0.);
  let x0 = abs(path.x);
  let y = path.y;
  let middle = fragmentInputs.middle;
  let split = fragmentInputs.cut.z;
  var q = (1. - y)/(1. - middle.x);
  var width = pow(max(1e-4,q*(2. - q)),middle.y);
  if (y < middle.x) {
    q = y/middle.x;
    width = pow(max(.08,q*(2. - q)),.6);
  }
  let x = min(1.,x0/max(.02,width));
  let c = fract(path.z) - .5;
  let blur = abs(dx) + abs(dy);
  let seen = 1. - smoothstep(.12,.45,blur.z);
  let h = across(key,path.x,path.z);
  let deep = select(0.,(.2 + .75*h.y)*(.45 + split),h.x < .05 + .8*split);
  var rim = 0.f;
  var cover = 1.f;
  if (deep > 0. && x > 1. - deep) {
    let tear = .03 + .3*h.w*(x - 1. + deep)/deep - abs(c - .6*(h.z - .5) - .06*sin(17.*x));
    cover *= 1. - saturate(tear/max(.02,blur.z) + .5);
    rim = smoothstep(-.14,0.,tear);
  }
  let bite = (x - 1. + .3*max(0.,sin(y*(9. + 8.*r.z) + 20.*r.x + side) - .62)*step(.55,r.w) + .03*sin(y*71. + side))*3.;
  cover *= 1. - saturate(bite/max(.02,3.*blur.x/max(.05,width)) + .5)*step(.55,r.w);
  let p = vec2f(path.x*fragmentInputs.organ.z*4.,y);
  let near = 1. - smoothstep(.01,.025,blur.y);
  if (near > 0.) {
    for (var i = 0u; i < 4u; i++) {
      let hole = fate(key,700u + i);
      if (hole.w < .5) { continue; }
      let d = p - vec2f((hole.x*1.5 - .75)*fragmentInputs.organ.z*4.,.16 + .68*hole.y);
      let a = atan2(d.y,d.x);
      let size = (.008 + .026*hole.z*hole.z)*(1. + .22*sin(a*2. + 9.*hole.x) + .16*sin(a*3. + 17.*hole.y) + .1*sin(a*7. + 31.*hole.y));
      let depth = size - length(d);
      cover *= 1. - near*saturate(depth/max(.002,blur.y) + .5);
      rim = max(rim,near*smoothstep(-.012,0.,depth));
    }
  }
  let rib = 1. - smoothstep(.012,.035 + blur.x,x0);
  let vein = seen*smoothstep(.38,.5,abs(c));
  let e = fract(path.w) - .5;
  let net = 1. - smoothstep(.1,.35,max(blur.w,blur.z));
  let outward = side*growsTo(px,py,n,dx.x,dy.x);
  let along = growsTo(px,py,n,dx.z,dy.z);
  let top = normalize(n + along*(.85*c*seen + .1*sin(y*13. + 7.*x + 6.*r.x)) +
    outward*(.2*e*(1. - 4.*e*e)*2.6*net - .45*(1. - smoothstep(0.,.13,x0)) + .12*sin(7.*x0 + 5.*y + 6.*r.y)));
  let back = dot(n,fragmentInputs.eye) < 0.;
  let spot = smoothstep(.72,1.,sin(p.x*61. + 9.*r.x + 2.*sin(p.y*23.))*sin(p.y*47. + 7.*r.y + 2.*sin(p.x*37.)) + .35*r.z);
  let worn = max(rim,smoothstep(.9,1.,x)*smoothstep(.45,.8,r.w));
  var hue = vec3f(.8,1.,.72)*(.72 + .4*r.z)*(1. - .16*abs(c)*2.*seen)*(1. + .1*h.z - .12*net*smoothstep(.36,.5,abs(e)));
  hue = mix(hue,vec3f(1.5,1.45,1.25),max(.6*rib,.34*vein));
  hue = mix(hue,vec3f(1.1,1.12,1.02),.3*spot);
  hue = mix(hue,vec3f(.8,.5,.3),.75*worn);
  if (back) { hue = mix(hue,vec3f(1.15,1.2,1.2),.45); }
  return Leaf(select(top,-top,back),hue,vec2f(0.),.44,cover,1.,select(middle.z*(1. - .6*rim),0.,back));
}

fn strap(uv: vec2f, key: u32, n: vec3f, foot: f32) -> Leaf {
  let cut = fragmentInputs.cut;
  let side = floor(fragmentInputs.organ.y*1023.98 + .5);
  let split = cut.y > .105 && cut.y < .99 && side > .5;
  let x = select(uv.x*2. - 1.,select(uv.x,uv.x - 1.,side < 1.5),split);
  let r = fate(key,3u);
  let fibre = sin(uv.x*(37. + 20.*r.x) + 6.*r.y)*.6 + sin(uv.x*91. + 9.*r.z)*.4;
  let normal = n + .62*vec3f(-x*.55,0.,.25*(r.w - .5));
  let dry = smoothstep(.93,.985,uv.y + .03*r.z*fibre);
  let tint = mix(vec3f(.9 + .2*uv.y),vec3f(.75,.42,.28),dry);
  let tone = .44 + .05*fibre*(1. - smoothstep(.015,.07,foot)) + .07*smoothstep(.75,1.,abs(x)) + .12*r.x*(1. - uv.y);
  return Leaf(normal,tint,vec2f(0.),tone,1.,1.,0.);
}
`
