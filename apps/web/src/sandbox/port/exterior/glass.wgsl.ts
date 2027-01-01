import { decodeNormal } from '../../light/normal.wgsl.ts'
import { bays, litShare } from '../../light/rooms.ts'
import { roomProjection } from '../../light/rooms.wgsl.ts'

/** Windows cover several exact bays per survey face. A room can span
 * multiple bays. Its power and colour follow the physical light survey. */
export const windows = /* wgsl */ `
fn baySize(id: i32) -> vec2f {
  switch id {
${Object.entries(bays).map(([id,[w,h]]) => `    case ${id}: { return vec2f(${w},${h}); }`).join('\n')}
    default: { return vec2f(0.); }
  }
}
#ifdef PANES
#ifndef PROFILE_PANES
${decodeNormal}
#endif
uniform mist: vec3f;
uniform wet: vec2f;
${roomProjection}

fn roomLamp(id: vec2f) -> f32 {
  let usage = hash(id+41.7);
  var gain = 1.;
  if (usage>=.6 && usage<.88) { gain=select(select(.7,.32,usage<.8),.55,usage<.72); }
  return step(${(1-litShare).toFixed(2)},hash(id+23.))*gain*(.65+.6*hash(id+61.));
}

fn glass(uv: vec2f, size: vec2f, unit: vec2f, pixel: vec2f, eye: vec3f, n: vec3f, paint: vec3f) -> Finish {
#ifdef PROFILE_PANES
  let across = vec3f(fragmentInputs.paneDirection.x,0.,fragmentInputs.paneDirection.y);
  let up = vec3f(0.,1.,0.);
#else
  let across = octDecode(fragmentInputs.paneAxes.xy);
  let up = octDecode(fragmentInputs.paneAxes.zw);
#endif
  let many = max(vec2f(1.),floor(size/unit+.5));
  let span = size/many;
  let g = clamp((vec2f(uv.x,1.-uv.y)-vec2f(.02,.025))/vec2f(.96,.95),vec2f(0.),vec2f(.99999))*many;
  let cell = floor(g);
  let p = fract(g)*span;
  let px = max(vec2f(.00001),pixel*size/vec2f(.96,.95));
  let seed = fragmentInputs.paneFace.x;
  let face = vec2f(seed,(seed*7.)%97.);
  let tag = cell+face;
  let r = vec3f(hash(face),hash(face+3.1),hash(face+8.7));
  let tall = span.y>2.6;
  let rail = .032+.02*r.y;
  let lo = vec2f(rail,select(.06,.09+.42*step(.35,r.z),tall));
  let hi = span-vec2f(rail,select(.06,.5,tall));
  let view = vec3f(dot(eye,across),dot(eye,up),clamp(dot(eye,n),.03,1.));
  let sun = vec3f(dot(uniforms.sun,across),dot(uniforms.sun,up),dot(uniforms.sun,n));
  let recess = .1+.09*r.x;
  let shift = -recess*view.xy/view.z;
  let foot = px/span;
  let fade = smoothstep(.29,.91,max(foot.x,foot.y));
  let weight = select(.25,.16,tall);
  let seal = .011+.05*mix(step(hash(tag+6.),weight),weight,fade);
  let low = clamp(max(lo,lo+seal-shift),vec2f(0.),span);
  let high = max(low,min(hi,hi-seal-shift));
  var opening = coverage(g,low/span,high/span,foot);
  if (tall && r.z>.55) {
    let split = mix(lo.y,hi.y,select(.74,.3,r.z>.8))-shift.y;
    let a = clamp(split-.022-seal,low.y,high.y);
    let b = clamp(split+.022+seal,low.y,high.y);
    opening.y -= coverage(g,vec2f(0.,a/span.y),vec2f(1.,b/span.y),foot).y;
  }
  let visible = saturate(opening.x*opening.y);
  let frame = select(select(vec3f(.121,.086,.062),vec3f(.17,.19,.197),r.y<.78),vec3f(.035,.042,.044),r.y<.5);
  let panel = mix(vec3f(.043,.05,.056),paint*.42,.25+.18*r.z);
  let trim = 1.-coverage(g,lo/span,max(lo,hi)/span,foot).y;
  let outside = mix(frame,panel,saturate(trim/max(.001,1.-visible)));
  let tint = select(select(vec3f(.5,.61,.69),vec3f(.62,.76,.7),r.x<.62),vec3f(.84,.91,.87),r.x<.4);
  var s = surface(mix(outside,.077*mix(vec3f(1.),tint,.4)+.009,visible),n);
  s.rough = mix(.49,.058+.052*fade,visible);
  s.metal = mix(.24,.942,visible);
  s.sky = mix(.79,.953,visible);
  s.kind = select(1.,2.,visible>.5);
  if (visible <= 0.) { return s; }

  let perRoom = select(3.,2.+floor(3.*hash(vec2f(cell.y,seed))),tall);
  let first = floor(cell.x/perRoom);
  let count = min(perRoom,many.x-first*perRoom);
  let id = vec2f(first,cell.y)+face;
  let extent = vec3f(span.x*count,span.y+select(1.35,-.32,tall),4.2+3.2*hash(id+2.));
  let origin = p+shift+vec2f((cell.x-first*perRoom)*span.x,select(.85,0.,tall));
  let hue = hash(id+17.3);
  let bulb = select(select(vec3f(1.03,.65,.34),vec3f(1.,.81,.62),hue>.3),vec3f(.71,.90,1.05),hue>.62);
  let lamps = roomLamp(id);
  var inside = interior(Room(origin,extent,id,lamps,bulb),view,sun,px);
  let blind = hash(id+31.);
  let drop = select(hash(id+37.),hash(tag+4.4),hash(tag+3.3)>.7);
  let cloth = smoothstep(-.5,.5,(p.y+shift.y-hi.y+drop*drop*1.05*(hi.y-lo.y))/px.y);
  let shade = mix(select(0.,cloth*select(1.,.53,blind>.72),blind>.42),.149,fade);
  let sunlit = max(0.,sun.z);
  inside = mix(inside,vec3f(.39,.37,.345)*(bulb*lamps*.109+.23*sunlit+.11*smoothstep(-.09,.22,uniforms.sun.y)),shade);
  let trans = .96*(1.-pow(1.-view.z,5.));
  s.light = visible*inside*tint*trans*trans*trans;
  if (sun.z>.02) {
    let ray = p+shift+recess*sun.xy/sun.z;
    let openingSun = rect(ray-.5*(hi+lo),max(vec2f(0.),.5*(hi-lo)),px);
    s.sun = mix(1.,mix(openingSun,.8,fade),visible);
  }
  var lean = (vec2f(hash(tag),hash(tag+5.3))-.5)*vec2f(.009,.007);
  if (uniforms.wet.x>0. && px.x<.045 && px.y<.045) {
    let runoff = p*vec2f(52.,8.)+vec2f(tag.x,uniforms.wet.y);
    let trail = vec2f(noise(runoff),noise(runoff+4.))-.5;
    lean += trail*.032*uniforms.wet.x*(1.-smoothstep(.002,.045,max(px.x,px.y)));
  }
  s.normal = normalize(n+(across*lean.x+up*lean.y)*visible*(1.-fade));
  return s;
}
#endif
`
