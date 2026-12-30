import { projectorTiming } from '../../citykit/companies/transmission.ts'
import { banks } from '../../urban/admiralty/apron/flood.ts'

// The large asymmetric banks are outside the local practical light list.
// Surveyed origins ensure that street-level spill follows a rotated gate.
export const lights = /* wgsl */ `
fn deckPool(q: vec2f) -> f32 {
  let r = dot(q,q);
  let edge = max(0.,1.-r);
  return edge*edge/(1.+2.6*r);
}
fn bank(delta: vec3f, n: vec3f, ray: vec3f, aim: vec2f, power: f32, polish: f32) -> vec2f {
  let r2 = dot(delta,delta);
  let toward = delta*inverseSqrt(max(.01,r2));
  let spread = smoothstep(.13,.91,dot(aim,toward.xz))*smoothstep(.009,.085,toward.y)*
               (1.-smoothstep(.345,.756,toward.y));
  let face = max(0.,dot(toward,n));
  let lobe = max(0.,dot(toward,ray));
  let gloss = exp2((lobe-1.)*(12.+236.*polish*polish));
  return vec2f(.031+face,gloss*face)*(spread*power/(r2+7200.));
}

fn terminalFlood(s: Finish, at: vec3f, normal: vec3f, eye: vec3f) -> vec3f {
  let origin = uniforms.terminalOrigin;
  let rel = at-origin.xyz;
  let side = origin.w;
  let p = vec3f(abs(rel.z),rel.y,side*rel.x);
  if (side==0. || uniforms.sun.y>.19 || p.x>338. || p.y< -48. || p.y>51. || p.z<129. || p.z>539.) {
    return vec3f(0.);
  }
  let west = side*rel.z>0.;
  let turn = select(-side,side,west);
  let n = vec3f(turn*normal.z,normal.y,side*normal.x);
  let v = vec3f(turn*eye.z,eye.y,side*eye.x);
  let white = select(select(vec3f(.761,.931,1.),vec3f(.86,.96,1.),uniforms.portClimate==2.),
                     vec3f(1.,.845,.62),uniforms.portClimate==1.);
  let amber = vec3f(1.,.65,.35);
  let way = select(select(vec3f(.485,1.,.857),vec3f(1.,.804,.515),uniforms.portClimate==2.),
                   vec3f(.68,.867,1.),uniforms.portClimate==1.);
  let surfaceTone = s.base;
  let polish = 1.-s.rough;
  let ray = reflect(-v,n);
  var energy = vec3f(0.);
  if (p.y < -.024) {
    let front = 538.-p.z;
    let cheek = 336.-p.x;
    let depth = min(front,cheek);
    if (depth>27. || p.z<160.) { return vec3f(0.); }
    let wide = front<cheek;
    let spacing = select(48.,618./13.,wide);
    let run = select(abs(p.z-349.),p.x,wide);
    let u = run-spacing*min(floor(run/spacing+.5),select(3.,6.,wide));
    let clerestory = deckPool(vec2f(max(0.,abs(u)-spacing*.28)/12.,(p.y+8.11)/10.));
    let down = deckPool(vec2f((u-1.)/22.,(p.y+30.)/15.));
    let shield = 1.-smoothstep(1.,13.,run-select(168.,309.,wide));
    energy = (white*.072*clerestory+amber*.092*down)*surfaceTone*(1.-smoothstep(17.,26.,depth))*shield;
  } else {
    if (p.y<.04) {
      if (abs(fragmentInputs.uv.y+38.)<.1) { energy+=surfaceTone*.167; }
      if (abs(fragmentInputs.uv.y+34.)<.1) { energy+=surfaceTone*.47; }
    }
    if (p.x>29. && p.y<24. && p.z>160.) {
      let back = bank(vec3f(${banks.rear})-p,n,ray,vec2f(.665,-.747),4250.,polish);
      let lead = bank(vec3f(${banks.lead})-p,n,ray,vec2f(.659,.752),5180.,polish);
      let canopy = select(vec3f(${banks.east}),vec3f(${banks.west}),west);
      let fill = bank(canopy-p,n,ray,vec2f(-.908,-.419),3860.,polish);
      let f = (back+lead+fill)*smoothstep(29.,63.,p.x);
      let rim = 1.-saturate(dot(v,n));
      let sheen = (.035+.27*polish)*(.28+.72*rim*rim);
      energy += white*(surfaceTone*f.x+sheen*f.y);
      let threshold = deckPool(vec2f(abs(p.x-196.)-38.,p.z-519.)/vec2f(23.,33.));
      energy += amber*.13*threshold*surfaceTone*(1.-smoothstep(.3,2.2,p.y));
      let z = p.z-347.;
      let pitch = z-16.881*clamp(floor(z/16.881+.5),-3.,3.);
      let lens = deckPool(vec2f((p.x-315.)/31.,pitch/11.));
      if (p.x<317.5) { energy += way*.17*lens*surfaceTone*(1.-smoothstep(5.,7.,p.y)); }
    }
    if (p.x<124. && p.z>160. && p.y<14.) {
      let fascia = deckPool(vec2f((p.x-14.2)/16.,max(0.,abs(p.z-227.)-54.)/21.));
      let bays = deckPool(vec2f((p.x-24.815)/7.72,(abs(p.z-241.)-34.)/9.4));
      let throat = deckPool(vec2f(max(0.,p.x-13.)/24.,(p.z-313.)/23.));
      let roof = 1.-smoothstep(10.4,13.,p.y);
      energy += surfaceTone*(white*(.12+.047*roof)*fascia+amber*.21*bays+way*.178*throat)*roof;
    }
    if (p.z<238.) {
      let dock = deckPool(vec2f((p.z-163.)/71.,max(0.,p.x-145.)/183.));
      let hall = deckPool(vec2f(max(0.,p.x-42.)/43.,(p.y-34.)/14.));
      energy += surfaceTone*(amber*.113*dock*(1.-smoothstep(9.,21.,p.y))+white*.123*hall*(1.-smoothstep(147.,159.,p.z)));
    }
  }
  return energy*(1.-smoothstep(-.085,.19,uniforms.sun.y))*(.39+.61*s.sky);
}

${projectorTiming}
fn projection(s: Finish, source: vec4f, hue: vec3f, phase: f32, at: vec3f, n: vec3f, v: vec3f) -> vec3f {
  var q = (source.xyz-at)*source.w;
  if (source.w<=0. || dot(q.xz,q.xz)>=1.) { return vec3f(0.); }
  let wave = exhibit(phase,uniforms.portTime);
  q.y += .033*(wave-.5);
  q.y -= clamp(q.y,-.143,.143)*.73;
  let r = dot(q,q);
  if (r>=1.) { return vec3f(0.); }
  let l = q*inverseSqrt(.00001+r);
  let face = saturate(dot(l,n)*.84+.16);
  let d = (reflect(-v,n)-l)*vec3f(1.,.56,1.);
  let sheen = 1./(1.+dot(d,d)*(5.+26.*(1.-s.rough)));
  let response = s.base*(.078+.77*face)+(.031+.52*saturate(s.metal*(1.-s.rough)))*sheen*face;
  let gain = (.46+.54*s.sky)*(1.-r)*(1.-r)*(.784+.342*wave)/(1.+4.8*r);
  return response*hue*gain;
}
fn projectionSpill(s: Finish, at: vec3f, n: vec3f, eye: vec3f) -> vec3f {
  var light = projection(s,uniforms.projectionA,vec3f(1.,.544,.478),0.,at,n,eye)
            + projection(s,uniforms.projectionB,vec3f(1.,.577,.169),1.,at,n,eye)
            + projection(s,uniforms.projectionC,vec3f(.969,.114,.087),2.,at,n,eye);
  if (uniforms.portClimate==1. && max(max(light.r,light.g),light.b)>.00002) {
    let snow = smoothstep(.27,.89,n.y);
    let wet = saturate(s.metal*(1.-s.rough));
    let neutral = dot(light,vec3f(.2126,.7152,.0722));
    light = mix(light,vec3f(neutral),.135+.198*snow)*mix(.54-.26*snow,.84,wet);
  }
  return light;
}
`
