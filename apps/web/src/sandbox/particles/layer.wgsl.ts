import { airflow } from './airflow.wgsl.ts'
import { eddies, ink, jitter } from './ink.ts'
import { plotSampling } from './plots.ts'

export const cells = 160
export const span = cells * 2

// The same chart-anchored ring is advanced in three RGBA16F targets.
// Body holds optical depth, thickness and horizontal velocity. Way holds
// the two advected patterns. Bed holds airborne colour and lost ground.
const field = /* wgsl */ `
${eddies}
${plotSampling}
const CELLS = ${cells}.;
const SPAN = ${span}.;
const CELL = SPAN/CELLS;
uniform middle: vec4f;
uniform turn: vec4f;
var bodyMapSampler: sampler;
var bodyMap: texture_2d<f32>;
var wayMapSampler: sampler;
var wayMap: texture_2d<f32>;
var bedMapSampler: sampler;
var bedMap: texture_2d<f32>;
var landMapSampler: sampler;
var landMap: texture_2d<f32>;
fn bodyAt(uv: vec2f) -> vec4f { return textureSampleLevel(bodyMap,bodyMapSampler,uv,0.); }
fn wayAt(uv: vec2f) -> vec4f { return textureSampleLevel(wayMap,wayMapSampler,uv,0.); }
fn bedAt(uv: vec2f) -> vec3f { return textureSampleLevel(bedMap,bedMapSampler,uv,0.).rgb; }
fn landAt(uv: vec2f) -> vec4f { return plotAt(landMap,landMapSampler,uv); }
`

export const stepShader = /* wgsl */ `
${field}
${airflow}
uniform before: vec4f; // previous centre, seconds, chart altitude
uniform ride: vec4f; // phases and seeds
var toneMapSampler: sampler;
var toneMap: texture_2d<f32>;

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let middle = uniforms.middle;
  let before = uniforms.before;
  let turn = uniforms.turn;
  let ride = uniforms.ride;
  let ij = floor(input.position.xy);
  let k = ij-floor(middle.xy/CELL+.5)+CELLS*.5;
  let offset = (k-CELLS*floor(k/CELLS)-CELLS*.5+.5)*CELL;
  let site = middle.xy+offset;
  let here = middle.zw+offset;
  let dt = before.z;
  let at = vec2i(ij);
  let known = abs(site-before.xy);
  let distance = max(known.x,known.y);
  var velocity = vec2f(0.);
  var gone = 0.;
  if (distance <= SPAN*.5) {
    velocity = textureLoad(bodyMap,at,0).zw;
    gone = textureLoad(bedMap,at,0).a;
  }
  let land = landAt(site/SPAN);
  let cover = plotAt(toneMap,toneMapSampler,site/SPAN);

  // Follow the old velocity upstream. Cells outside the last chart are fresh.
  let source = site-velocity*dt;
  let far = abs(source-before.xy);
  var body = vec4f(0.);
  var way = vec4f(0.);
  var tone = cover.rgb;
  if (max(far.x,far.y) <= SPAN*.5-CELL) {
    body = bodyAt(source/SPAN);
    way = wayAt(source/SPAN);
    tone = bedAt(source/SPAN);
  }
  var amount = body.x;
  var thick = max(.3,body.y);

  // Near the ground wind loses speed, while exhaust keeps its momentum.
  let ground = land.x-before.w;
  let low = currentAt(vec3f(here.x,ground+.2+.2*thick,here.y));
  let high = currentAt(vec3f(here.x,ground+.4+.8*thick,here.y));
  var push = .5*(low.xz*mix(.5+.5*smoothstep(0.,7.,thick),1.,low.w)
    +high.xz*mix(.6+.4*smoothstep(0.,9.,thick),1.,high.w));
  let ruled = max(low.w,high.w);
  let fade = 1.-abs(2.*ride.xy-1.);
  let surge = (swirl(vec3f((site-way.xy+ride.z*37.)*.019,turn.z*.09)).rgb*fade.x
    +swirl(vec3f((site-way.zw+ride.w*53.)*.019,turn.z*.09+.37)).rgb*fade.y)/(fade.x+fade.y);
  let beat = smoothstep(.3,.7,surge.g);
  push = mix(push,push*(.5+beat)+vec2f(-push.y,push.x)*(surge.r-.5)*1.3,mix(.4,1.,ruled));
  var v = select(mix(body.zw,push,1.-exp(-dt*mix(.9,3.,ruled))),push,amount < 1e-4);

  // Divergence thins the layer. Eddies spread it laterally where winds meet.
  var spread = 0.;
  if (distance < SPAN*.5-2.*CELL) {
    let e = vec2f(CELL,0.);
    let E = bodyAt((site+e)/SPAN);
    let W = bodyAt((site-e)/SPAN);
    let S = bodyAt((site+e.yx)/SPAN);
    let N = bodyAt((site-e.yx)/SPAN);
    spread = (E.z-W.z+S.w-N.w)/(2.*CELL);
    let mixing = min(.6,dt*(.5+.12*length(v)+1.5*max(0.,-spread)*CELL)*clamp(thick,2.5,8.)*4./(CELL*CELL));
    let around = .25*(E+W+S+N);
    amount = mix(amount,around.x,mixing);
    thick = mix(thick,max(.3,around.y),mixing*step(1e-3,around.x));
    v = mix(v,around.zw,mixing*.5);
    let beside = .25*(wayAt((source+e)/SPAN)+wayAt((source-e)/SPAN)
      +wayAt((source+e.yx)/SPAN)+wayAt((source-e.yx)/SPAN));
    way = mix(way,beside,min(.6,dt*9.));
  }
  let squeeze = exp(-dt*clamp(spread,-1.1,2.5)*select(1.,1.-smoothstep(4.,13.,thick),spread<0.));
  amount *= squeeze;
  let speed = length(v);
  thick = thick*squeeze+dt*(.075*speed+.25+1.6*ruled*(1.-ruled))*(1.-smoothstep(8.,18.,thick));
  amount *= exp(-dt*(.035+.16/max(1.,thick)*(1.-smoothstep(3.,12.,speed))+.06*smoothstep(7.,18.,thick)));

  // Only sample the extra two tearing patterns where the foot of the jet
  // can actually dislodge material. Steam still rises over a clean bed.
  let foot = currentAt(vec3f(here.x,ground+.3,here.y));
  let rush = length(foot.xz-uniforms.airWind.xz);
  var torn = 0.;
  if (foot.w >= .2 && land.y > 0. && rush > land.z && gone < 1.) {
    let over = clamp((rush*rush)/(land.z*land.z)-1.,0.,7.);
    let patches = dot(vec2f(swirl(vec3f((site-way.xy+ride.z*37.)*.047,turn.z*.13)).r,
      swirl(vec3f((site-way.zw+ride.w*53.)*.047,turn.z*.13+.5)).r),fade)/(fade.x+fade.y)*1.25;
    torn = dt*.022*over*land.y*(1.-gone)*(.25+1.4*patches*patches)*(.15+1.7*beat*beat);
    if (land.w > 0.) { gone = min(1.,gone+torn/land.w); }
    torn *= cover.a;
  }
  let mist = dt*turn.w*foot.w*foot.w*.05*smoothstep(2.,9.,rush);
  let more = torn+mist;
  if (more > 0.) {
    let raised = (cover.rgb*torn+vec3f(.86,.88,.9)*mist)/more;
    let share = more/(amount+more);
    tone = mix(tone,raised,share);
    thick = mix(thick,.45,share);
    amount += more;
  }
  if (amount < 2e-4) { amount = 0.; thick = .45; tone = cover.rgb; }
  way += vec4f(v,v)*dt/(1.+pow(speed/60.,2.));
  way *= 1.-turn.xxyy;
  fragmentOutputs.fragData0 = vec4f(min(amount,30.),clamp(thick,.3,18.),v);
  fragmentOutputs.fragData1 = clamp(way,vec4f(-400.),vec4f(400.));
  fragmentOutputs.fragData2 = vec4f(tone,gone);
}
`

export const seeShader = /* wgsl */ `
${field}
${jitter}
var surfaceGuide: texture_2d<f32>;
uniform observer: mat4x4f;
uniform lens: vec4f;
uniform bounds: vec4f; // origin altitude, ground extremes and frame
uniform sunward: vec3f;
uniform sunLight: vec3f;
uniform skyLight: vec3f;
uniform flameAt: vec3f;
uniform flameLight: vec3f;
uniform airTint: vec3f;
uniform fog: f32;
uniform churn: f32;

fn mapAt(p: vec2f) -> vec2f { return (p-uniforms.middle.zw+uniforms.middle.xy)/SPAN; }

// Two interleaved billows travel with the air. Compressed patterns fade
// toward their mean to avoid rows of bright specks.
fn billow(site: vec2f, q: vec2f, up: f32, way: vec4f, fine: bool) -> f32 {
  let turn = uniforms.turn;
  let w = 1.-abs(2.*turn.xy-1.);
  let a = q-way.xy+turn.z*37.;
  let b = q-way.zw+turn.w*53.;
  let rise = up*1.5-uniforms.churn;
  let A = swirl(vec3f(a.x,rise,a.y)*.034);
  let B = swirl(vec3f(b.x,rise,b.y)*.034);
  let n = A.g*w.x+B.g*w.y;
  if (!fine) { return smoothstep(.2,.8,n); }
  let C = swirl(vec3f(a.x,rise*1.3,a.y)*.121+A.r*.16);
  let D = swirl(vec3f(b.x,rise*1.3,b.y)*.121+B.r*.16);
  let m = mapAt(site);
  let s = way-wayAt(m-vec2f(CELL/SPAN,0.));
  let t = way-wayAt(m-vec2f(0.,CELL/SPAN));
  let tight = sqrt(vec2f(dot(s.xy,s.xy)+dot(t.xy,t.xy),dot(s.zw,s.zw)+dot(t.zw,t.zw)))/CELL;
  let k = w*(1.-smoothstep(vec2f(.35),vec2f(1.2),tight));
  let rest = .5*(1.-k.x-k.y);
  return smoothstep(.22,.78,n*.62+(C.g*k.x+D.g*k.y+rest)*.26+(C.b*k.x+D.b*k.y+rest)*.12);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let size = vec2f(textureDimensions(surfaceGuide));
  let ndc = input.position.xy/size*2.-1.;
  let eye = uniforms.observer[3].xyz;
  let d = (uniforms.observer*vec4f((ndc+uniforms.lens.zw)/uniforms.lens.xy,-1.,0.)).xyz;
  let unit = length(d);
  let behind = abs(textureLoad(surfaceGuide,vec2i(input.position.xy),0).z);
  let bounds = uniforms.bounds;
  let middle = uniforms.middle;
  let low = vec3f(middle.z-SPAN*.5+4.,bounds.y,middle.w-SPAN*.5+4.);
  let high = vec3f(middle.z+SPAN*.5-4.,bounds.z+50.,middle.w+SPAN*.5-4.);
  let inv = 1./(d+select(vec3f(0.),vec3f(1e-6),abs(d)<vec3f(1e-6)));
  let entry = min((low-eye)*inv,(high-eye)*inv);
  let exit = max((low-eye)*inv,(high-eye)*inv);
  let t0 = max(.5,max(entry.x,max(entry.y,entry.z)));
  let t1 = min(select(1e4,behind,behind>0.),min(exit.x,min(exit.y,exit.z)));
  var sum = vec3f(0.);
  var clear = 1.;
  let sun = uniforms.sunward;
  let g = dot(normalize(d),sun);
  let forward = .8+1.5*pow(max(0.,g),6.);
  var t = t0+jitter(input.position.xy,bounds.w)*(1.2+.03*t0)/unit;
  for (var i=0; i<52; i++) {
    if (t >= t1 || clear < .02) { break; }
    let p = eye+d*t;
    var uv = mapAt(p.xz);
    let up = p.y+bounds.x-landAt(uv).x;
    // Fold the outline where a low ray grazes the edge of a cloud.
    if (up < 30.) {
      let q = uv*SPAN;
      let fold = swirl(vec3f(q.x,up-uniforms.churn,q.y)*.045).rgb-.5;
      uv += fold.xz*(4.+7.*smoothstep(0.,6.,up))/SPAN;
    }
    let body = bodyAt(uv);
    let thick = max(.45,body.y);
    let top = thick*2.8;
    var stride = 1.4+.035*t*unit;
    if (body.x < .0015 || up > top) {
      t += max(stride,(up-top)*.6)/unit;
      continue;
    }
    stride = min(stride,max(.3+.006*t*unit,.38*thick));
    let way = wayAt(uv);
    let h = max(0.,up)/thick;
    let puff = billow(p.xz,uv*SPAN,up,way,true);
    let rise = h/(.45+1.15*puff);
    let dense = exp(-rise*rise*1.1)*1.18;
    let eaten = smoothstep(0.,.5,dense-(1.-puff)*(.3+.6*min(1.,h)));
    let rho = body.x/thick*eaten*2.6;
    if (rho > 1e-4) {
      let gap = min(stride/unit,t1-t)*unit;
      let hold = 1.-exp(-rho*gap);
      let above = body.x*exp(-1.6*h*h)*(1.-.55*min(1.,h));
      let relief = billow(p.xz+sun.xz*thick*.5,uv*SPAN+sun.xz*thick*.5,up+sun.y*thick*.5,way,false);
      let tau = (above/max(.16,sun.y)*.55+rho*thick*.5)*(.35+1.3*relief);
      let direct = .62*exp(-tau)+.38/(1.+.4*tau);
      let tone = bedAt(uv);
      var light = uniforms.sunLight*.3183*direct*forward+uniforms.skyLight*(.55+.45*exp(-above*.6))*(.75+.4*puff);
      light += uniforms.skyLight*.35*tone*tone*tone*tone;
      let f = uniforms.flameAt-p;
      light += uniforms.flameLight/(dot(f,f)+4.)*.3183*exp(-rho*2.);
      let seen = mix(uniforms.airTint,tone*light,exp(-pow(uniforms.fog*t,2.)));
      sum += clear*hold*seen;
      clear *= 1.-hold;
    }
    t += stride/unit;
  }
  fragmentOutputs.color = vec4f(sum,1.-clear);
}
`

export const dustCover = {
  vertexSource: /* wgsl */ `
attribute position: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(input.position.xy,0.,1.);
}
`,
  fragmentSource: /* wgsl */ `
${ink}
var cloudSampler: sampler;
var cloud: texture_2d<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let uv = input.position.xy*.5/vec2f(textureDimensions(cloud));
  let c = textureSampleLevel(cloud,cloudSampler,uv,0.);
  if (c.a < .003) { discard; }
  fragmentOutputs.color = body(c.rgb/c.a,c.a);
}
`,
}
