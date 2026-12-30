// Plates drift, press and part. Distances are metres, except wear, which
// rounds a corner by a fraction of the floe's width.
export const ice = /* wgsl */ `
struct Floe {
  depth: f32,    // distance inside nearest rim
  id: f32,
  inward: vec2f,
  pair: f32,     // shared by both floes on an edge
  gap: f32,
}

fn floeAt(p: vec2f, size: f32, wear: f32) -> Floe {
  let q = p/size;
  let c = floor(q);
  let f = q-c;
  var near = vec2f(0.);
  var home = vec2f(0.);
  var best = 9.;
  for (var y=-1; y<=1; y++) {
    for (var x=-1; x<=1; x++) {
      let g = vec2f(f32(x),f32(y));
      let r = g+.12+.76*vec2f(hash(c+g),hash(c+g+71.7))-f;
      let d = dot(r,r);
      if (d<best) { best = d; near = r; home = g; }
    }
  }
  var floe = Floe(9.,hash(c+home+13.1),vec2f(0.),0.,0.);
  var rim = 9.;
  for (var y=-2; y<=2; y++) {
    for (var x=-2; x<=2; x++) {
      if (x==0 && y==0) { continue; }
      let g = home+vec2f(f32(x),f32(y));
      let r = g+.12+.76*vec2f(hash(c+g),hash(c+g+71.7))-f;
      let n = normalize(r-near);
      let e = dot(.5*(near+r),n);
      if (e<floe.depth) {
        floe.depth = e;
        floe.inward = -n;
        floe.pair = hash(floor(2.*c+home+g)+5.3);
      }
      let h = max(wear-abs(rim-e),0.);
      rim = min(rim,e);
      if (wear>0.) { rim -= .25*h*h/wear; }
    }
  }
  floe.depth = min(floe.depth,rim)*size;
  return floe;
}
fn torn(p: vec2f) -> vec2f {
  return p+vec2f(value(p*.09),value(p*.09+31.))*7.+vec2f(value(p*.7),value(p*.7+31.))*.9
    +vec2f(value(p*3.1),value(p*3.1+31.))*.22;
}

// Wind and currents tear the edge of the pack into tongues and lone fields.
fn density(p: vec2f) -> f32 {
  let x = iced(p);
  if (x>=1. || x<=0.) { return x; }
  let far = value(p*.00031+vec2f(value(p*.00083),value(p*.00083+31.))*1.4)-.5;
  return saturate(x+(1.5*far+.5*(value(p*.0031)-.5))*(1.-x)*4.*x);
}
fn plateAt(p: vec2f, dense: f32, wear: f32) -> Floe {
  let bumps = vec2f(value(p*.021),value(p*.021+57.));
  var plate = floeAt(torn(p)+14.*bumps,190.,wear);
  let opened = 1.-smoothstep(.82,.90,dense+.22*(.5-plate.pair));
  plate.gap = mix(1.2,26.,sqrt(1.-dense))*(.4+1.2*plate.pair)*opened;
  // Wind and tide also tear the whole pack, in leads that run for kilometres.
  var far = floeAt(p+vec2f(value(p*.004),value(p*.004+31.))*190.+bumps*22.,2300.,wear);
  far.gap = (9.+55.*far.pair)*smoothstep(.35,.5,far.pair)*smoothstep(.2,.55,value(p*.0013+far.pair*20.));
  if (far.gap>.5 && far.depth-far.gap<plate.depth-plate.gap) {
    far.id = plate.id;
    return far;
  }
  return plate;
}
fn pressed(p: vec2f, plate: Floe, dense: f32) -> f32 {
  let along = value(p*.017+plate.pair*50.)*.65+value(p*.053+9.)*.35;
  return smoothstep(.55,.85,dense)*step(plate.gap,.01)*smoothstep(.15,.5,plate.pair)*smoothstep(.3,.72,along);
}

// Depth inside a floe (negative in open water) and its number. Numbers
// from two upward mark the broken pieces crowding a lead.
fn iceAt(p: vec2f, plate: Floe, dense: f32, wear: f32) -> vec2f {
  var a = vec2f(plate.depth-plate.gap,plate.id);
  let split = a.y>mix(.42,.93,smoothstep(.75,.97,dense));
  if (!split && (a.x>=0. || dense<=.08)) { return a; }
  let bent = torn(p);
  if (split) {
    let small = a.y>.75;
    let b = floeAt(bent,select(58.,27.,small),wear);
    let gap = mix(16.,.35,sqrt(dense));
    let e = b.depth-select(gap,gap*.7,small);
    let k = max(.01,select(34.,16.,small)*wear);
    let m = max(k-abs(a.x-e),0.);
    a = vec2f(min(a.x,e)-.25*m*m/k,b.id);
  }
  if (a.x<0. && dense>.08) {
    var b = floeAt(bent*mat2x2f(.8,.6,-.6,.8),6.5,wear);
    b.depth -= mix(2.2,.12,dense);
    // Wide leads are young. Few pieces have drifted into them yet.
    if (b.id>mix(1.087*(dense-.08),.22,smoothstep(8.,26.,plate.gap)*smoothstep(.7,.85,dense))) {
      b.depth = -9.;
    }
    if (b.depth>a.x) { a = vec2f(b.depth,b.id+2.); }
  }
  return a;
}

// Pick the topmost tipped slab and retain its slope and distance to the rim.
fn slabs(p: vec2f, size: f32) -> vec4f {
  let q = p/size;
  let c = floor(q);
  let f = q-c;
  var top = vec4f(-9.,0.,0.,0.);
  for (var y=-1; y<=1; y++) {
    for (var x=-1; x<=1; x++) {
      let g = vec2f(f32(x),f32(y));
      let h = vec2f(hash(c+g+3.),hash(c+g+44.));
      let d = f-g-h;
      let a = 6.2831853*hash(c+g+17.);
      let b = hash(c+g+29.);
      let way = vec2f(cos(a),sin(a));
      let e = vec2f(dot(d,way),dot(d,vec2f(-way.y,way.x)));
      let edge = min(.62+.2*b-abs(e.x),.5-.16*b-abs(e.y+.25*(h.x-.5)*e.x));
      let rim = min(edge,.74-dot(abs(e),vec2f(.75,.8)));
      if (rim<0.) { continue; }
      let tip = way*(.25+1.3*b*b);
      let z = .25+.5*h.y+dot(d,tip);
      if (z>top.x) { top = vec4f(z,tip,rim*size); }
    }
  }
  return top;
}
fn ridgeAt(p: vec2f, d: f32, force: f32) -> vec4f {
  let wide = 2.5+5.*force;
  let high = force*(.5+.9*value(p*.06))*exp(-pow(d/wide,2.));
  if (high<.04) { return vec4f(0.); }
  var s = slabs(p,1.9);
  let rotate = mat2x2f(.8,.6,-.6,.8);
  let t = slabs(p*rotate+7.,.8);
  let height = .55*t.x+.1;
  if (height>s.x) { s = vec4f(height,rotate*t.yz*.55/.8*1.9*.5,t.w); }
  // Snow fills the ridge from below, leaving only upper slabs exposed.
  let z = high*(1.5*s.x-.1);
  if (z>.25*high) { return vec4f(z,high*1.5*s.yz/1.9,s.w); }
  return vec4f(.25*high,0.,0.,-1.);
}

struct Pack { on: bool, n: vec3f, tone: vec3f, rough: f32, sun: f32, ao: f32, under: f32 }

// Snow on a floe forms long drifts behind the wind, cut into ribs.
fn drift(p: vec2f, down: vec2f, px: f32) -> f32 {
  let w = vec2f(dot(p,down),dot(p,vec2f(-down.y,down.x)));
  let a = value(w*vec2f(.05,.13)+3.);
  let b = value(w*vec2f(.23,.7)+2.*a);
  var h = .34*a+.2*b;
  let k = b*3.6;
  h += .05*(floor(k)+smoothstep(0.,.45,fract(k))-k)*(1.-smoothstep(.2,.6,px));
  let broken = smoothstep(.48,.74,value(p*.037+9.))*(1.-smoothstep(.4,1.4,px));
  if (broken>0.) { h += broken*(.42*value(p*.71)+.2*value(p*1.9+4.)); }
  if (px<.3) { h += .045*value(w*vec2f(1.1,3.4)+3.*b)*(1.-smoothstep(.1,.3,px)); }
  return h;
}

// Ridges stand up to two metres above the surrounding ice. Walk down
// to the first slab and refine only that interval.
fn seeRidge(chart: vec2f, v: vec3f, toSun: vec3f, plate: Floe, force: f32, board: f32, up: f32) -> Pack {
  let d = plate.depth;
  let along = dot(v.xz,plate.inward)/up;
  let top = min(1.9*force+.1,2.);
  if (d>=9.+top*abs(along)) { return Pack(); }
  var before = top;
  var s = vec4f(0.);
  var hit = -1.;
  for (var i=1; i<=16; i++) {
    let z = top*(1.-f32(i)/16.);
    let q = chart+v.xz*(board+z)/up;
    s = ridgeAt(q,d+along*(board+z),force);
    if (s.x>=z && z>0.) { hit = z; break; }
    before = z;
  }
  if (hit<=0.) { return Pack(); }
  for (var i=0; i<4; i++) {
    let m = .5*(hit+before);
    let t = ridgeAt(chart+v.xz*(board+m)/up,d+along*(board+m),force);
    if (t.x>=m) { hit = m; s = t; } else { before = m; }
  }
  let q = chart+v.xz*(board+hit)/up;
  let wall = s.x-hit>.05+.02*top;
  let snowy = s.w<0.;
  let blue = mix(vec3f(.13,.36,.43),vec3f(.47,.64,.68),value(q*1.7));
  var cap = smoothstep(0.,.12,s.w)*(1.-smoothstep(.5,1.2,length(s.yz)))+select(0.,1.,snowy);
  cap *= smoothstep(.12,.34,value(q*.9+9.)*.7+value(q*4.)*.3+select(0.,.4,snowy));
  var n = normalize(vec3f(-s.y,1.,-s.z));
  if (wall) { n = normalize(vec3f(v.x,.25,v.z)+.5*vec3f(value(q*3.)-.5,0.,value(q*3.+9.)-.5)); }
  let tone = mix(blue,vec3f(.66,.69,.71),saturate(cap)*select(1.,0.,wall));
  // Other slabs in the way of the sun, and gaps between them.
  let reach = max(.02,length(toSun.xz));
  let climb = toSun.y/reach;
  let way = toSun.xz/reach;
  var dark = 0.;
  for (var i=1; i<=5; i++) {
    let t = .16*f32(i*i);
    let other = ridgeAt(q+way*t,d+along*(board+hit)+dot(way,plate.inward)*t,force);
    dark = max(dark,(other.x-hit-climb*t-.03)/(.05+.08*t));
  }
  let ao = mix(.45,1.,smoothstep(-.1,.9,hit/(top*.6)));
  return Pack(true,n,tone,mix(.25,.88,saturate(cap)),1.-saturate(dark),ao,0.);
}

// Each lane takes the rim gradient before a ridge or a submerged view
// can exit. Unfrozen lanes contribute zero relief and skip the floe search.
fn seeIce(chart: vec2f, v: vec3f, toSun: vec3f, down: vec2f, pixel: f32, live: bool) -> Pack {
  var o = Pack(false,vec3f(0.,1.,0.),vec3f(0.),.9,1.,1.,0.);
  let dense = density(chart);
  let board = uniforms.ice.w*.13;
  let up = max(.05,v.y);
  let wear = .42*(1.-smoothstep(.35,.9,dense));
  let at = chart+v.xz*board/up;
  var plate: Floe;
  var floe: vec2f;
  if (live) {
    plate = plateAt(chart,dense,wear);
    floe = iceAt(at,plate,dense,wear);
  }
  let ax = dpdx(at);
  let ay = dpdy(at);
  let area = ax.x*ay.y-ax.y*ay.x;
  var inward = vec2f(ay.y*dpdx(floe.x)-ax.y*dpdy(floe.x),ax.x*dpdy(floe.x)-ay.x*dpdx(floe.x))
    /max(1e-9,abs(area))*sign(area);
  if (!live) { return o; }
  inward /= max(1.,length(inward));
  let force = pressed(chart,plate,dense);
  if (force>.02 && pixel<2.5) {
    let ridge = seeRidge(chart,v,toSun,plate,force,board,up);
    if (ridge.on) { return ridge; }
  }
  let foot = iceAt(chart,plate,dense,wear);
  let soft = max(.02,.7*pixel);
  let on = smoothstep(-soft,soft,floe.x);
  let wall = smoothstep(-soft,soft,foot.x)*(1.-on);
  o.under = saturate(1.+foot.x/min(1.2*uniforms.ice.w+.2,1.2));
  let small = floe.y>1.5;
  let cloud = value(at*.9);
  var bare = mix(vec3f(.16,.37,.44),vec3f(.44,.60,.65),saturate(uniforms.ice.w*.4+.4*cloud));
  if (max(on,wall)<=.5) {
    // On still water a thin skin grows. It cracks and slides over itself.
    let calm = smoothstep(.72,.93,dense);
    let skin = smoothstep(.35,.7,value(chart*.011+plate.pair*40.)*.7+.3*value(chart*.05));
    if (calm*skin>.3 && dense>.72) {
      let fingers = step(.5,fract(dot(chart,plate.inward)*.09+2.*value(chart*.02)))
        *step(.55,value(vec2f(dot(chart,vec2f(-plate.inward.y,plate.inward.x))*.16,plate.pair*9.)));
      let grey = saturate(skin*.55+.25*fingers+.2*(value(chart*.33)-.5));
      o.on = true;
      o.tone = mix(vec3f(.035,.06,.075),vec3f(.27,.32,.35),grey);
      let frost = smoothstep(.55,.8,value(chart*1.3)*.6+value(chart*5.1)*.4)*(1.-smoothstep(.1,.5,pixel));
      o.tone = mix(o.tone,vec3f(.62,.66,.68),.5*frost*grey);
      o.rough = mix(.12,.6,saturate(grey+frost));
    } else if (pixel<1.2 && foot.x> -6.) {
      // Floes grind each other to slush, which gathers along their rims.
      let crumb = value(chart*1.9)*.5+value(chart*5.3)*.35+value(chart*13.)*.15;
      let much = saturate(1.+foot.x/(1.+3.*dense))*smoothstep(.12,.6,dense)
        *(1.-smoothstep(.5,1.2,pixel))*smoothstep(.3,.6,value(chart*.11+3.));
      let high = crumb-1.02+.62*much;
      if (high>0.) {
        o.on = true;
        o.tone = mix(vec3f(.2,.32,.37),vec3f(.5,.57,.61),smoothstep(0.,.2,high));
        o.n = normalize(vec3f(value(chart*5.3+1.7)-.5,1.2,value(chart*5.3+9.1)-.5));
        o.rough = .45;
        o.ao = .85;
      }
    }
    return o;
  }
  o.on = true;
  if (on<=.5) {
    // A snow cap over wet clear ice at the exposed edge.
    let tall = saturate(foot.x/max(.001,foot.x-floe.x));
    let lump = value(at*2.1+7.)-.5;
    let fine = value(vec2f(at.x+at.y,at.x-at.y)*4.7)-.5;
    let white = smoothstep(.42,.58,tall+.45*lump+.2*fine*(1.-smoothstep(.1,.4,pixel)));
    o.n = normalize(vec3f(v.x,.35+.5*tall*tall,v.z)+vec3f(lump+fine,0.,fine-lump)*.7);
    o.tone = mix(bare*vec3f(.55,.76,.82)*(.6+.5*tall),vec3f(.60,.64,.67),white);
    o.rough = mix(.24,.85,white);
    o.ao = mix(.55,.95,tall);
    return o;
  }

  let e = max(.05,pixel);
  var h = drift(at,down,pixel);
  var lean = vec2f(drift(at+vec2f(e,0.),down,pixel)-h,drift(at+vec2f(0.,e),down,pixel)-h)/e;
  // Floes that rub against each other push up a rim of slush.
  let rub = select(.3,.12,small)*(.3+value(at*.33))*(1.-smoothstep(.3,1.2,pixel))*(1.-.7*smoothstep(.8,1.,dense));
  let edge = floe.x-select(.7,.25,small);
  let width = select(.5,.05,small);
  let rim = rub*exp(-edge*edge/width);
  lean -= inward*rim*2.*edge/width;
  h += .6*rim;
  // Scoured floes show blue ice and wet rims. Old ridges wear down.
  let bald = smoothstep(.62,.8,fract(floe.y*17.3))*select(1.,.5,small);
  let lies = h+.12*floe.y*select(1.,0.,small)-.17-.05*value(at*.6)-.3*bald;
  bare = mix(bare,vec3f(.36,.43,.46)*(.8+.4*cloud),.75*bald);
  let snow = smoothstep(-.02,.05,lies)*smoothstep(.02,select(.38,.22,small),floe.x+.3*(value(at*2.3)-.5));
  let worn = .5*value(at*.043+floe.y*31.)+.3*value(at*.19)+.2*value(at*.83);
  let white = mix(vec3f(.55,.585,.625),vec3f(.69,.71,.73),smoothstep(.25,.62,worn));
  let vein = 1.-smoothstep(0.,.02+.7*pixel,abs(value(at*.31+5.)-.5)*3.);
  bare = mix(bare,vec3f(.62,.72,.76),.5*vein*(1.-smoothstep(.1,.4,pixel)));
  o.tone = mix(bare,white,snow);
  let strength = mix(.15,1.,snow);
  o.n = normalize(vec3f(-lean.x,1.,-lean.y)*vec3f(strength,1.,strength));
  o.rough = mix(.24,.88,snow);
  if (force>.02) { o.ao = 1.-.25*exp(-max(0.,floe.x)/3.)*force; }
  return o;
}
`
