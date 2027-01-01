import { cloudyAir } from '../sky/local.wgsl.ts'
import { sunlight } from './atmosphere.wgsl.ts'
import { bankDensity } from './bank.wgsl.ts'

// The chart supplies only regional cover. Generate the same folds from
// the rotating three-dimensional cloud field at every finer scale.
const fronts = /* wgsl */ `
${bankDensity}
uniform globeAxes: array<vec3f,3>;
uniform closeBy: f32;
uniform finest: f32;
uniform bankFade: f32;
uniform center: vec3f;
uniform cloudReport: vec4f;
var skyMap: texture_2d<f32>;
var skyMapSampler: sampler;

fn handed(off: vec3f) -> f32 { return uniforms.closeBy*(1.-smoothstep(40.,60.,length(off))); }
fn fixedOn(v: vec3f) -> vec3f {
  return vec3f(dot(v,uniforms.globeAxes[0]),dot(v,uniforms.globeAxes[1]),dot(v,uniforms.globeAxes[2]));
}
// Eight rotating low-pressure systems. Wind carries the fine formations
// for less time, preserving the hooks in the large fronts.
const lows = array(
  vec4f(.698,.254,.669,300.),vec4f(-.266,.570,.777,260.),
  vec4f(-.714,-.333,.616,230.),vec4f(.196,-.539,.819,280.),
  vec4f(.383,.663,-.643,290.),vec4f(-.533,.308,-.788,250.),
  vec4f(-.338,-.724,-.602,270.),vec4f(.484,-.280,-.829,300.));
fn wound(at: vec3f, much: f32) -> vec3f {
  var g = at;
  for (var i=0; i<8; i++) {
    let axis = lows[i].xyz;
    let off = g-axis*uniforms.planetKm;
    let far = dot(off,off)/(lows[i].w*lows[i].w);
    if (far>=1.) { continue; }
    let turn = sign(axis.z)*much*(1.-far)*(1.-far)/(1.+1.5*far);
    let c = cos(turn);
    g=g*c+cross(axis,g)*sin(turn)+axis*dot(axis,g)*(1.-c);
  }
  return g;
}
fn weatherAt(place: vec3f, seen: f32) -> Weather {
  let fresh = wound(place,.75)-place;
  let g = wound(place,2.7);
  let a = grown(turnB*g+71.,1500.,seen);
  let b = grown(turnA*g-33.,430.,seen);
  let up = g/uniforms.planetKm;
  let shift = cross(up,a.arg-vec3f(.5,.42,.36))*210.+cross(up,b.arg-vec3f(.5,.42,.36))*62.;
  let at = normalize(g+shift);
  let chartUV = vec2f(atan2(at.y,at.x)*.159154943+.5,asin(clamp(at.z,-1.,1.))*.318309886+.5);
  var sky = textureSampleLevel(skyMap,skyMapSampler,chartUV,0.).rgb;
  let bend = fresh+shift*.35;
  let report = uniforms.cloudReport;
  if (report.w>0.) {
    // Keep an observed weather system local to the selected place.
    let off = place-fixedOn(vec3f(0.,uniforms.planetKm,0.));
    let wind = bend*min(.5,22./max(1.,length(bend)));
    let km = length(off+wind*smoothstep(30.,80.,length(off)));
    sky = mix(sky,report.xyz,report.w*(1.-smoothstep(30.,118.,km)));
  }
  return Weather(sky.r,sky.g,sky.b,bend);
}
fn iceAt(g: vec3f, w: Weather, seen: f32) -> f32 {
  if (w.ice<.01) { return 0.; }
  let q = (g+w.bend)*vec3f(.45,.45,1.6);
  let a = grown(q,240.,seen);
  let b = grown(q.zxy+a.rga*9.,47.,seen);
  let inside = (.4*a.a+.25*a.r+.35*b.a-.52)*17.-4.91*coverLevel(.8*w.ice);
  return smoothstep(-1.,3.6,inside);
}
// The column below the observer remains in its tangent chart as long
// as a ray can still resolve the heads. The lens can orbit it freely.
fn columnShare(d: vec3f, sea: f32) -> f32 {
  if (uniforms.cloudReady<=0. || uniforms.height<=20000. || sea<=0. || d.y>=-.52 || uniforms.cloudSteps<=0.) { return 0.; }
  let km = sea*uniforms.planetKm;
  let off = (sea*d-uniforms.center-vec3f(0.,1.,0.))*uniforms.planetKm;
  let cover = smoothstep(.01,.07,max(uniforms.cloudBody.z,uniforms.cloudMiddle.z));
  let angular = 1.-smoothstep(.11,.27,uniforms.finest*km);
  return uniforms.cloudReady*cover*angular*smoothstep(.52,.8,-d.y)*smoothstep(20000.,28000.,uniforms.height)
    *(1.-smoothstep(40.,118.,length(off)))*(1.-smoothstep(80.,155.,km));
}
fn sunUnder(n: vec3f, seen: f32, toSea: vec3f, local: f32) -> f32 {
  let sun = uniforms.sun;
  let up = dot(n,sun);
  if (up<=.01 && (uniforms.closeBy==0. || sun.y<=.02)) { return 1.; }
  let radius = uniforms.planetKm;
  let over = normalize(n*radius+sun*(FOOT+1.1/max(.1,up)));
  let off = over*(radius+FOOT)+uniforms.center*radius;
  let near = max(handed(off),uniforms.bankFade*local);
  var shade = 0.;
  if (near>0. && uniforms.cloudBody.z>.01) {
    let lens = vec3f(uniforms.cloudOrigin-uniforms.advection.xz,uniforms.height*.001).xzy;
    shade = near*(1.-cloudShade(lens+toSea,sun));
  }
  if (near<1. && uniforms.bankFade>0. && up>.01) {
    let p = fixedOn(over)*radius;
    let w = weatherAt(p,seen);
    if (w.cover>.02) {
      let cloud = filled(bankOver(p,w,max(seen,.4)).x,w.heaped,seen);
      shade += uniforms.bankFade*(1.-near)*.86*cloud*mix(.8,1.,w.heaped)*smoothstep(.01,.12,up);
    }
  }
  return 1.-shade;
}
`

const banks = /* wgsl */ `
struct SkyRay {
  eye: vec3f, ray: vec3f, near: Weather, far: Weather,
  start: f32, km: f32, seen: f32, blunt: f32,
}
struct BankSample { water: f32, heaped: f32 }
struct BankHit { light: vec4f, at: f32 }
fn bankSamples(seen: f32, slant: f32) -> f32 {
  let regular = 14.-5.*smoothstep(.62,1.28,seen)-4.*smoothstep(2.8,4.05,seen);
  return mix(24.,regular,smoothstep(.17,.26,slant));
}
fn along(ray: SkyRay, t: f32) -> Weather {
  let k = t/ray.km;
  return Weather(mix(ray.near.cover,ray.far.cover,k),mix(ray.near.heaped,ray.far.heaped,k),
    0.,mix(ray.near.bend,ray.far.bend,k));
}
fn sampleBank(ray: SkyRay, t: f32) -> BankSample {
  let w = along(ray,t);
  let p = ray.eye+ray.ray*(ray.start+t);
  let left = 1.-handed(p-ray.eye);
  if (left<=0.) { return BankSample(0.,w.heaped); }
  let r = length(p);
  let radius = uniforms.planetKm;
  return BankSample(left*waterAt(p*(radius/r),r-radius,w,ray.seen,ray.blunt),w.heaped);
}

// Illuminate one representative point behind the front. A single
// shadow march suffices even on the long grazing rays at the limb.
fn bankLight(ray: SkyRay, t: f32, cosine: f32) -> vec3f {
  let p = ray.eye+ray.ray*(ray.start+t);
  let w = along(ray,t);
  let r = length(p);
  let radius = uniforms.planetKm;
  let bank = bankOver(p*(radius/r),w,ray.seen);
  let height = mix(r-radius,max(FOOT,bank.y-.15),saturate(ray.blunt*4.));
  let litPoint = p*((radius+height)/r);
  let sun = fixedOn(uniforms.sun);
  let high = dot(litPoint,sun)/(radius+height);
  var wet = 0.;
  var reach = max(.35,.8*ray.seen);
  for (var i=0; i<4; i++) {
    let q = litPoint+sun*reach;
    let lengthQ = length(q);
    wet+=waterAt(q*(radius/lengthQ),lengthQ-radius,w,max(ray.seen,.3*reach),ray.blunt)*min(reach,3.)*.8;
    reach*=2.7;
  }
  let deep = smoothstep(-.4,3.4,bank.x)*mix(.62,.92,w.heaped);
  let open = saturate((height-FOOT)/max(.3,bank.y-FOOT));
  let hazing = mix(.04,.075,smoothstep(7.,60.,uniforms.height*.001));
  let beam = sunAt(height,high,hazing);
  let day = smoothstep(-.2,.3,high);
  let lit = smoothstep(-.05,.07,high)*saturate(.35+.75*high);
  let silver = .12*pow(saturate(cosine),6.);
  let mild = mix(beam,vec3f(dot(beam,vec3f(.3,.5,.2))),.55*smoothstep(.02,.3,high));
  let direct = mild*lit*(.52*exp(-1.5*wet)+.4*exp(-.25*wet)+silver);
  let light = direct+vec3f(.06,.088,.13)*day*(.35+.65*open)+vec3f(.0005,.0008,.0014);
  return light*mix(.1,.27,deep);
}

fn banksAlong(d: vec3f, b: f32, c: f32, limit: f32, phase: f32) -> BankHit {
  let clear = BankHit(clearAir,limit);
  let radius = uniforms.planetKm;
  let up = CREST/radius;
  let k = up*(2.+up);
  let disc = b*b-(c-k);
  if (uniforms.bankFade==0. || disc<=0. || (b<=0. && c>k)) { return clear; }
  let root = sqrt(disc);
  let start = select(0.,(c-k)/max(1e-8,b+root),c>k);
  var end = b+root;
  let low = (FOOT-.4)/radius;
  let kl = low*(2.+low);
  let dl = b*b-(c-kl);
  if (dl>0. && b>0. && c>kl) { end=(c-kl)/(b+sqrt(dl)); }
  if (limit>0.) { end=min(end,limit); }
  else if (b>start) { end=min(end,b); }
  if (end<=start) { return clear; }
  let eye = fixedOn(-uniforms.center)*radius;
  let ray = fixedOn(d);
  let first = start*radius;
  let km = (end-start)*radius;
  // Reject the entire interval if the far end is still in the local sky.
  if (uniforms.closeBy==1. && handed(ray*(first+km+.1))==1.) { return clear; }
  let wide = (start+.5*(end-start))*uniforms.finest*radius;
  let mid = eye+ray*(first+.5*km);
  let slant = max(.05,abs(dot(ray,normalize(mid))));
  let size = wide*inverseSqrt(slant);
  let near = weatherAt(normalize(eye+ray*(first+.12*km))*radius,size);
  let far = weatherAt(normalize(eye+ray*(first+.88*km))*radius,size);
  if (max(near.cover,far.cover)<.02) { return clear; }
  let count = bankSamples(size,slant);
  let pitch = km/count;
  let shift = mix(phase,.5,smoothstep(.05,.3,size));
  let seen = max(size,.45*pitch);
  let soft = min(1.2,.6*pitch*max(slant,abs(dot(ray,normalize(eye+ray*first)))));
  let blunt = max(soft,min(2.,1.1*wide*(1.-slant)*(1.-slant)));
  let path = SkyRay(eye,ray,near,far,first,km,seen,blunt);
  var passes = 1.;
  var hit = -1.;
  var before = 0.;
  var mean = 0.;
  for (var i=0; i<i32(ceil(count)) && passes>.03; i++) {
    // Integrate only the fraction of the last stride still inside the
    // layer. The preceding samples stay put at integer boundaries.
    let fraction = min(1.,count-f32(i));
    let t = (f32(i)+shift*fraction)*pitch;
    let sampled = sampleBank(path,t);
    if (sampled.water*pitch*fraction<=.002) { before=t; continue; }
    var heaps = sampled.heaped;
    if (hit<0.) {
      var a = before;
      var e = t;
      for (var j=0; j<4; j++) {
        let at = .5*(a+e);
        let edge = sampleBank(path,at);
        heaps=edge.heaped;
        if (edge.water>.35*sampled.water) { e=at; }
        else { a=at; }
      }
      hit=e;
    }
    let share = passes*(1.-exp(-sampled.water*fraction*min(pitch,1.5)*mix(1.6,4.5,heaps)));
    mean+=share*max(t,hit);
    passes-=share;
  }
  if (hit<0.) { return clear; }
  let light = bankLight(path,mix(hit,mean/(1.-passes),.5),dot(d,uniforms.sun));
  return BankHit(vec4f(light*(1.-passes),passes),(first+hit)/radius);
}
`

// A bank's mean distance in radii must be weighted by the light it
// actually covers, including when the local column takes over the chart.
export const banksOnly = /* wgsl */ `
varying vUV: vec2f;
uniform fromScreen: mat4x4f;
${cloudyAir}
${sunlight}
${fronts}
${banks}
fn skyBanks(d: vec3f, b: f32, c: f32, sea: f32, share: f32, pixel: vec2f) -> BankHit {
  let radius = uniforms.planetKm;
  let phase = fract(52.9829189*fract(dot(pixel,vec2f(.06711056,.00583715)))+uniforms.tick*.61803399);
  let nearby = uniforms.closeBy==1. && sea*radius<39.;
  if (share<=0. || nearby || uniforms.bankFade<=0.) { return banksAlong(d,b,c,sea,phase); }
  let body = uniforms.cloudBody;
  let middle = uniforms.cloudMiddle;
  let z = .5*select(middle.x+middle.y,body.x+body.y,body.z>.01)+uniforms.advection.y;
  let k = z/radius*(2.+z/radius);
  let hit = (c-k)*radius/(b+sqrt(max(0.,b*b-(c-k))));
  let altitude = z-hit*(d.y+(1.-d.y*d.y)*uniforms.cloudBend*hit);
  let shift = cloudShift(pixel,uniforms.height,uniforms.tick);
  let local = columnAt(d,shift,altitude,true);
  let coverage = 1.-local.light.a;
  let away = local.away/radius;
  var bank = clearAir;
  if (coverage>.002) {
    // Match the planet's film curve and undo the local normalization
    // so a foreground and background sample can't cover the same light.
    let white = saturate(local.light.rgb/coverage);
    let light = local.light.rgb*(.075+.17*white);
    let left = 1.-handed(d*local.away);
    let fraction = left/(1.-.965*(1.-left)*coverage);
    bank=vec4f(light*fraction,1.-coverage*fraction);
  }
  if (share>=1.) { return BankHit(bank,away); }
  let globe = banksAlong(d,b,c,sea,phase);
  let both = mix(globe.light,bank,share);
  let at = mix(globe.at*(1.-globe.light.a),away*(1.-bank.a),share)/max(1e-6,1.-both.a);
  return BankHit(both,at);
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = uniforms.fromScreen*vec4f(fragmentInputs.vUV*2.-1.,0.,1.);
  let d = normalize(p.xyz/p.w);
  let radius = uniforms.planetKm;
  let b = dot(uniforms.center,d);
  let h = uniforms.height*.001/radius;
  let c = h*(2.+h);
  let disc = b*b-c;
  var sea = -1.;
  if (b>0. && disc>=0.) { sea=c/max(1e-9,b+sqrt(disc)); }
  let local = columnShare(d,sea);
  let bank = skyBanks(d,b,c,sea,local,fragmentInputs.position.xy);
  let light = mix(clearAir,bank.light,uniforms.bankFade);
  let high = 9.5/radius;
  let kh = high*(2.+high);
  let dh = b*b-(c-kh);
  var ice = 0.;
  if (c>kh && b>0. && dh>0. && uniforms.bankFade>0.) {
    let t = (c-kh)/(b+sqrt(dh));
    let near = handed(t*radius*d);
    if (near<1.) {
      let n = normalize(t*d-uniforms.center);
      let g = fixedOn(n)*radius;
      let slant = max(.05,-dot(d,n));
      let seen = t*uniforms.finest*inverseSqrt(slant)*radius;
      let veil = .8*(1.-pow(1.-.55*iceAt(g,weatherAt(g,seen),seen),1./max(.3,slant)));
      ice = uniforms.bankFade*veil*smoothstep(0.,.003+3.*t*uniforms.finest,.5*dh)*(1.-near);
    }
  }
  var direct = 1.;
  if (sea>0.) {
    let n = normalize(sea*d-uniforms.center);
    direct=sunUnder(n,sea*uniforms.finest*inverseSqrt(max(.08,-dot(d,n)))*radius,sea*radius*d,local);
  }
  fragmentOutputs.fragData0 = light;
  fragmentOutputs.fragData1 = vec4f(bank.at*(1.-light.a),ice,direct,0.);
}
`


export const bankOnlyUniforms=['center','sun','advection','globeAxes','cloudOrigin','height','planetKm','closeBy','finest','bankFade','cloudReport',
  'cloudReady','climate','groundHaze','cloudDeck']
