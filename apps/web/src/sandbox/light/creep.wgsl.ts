import { cells, cell_m, gusty, grainSize } from './creep.ts'

/** Loose snow and sand blow just above the terrain. Resolve the four
 * nearest heights and the local slope before sampling any moving threads. */
export const drifting = /* wgsl */ `
var creepMap: texture_2d<f32>;
var creepGrain: texture_2d<f32>;
var creepGrainSampler: sampler;
uniform creepAt: vec4f;
uniform creepWind: vec4f;
uniform creepRun: vec2f;
uniform creepWay: array<vec4f,2>;
uniform creepShift: array<vec4f,2>;
uniform creepLifts: vec2f;
uniform creepJet: vec4f;
uniform creepBlown: vec2f;
const clearGround = vec4f(0.,0.,0.,1.);

fn threadNoise(q: vec2f, px: f32, size: vec2f, channel: i32) -> f32 {
  let lod = log2(max(1.,px*${grainSize}./size.y));
  return textureSampleLevel(creepGrain,creepGrainSampler,q/size,lod)[channel];
}
fn threads(q: vec2f, way: vec4f, run: vec4f, px: f32) -> f32 {
  let a = dot(q,way.xy);
  var c = dot(q,vec2f(-way.y,way.x))+run.y;
  let slow = vec2f(a+run.w,c);
  c += (threadNoise(slow,px,vec2f(720.),0)-.5)*7.+(threadNoise(slow,px,vec2f(240.),1)-.5)*1.1;
  let at = vec2f(a+run.x,c);
  return .36*threadNoise(at,px,vec2f(180.,10.),0)+.38*threadNoise(at,px,vec2f(360.,40.),1)
        +.26*threadNoise(vec2f(a+run.z,c),px,vec2f(60.,3.),1);
}
fn exhaust(q: vec2f, px: f32) -> f32 {
  let s = q-uniforms.creepJet.xy;
  let r = length(s);
  let a = r-uniforms.creepBlown.x;
  let pitch = px*19./max(r,4.);
  var c = atan2(s.y,s.x+1e-12)*19.09859;
  c += (threadNoise(vec2f(a,c),pitch,vec2f(360.,60.),0)-.5)*4.;
  let at = vec2f(a,c);
  return .36*threadNoise(at,pitch,vec2f(180.,10.),0)+.38*threadNoise(at,pitch,vec2f(360.,40.),1)
        +.26*threadNoise(at,pitch,vec2f(72.,3.),1);
}
fn weave(q: vec2f, px: f32, rule: f32) -> f32 {
  var sum = 0.;
  if (rule<1.) {
    for (var i=0; i<2; i++) {
      let way = uniforms.creepWay[i];
      if (way.z>.01) { sum += way.z*threads(q,way,uniforms.creepShift[i],px); }
    }
    sum *= 1.-rule;
  }
  if (rule>0.) { sum += rule*exhaust(q,px); }
  return sum;
}
fn wisps(q: vec2f, px: f32, rule: f32) -> f32 {
  var sum = .5*rule;
  for (var i=0; i<2; i++) {
    let way = uniforms.creepWay[i];
    if (way.z<=.01) { continue; }
    let run = uniforms.creepShift[i];
    let a = dot(q,way.xy)+run.z;
    var c = dot(q,vec2f(-way.y,way.x))+run.y;
    c += .8*threadNoise(vec2f(a,c),px,vec2f(36.,18.),1);
    sum += (1.-rule)*way.z*threadNoise(vec2f(a,c),px,vec2f(24.,1.5),0);
  }
  return mix(1.,.25+1.5*sum,1.-smoothstep(.03,.12,px));
}

fn creepOver(s: Surface, distanceM: f32, solid: bool, sunny: f32, lamplit: vec3f) -> vec4f {
  let at = uniforms.creepAt;
  // Beyond the useful radius of the 12 m height field even a small
  // error drapes the moving threads down entire walls of a valley.
  if (at.w<=0. || distanceM>=510.) { return clearGround; }
  let q = s.p.xz;
  let cell = ${(1 / cell_m).toFixed(6)};
  let g = (q-at.xy)*cell;
  let rim = min(min(g.x,g.y),${cells - 1}.-max(g.x,g.y));
  if (rim<=0.) { return clearGround; }
  let t = vec2i(g);
  let f = fract(g);
  let a = textureLoad(creepMap,t,0);
  let b = textureLoad(creepMap,t+vec2i(1,0),0);
  let c = textureLoad(creepMap,t+vec2i(0,1),0);
  let e = textureLoad(creepMap,t+1,0);
  let here = mix(mix(a,b,f.x),mix(c,e,f.x),f.y);
  let stock = here.yz*at.w*smoothstep(0.,8.,rim);
  let total = stock.x+stock.y;
  if (total<.01) { return clearGround; }
  let slope = vec2f(mix(b.x-a.x,e.x-c.x,f.y),mix(c.x-a.x,e.x-b.x,f.x))*cell;
  let height = s.p.y-at.z-here.x;
  let grade = length(slope);
  let grounded = solid && s.n.y>.35 && height<1.8+5.*grade;
  let over = select(max(0.,height-.15),0.,grounded);
  if (over>3. || grade>=1.55) { return clearGround; }

  let rise = max(.012,s.v.y-dot(slope,s.v.xz));
  let px = distanceM*.0018*inverseSqrt(clamp(rise,.03,1.));
  let wind = uniforms.creepWind;
  let tile = q+uniforms.creepRun;
  let gust = .6*threadNoise(tile,px,vec2f(720.),0)+.4*threadNoise(tile,px,vec2f(240.),1);
  let variation = mix(${gusty[0]},${gusty[1]},smoothstep(.2,.8,gust));
  var speed = wind.z*variation*clamp(1.+.9*dot(slope,wind.xy),.6,1.4);
  var rule = 0.;
  var left = 1.;
  let jet = uniforms.creepJet;
  if (jet.w>0.) {
    let delta = q-jet.xy;
    let r = max(.01,length(delta));
    let k = r/max(.0001,jet.z);
    let wash = delta/r*jet.w*pow(max(k,.3),-1.1)*smoothstep(0.,.3,k);
    let power = dot(wash,wash);
    rule = smoothstep(.2,.8,power/(power+wind.z*wind.z+.01));
    speed = length(wind.xy*speed+wash);
    let bare = max(.0001,uniforms.creepBlown.y);
    left = smoothstep(.2*bare,.7*bare,r);
    if (left<=0.) { return clearGround; }
  }
  let k = clamp((speed-uniforms.creepLifts)/7.,vec2f(0.),vec2f(1.5))*step(vec2f(.001),stock);
  let much = dot(k,stock);
  if (much<.004) { return clearGround; }
  let drive = much/total;
  let tall = mix(.05,.16,stock.x/total)+.22*drive;
  let path = tall/rise*exp(-over/tall)*(1.-exp(-rise*distanceM/tall));
  let low = .62-.15*min(1.,drive);
  let veil = .003+.1*max(0.,drive-.9);
  // Loose material circulates over the bed and thins on steep faces.
  // Apply visibility to optical depth, leaving the wind and grain phase
  // unchanged as the eye crosses the altitude or distance bands.
  let presence = (1.-wind.w)*(1.-smoothstep(235.,510.,distanceM))*(1.-smoothstep(.7,1.55,grade));
  let gain = (.7+.8*much)*left*presence;
  var sum = 0.;
  // Snow leaps higher than sand. In a gale the streamers close into a sheet.
  for (var j=0; j<3; j++) {
    let h = array<f32,3>(.2,.8,1.7)[j];
    let part = array<f32,3>(.4,.36,.24)[j];
    let strand = weave(q+s.v.xz*min(h*tall/rise,.8*distanceM),px,rule);
    let dense = smoothstep(low,low+.3,strand-.03*f32(j));
    sum += part*(dense*dense+veil);
  }
  if (px<.12) { sum *= wisps(q,px,rule); }
  let lost = 1.-exp(-path*sum*gain);
  var around = adopted(uniforms.fogTint);
  if (uniforms.skyMips>0.) {
    around = min(skyAt(vec3f(-s.v.x,-.35,-s.v.z),uniforms.skyMips-1.),vec3f(6.));
  }
  let sun = uniforms.sunward;
  let toward = max(0.,dot(-s.v,sun));
  let direct = uniforms.sunLight*sunny;
  let glow = dustGlow(-s.v)+uniforms.dustTone.rgb*(direct*.11+lamplit);
  let snow = vec3f(.84,.88,.93)*(around*1.1+direct*(.17+.1*toward*toward+.4*pow(toward,9.))+lamplit);
  var shade = 0.;
  if (sun.y>.02) {
    let pathSun = tall/max(.12,sun.y);
    let dense = smoothstep(low,low+.3,weave(q+sun.xz*(.6*pathSun),px,rule));
    let incidence = direct.g*sun.y*.3183;
    shade = mix(.2,.07,stock.x/total)*incidence/(incidence+lamplit.g+around.g+.0001)
           *smoothstep(.02,.2,sun.y)*(1.-exp(-pathSun*(dense*dense+veil)*gain))*exp(-over/tall);
  }
  return vec4f(mix(glow,snow,k.x*stock.x/much)*lost,(1.-lost)*(1.-shade));
}
`
