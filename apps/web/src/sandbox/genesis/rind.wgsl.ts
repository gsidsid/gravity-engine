// Old bark has cracks between plates, or tears at pores stretched around
// the stem. Gradients are taken before the first discard. The eye-relative
// derivatives retain millimetre features even far across a chart.
export const barkRelief = /* wgsl */ `
fn lot(a: u32, b: u32) -> f32 {
  var h = (a*0x9E3779B1u) ^ (b*0x85EBCA77u);
  h ^= h >> 15u; h *= 0x2C1B3C6Du; h ^= h >> 13u;
  return f32(h >> 16u)/65535.;
}

fn wrapStem(x: f32, around: f32) -> u32 {
  return u32(i32(x - around*floor(x/around)));
}

// Smooth noise and its two slopes. The first fibre meets the last.
fn fibre(p: vec2f, around: f32, key: u32) -> vec3f {
  let c = floor(p);
  let e = p - c;
  let s = e*e*(3. - 2.*e);
  let d = 6.*e*(1. - e);
  let row = key ^ u32(i32(c.y)*7919);
  let up = key ^ u32(i32(c.y + 1.)*7919);
  let l = wrapStem(c.x,around);
  let r = wrapStem(c.x + 1.,around);
  let a = lot(row,l);
  let b = lot(row,r);
  let g = lot(up,l);
  let h = lot(up,r);
  let low = mix(a,b,s.x);
  let high = mix(g,h,s.x);
  return vec3f(mix(low,high,s.y) - .5,mix(b - a,h - g,s.y)*d.x,(high - low)*d.y);
}

fn furrow(gap: f32, width: f32) -> vec2f {
  let t = saturate(abs(gap)/width);
  let u = 1. - t;
  return vec2f(u*u,-2.*u/width*select(1.,-1.,gap < 0.)*step(t,.999));
}

struct Skin {
  normal: vec3f,
  hue: vec3f,
  exposed: f32,
}

fn skin(uv: vec2f, around: f32, key: u32, speck: f32, dx: vec2f, dy: vec2f, px: vec3f, py: vec3f, n: vec3f) -> Skin {
  let rind = fragmentInputs.rind;
  var normal = n;
  var p = uv;
  let pdx = vec2f(dx.x - around*floor(dx.x/around + .5),dx.y);
  let pdy = vec2f(dy.x - around*floor(dy.x/around + .5),dy.y);
  let foot = abs(pdx) + abs(pdy);
  let fine = 1. - smoothstep(.3,.9,max(foot.x,foot.y));
  var hue = vec3f(1.);
  var tone = 1.f;
  var exposed = 1.f;
  if (rind.x > .02) {
    let deep = rind.y;
    let sheds = rind.z;
    var plate = 1.f;
    var open = 0.f;
    var layer = .4f;
    var fallen = 0.f;
    var strand = speck - .5;
    var who = vec4f(.5);
    if (fine > .01) {
      // Narrow fissures follow the grain. The closest pair of plates
      // defines the next candidate crack. Keep the deeper cut.
      let loose = smoothstep(.36,.54,sheds);
      let bend = fibre(p*vec2f(1.,.7),around,key + 11u);
      let rough = fibre(p*vec2f(4.,2.3),around*4.,key + 12u);
      let wide = max(3.,floor(around*.62 + .5))/around;
      let ridges = fibre(p*vec2f(wide,.1),wide*around,key + 16u)*vec3f(1.,wide,.1)
        + rough*vec3f(.24,.96,.55)*(1. - .6*loose);
      let divisor = max(.25,length(ridges.yz));
      var across = select(-ridges.yz,ridges.yz,ridges.x < 0.)/divisor;
      var gap = abs(ridges.x/divisor);
      var torn = 1. - .1*loose;
      var width = .15 + .13*deep;
      let tall = mix(.42,.62,loose);
      p.x += .45*bend.x + mix(.1,.2,loose)*rough.x;
      p.y += .06*bend.y + (.035 + .02*loose)*rough.y;
      let q = p*vec2f(1.,tall);
      var a = vec2f(9.);
      var b = vec2f(9.);
      var near = 99.f;
      var next = 99.f;
      var other = vec4f(.5);
      for (var j = -1; j <= 1; j++) {
        for (var i = -1; i <= 1; i++) {
          let e = floor(q) + vec2f(f32(i),f32(j));
          let h = fate(key,u32(i32(wrapStem(e.x,around))*521 + i32(e.y) + 1300));
          let d = e + (.02 + .96*h.xy) - q;
          let l = dot(d,d);
          if (l < near) { next = near; b = a; other = who; near = l; a = d; who = h; }
          else if (l < next) { next = l; b = d; other = h; }
        }
      }
      let separation = max(.05,length(b - a));
      let edge = (b - a)/separation;
      let split = .5*(next - near)/separation;
      let held = mix(1.,step(.34,fract((who.z + other.z)*5.3)),loose);
      let tear = mix(.3,1.,held)*mix(.45 + .4*abs(edge.x),.35 + .35*abs(edge.x),loose);
      let size = mix(.05,mix(.13,.1 + .06*deep,loose),held);
      if ((1. - split/size)*tear > (1. - gap/width)*torn) {
        gap = split; across = edge*vec2f(1.,tall); torn = tear; width = size;
      }

      // Follow the ray into the crack until it meets the wall.
      let r1 = cross(py,n);
      let r2 = cross(n,px);
      let det = select(1.,-1.,dot(px,r1) < 0.)*max(abs(dot(px,r1)),1e-9);
      let radius = 1./max(1e-3,length((pdx.x*r1 + pdy.x*r2)/det));
      let height = min(rind.x*(.004 + .034*deep),.55*radius);
      let depth = height*torn;
      let to = normalize(fragmentInputs.eye);
      let slide = -(to - n*dot(to,n))/max(.25,dot(to,n));
      let stride = (dot(slide,r1)*pdx + dot(slide,r2)*pdy)/det*depth;
      var down = 0.f;
      for (var i = 0; i < 7; i++) {
        if (furrow(gap - dot(stride*down,across),width).x <= down) { break; }
        down += .143*fine;
      }
      p += stride*down;
      gap -= dot(stride*down,across);
      if (gap < 0.) { who = other; }
      let cut = furrow(gap,width);
      open = min(1.,cut.x*mix(.5,1.,torn));
      plate = 1. - open;
      let first = fibre(p*vec2f(5.,1.7),around*5.,key + 13u);
      let second = fibre(p*vec2f(13.,3.1),around*13.,key + 14u);
      let third = fibre(p*vec2f(31.,9.),around*31.,key + 15u);
      let mid = 1. - smoothstep(.25,.8,13.*foot.x);
      let sharp = 1. - smoothstep(.25,.8,31.*foot.x);
      strand = .6*first.x + .7*second.x*mid + .5*third.x*sharp;
      let s = 2.6*(first.x + .6*bend.x + who.x) + 1.5*min(abs(gap),.45);
      let e = fract(s);
      layer = (floor(s) + smoothstep(0.,.3,e))*.33;
      fallen = smoothstep(0.,.35,sheds*1.4 - who.z);
      let lip = select(0.,6.*(e/.3)*(1. - e/.3)/.3*.33,e < .3);
      let ridged = first.yz*vec2f(5.,1.7)*(.14 + 2.6*lip*.2)
        + second.yz*vec2f(13.,3.1)*.1*mid + third.yz*vec2f(31.,9.)*.06*sharp;
      let dh = cut.y*across*depth + ridged*height*(.35 + .65*plate);
      let slope = (dot(dh,pdx)*r1 + dot(dh,pdy)*r2)/det;
      normal = normalize(n - slope*min(1.,2.2/max(1e-6,length(slope)))*fine);
    }
    let tint = fragmentInputs.tint;
    let faded = vec3f(dot(tint,vec3f(.4,.4,.2)))/max(vec3f(.004),tint);
    let aged = mix(mix(vec3f(1.),faded,.38),vec3f(1.08,.98,.9),fallen);
    hue = mix(vec3f(1.),aged,deep*plate)*(.86 + .22*who.w + .2*(layer - .4))*(1. + .55*strand);
    tone = mix(1. - .3*rind.x*deep,1. - open*rind.x*(.6 + .36*deep),fine);
    exposed -= .5*open*rind.x*fine;
  }
  if (rind.w > .02) {
    let q = uv*vec2f(.35,1.3);
    let c = vec2i(floor(q));
    let e = fract(q) - .5;
    let h = fate(key,u32(c.x*389 + c.y + 7000));
    let blur = 1. - smoothstep(.2,.7,max(foot.x*.35,foot.y*1.3));
    let slot = (1. - smoothstep(.05,.13,abs(e.y + .5*(h.x - .5))))*(1. - smoothstep(.2,.5,abs(e.x) + .3*h.y))*step(.35,h.z);
    let scar = step(.965,h.w)*(1. - smoothstep(.2,.45,length(e*vec2f(1.,.7))));
    tone *= 1. - rind.w*mix(.08,max(.6*slot,.75*scar),blur);
    if (blur > .01) {
      let sheet = fibre(p*vec2f(.17,.55),max(1.,floor(around*.17 + .5)),key + 21u)
        + .4*fibre(p*vec2f(.6,2.1),max(1.,floor(around*.6 + .5)),key + 22u)*vec3f(1.,3.5,3.8);
      let torn = rind.w*smoothstep(.15,.45,rind.z)*blur;
      let over = sheet.x - .17;
      let bare = smoothstep(0.,.03,over)*torn;
      let lip = (1. - smoothstep(0.,.045,abs(over)))*torn;
      hue = mix(hue,hue*vec3f(1.08,.86,.7),bare*.75);
      tone *= 1. - .5*lip*step(0.,over);
      let r1 = cross(py,normal);
      let r2 = cross(normal,px);
      let det = select(1.,-1.,dot(px,r1) < 0.)*max(abs(dot(px,r1)),1e-9);
      let dh = -sheet.yz*vec2f(.17,.55)*.03*lip + vec2f(0.,.004*slot*sign(e.y + .5*(h.x - .5)));
      let slope = (dot(dh,pdx)*r1 + dot(dh,pdy)*r2)/det;
      normal = normalize(normal - slope*min(1.,1.2/max(1e-6,length(slope))));
    }
  }
  return Skin(normal,hue*tone,exposed);
}
`
