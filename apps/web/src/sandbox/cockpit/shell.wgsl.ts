import { encodeNormal } from '../light/normal.wgsl.ts'
import { instruments } from './instruments.wgsl.ts'
import { hideRehearsal } from './travel.ts'

// Fit the cockpit in the vessel bake's thirty-unit visibility volume.
// The mesh transform removes this scale when the deck is installed.
export const bakeUnits = 11

const stock = /* wgsl */ `
varying local: vec3f;
varying outwardNormal: vec3f;
varying openSky: vec3f;
varying scatter: vec3f;
varying paint: vec4f;
varying finish: vec2f;
varying bezel: vec2f;
`

const vertexSource = /* wgsl */ `
${stock}
attribute position: vec3f;
attribute normal: vec3f;
attribute bent: vec3f;
attribute transfer: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
uniform stretch: vec3f;
uniform worldViewProjection: mat4x4f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
  vertexOutputs.local = input.position/${bakeUnits}.;
  vertexOutputs.outwardNormal = input.normal/uniforms.stretch;
  vertexOutputs.openSky = input.bent/uniforms.stretch;
  vertexOutputs.scatter = input.transfer;
  vertexOutputs.paint = input.color;
  vertexOutputs.finish = input.uv2;
  vertexOutputs.bezel = input.uv;
}
`

const fragmentSource = /* wgsl */ `
${stock}
${instruments}
${encodeNormal}
uniform power: f32;
uniform entry: f32;
uniform lights: array<vec4f,2>;
uniform tones: array<vec4f,2>;

fn opening(d: vec3f) -> f32 {
  return smoothstep(-.48,.45,.21*d.y-d.z)*smoothstep(-.6,.05,d.y);
}
fn lamp(kind: f32) -> f32 {
  return select(select(.15+.71*uniforms.power,.58,kind<3.5),.82,kind<2.5);
}

// Round-ended rails cast a penumbra onto the deck. Only evaluate once,
// shared between the primary sun and the single precomputed bounce.
fn shadow(p: vec3f, a: vec3f, b: vec3f, r: f32) -> f32 {
  let sun = uniforms.sun;
  let span = length(b-a);
  let axis = (b-a)/span;
  let d = p-a;
  let l = dot(sun,axis);
  let x = dot(d,axis);
  let t = (l*x-dot(d,sun))/max(.0001,1.-l*l);
  let foot = d-axis*clamp(x+l*t,0.,span);
  let depth = -dot(foot,sun);
  let edge = .0025+.018*max(depth,0.);
  let gap = length(foot+depth*sun)-r;
  return 1.-.94*smoothstep(.55*r,1.37*r,depth)*(1.-smoothstep(-edge,edge,gap));
}
fn exposure(p: vec3f) -> f32 {
  if (dot(uniforms.sunLight,uniforms.sunLight)<1e-8) { return 0.; }
  let beam = .526*uniforms.stretch.x;
  var lit = shadow(p,vec3f(-beam,.387,-.673),vec3f(beam,.387,-.673),.059);
  for (var i=-1; i<=1; i+=2) {
    let x = f32(i)*beam;
    lit *= shadow(p,vec3f(.85*x,-.319,-1.26),vec3f(1.068*x,.355,-.7),.036);
    if (p.y<-.225) { lit *= shadow(p,vec3f(.62*x,-.315,-1.09),vec3f(1.24*x,-.273,-.775),.032); }
  }
  return lit;
}

fn recessed(p: vec3f, n: vec3f, r: vec3f, rough: f32) -> vec3f {
  var light = vec3f(0.);
  for (var i=0; i<2; i++) {
    let bulb = uniforms.lights[i];
    let tone = uniforms.tones[i];
    let d = bulb.xyz*uniforms.stretch-p;
    let radius = bulb.w*bulb.w;
    let d2 = max(1e-7,dot(d,d));
    let strength = radius/(d2+radius);
    if (strength<.001) { continue; }
    let l = d*inverseSqrt(d2);
    let facing = .12+.88*saturate(dot(n,l));
    let reflection = pow(saturate(dot(l,r)),7./(.1+rough*rough));
    light += tone.rgb*lamp(tone.w)*strength*strength*(.125*facing+.35*reflection);
  }
  return light;
}

fn spill(p: vec3f, bezel: vec2f, n: vec3f, r: vec3f, metal: f32, rough: f32) -> vec3f {
  if (p.y>-.177 || abs(p.x)>.71 || p.z< -1.36) { return vec3f(0.); }
  let trim = bezel.x< -8.;
  let id = select(select(1.,-1.,bezel.x> -11.5),0.,bezel.x> -10.5);
  let side = select(select(sign(p.x),0.,abs(p.x)<.253),id,trim);
  let face = faceAt(side);
  let h = dot(p-face.origin,face.front);
  let uv = coordinates(p-h*face.front,face);
  let edge = length(max(abs(uv-.5)-vec2f(.442,.46),vec2f(0.)));
  let gap = select(length(vec2f(.32*edge,h)),bezel.y,trim);
  if (gap>.124 || (!trim && h<-.022)) { return vec3f(0.); }
  let toward = normalize((face.origin-p+face.front*.004)*uniforms.stretch);
  let facing = saturate(dot(n,toward));
  let spec = pow(saturate(dot(r,toward)),3.+6.*(1.-rough));
  let reach = select(ridge(gap,.049)*.31,ridge(gap,.021),trim);
  let c = emitted(uv,side);
  return c*c*reach*(.047+.16*facing+(.074+.43*metal)*spec);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let reveal = uniforms.reveal;
  ${hideRehearsal}
  let stock = input.local;
  let p = stock*uniforms.stretch;
  let v = normalize(uniforms.eye-p);
  let kind = input.finish.y;
  var n = normalize(input.outwardNormal);
  let coat = input.paint;
  let optic = kind>5.2 && kind<5.8;
  let rubber = kind>6.18 && kind<6.6;
  let matte = kind>6.65;
  let composite = kind>5.8;
  let variance = dot(dpdx(n),dpdx(n))+dot(dpdy(n),dpdy(n));
  let q = vec2f(stock.x+.31*stock.z,stock.y+.65*stock.z);
  let px = max(length(dpdx(q)),length(dpdy(q)));
  var metal = select(kind,.048,composite);
  var rough = input.finish.x;
  var body = pow(max(coat.rgb,vec3f(0.)),vec3f(2.2));
  var glow = vec3f(0.);
  var ao = .12+.88*pow(saturate(coat.a),.85);
  var lit = 0.f;
  if (kind>=1.99 && kind<5.1) {
    glow = 1.4*adopted(coat.rgb*lamp(kind));
    body = vec3f(.02);
    metal = 0.;
    rough = .4;
    ao = .2;
  } else {
    let frame = smoothstep(-.3,-.2,p.y);
    if (optic) {
      body = vec3f(.02,.03,.034);
      metal = 0.;
      rough = .06;
    } else {
      // Satin on the frame, coarser fabric below. Filter each in physical
      // space so the weave cannot strobe as the pilot leaves the seat.
      let fine = 1.-smoothstep(.00042,.0019,px);
      let mid = 1.-smoothstep(.002,.009,px);
      let wear = noise(q*27.+vec2f(12.,3.));
      let pigment = (noise(q*187.)-.5)*mid;
      let lip = smoothstep(.035,.43,variance)*smoothstep(.32,.75,pigment+.5)*metal;
      let satin = saturate(metal*1.52);
      var grit = 0.f;
      var line = 0.f;
      if (fine>0.) {
        grit = (hash(floor(q*1640.))-.5)*fine;
        line = (noise(q*vec2f(24.,1220.))-.5)*satin*fine;
        let t = normalize(cross(n,select(vec3f(1.,0.,0.),vec3f(0.,1.,0.),abs(n.x)>.96)));
        n = normalize(n+t*.038*grit+cross(n,t)*(.052*line+.05*pigment));
      }
      let contact = smoothstep(.45,.535,abs(stock.x))*smoothstep(.22,.29,-stock.y)*smoothstep(-.76,-.55,stock.z);
      let rub = smoothstep(.48,.82,wear)*satin*contact;
      rough = clamp(rough+.069*grit+.16*line+.19*pigment-.07*lip-.11*rub,.26,.92);
      rough = mix(rough,clamp(rough,.35,.73),frame);
      body *= 1.+.11*grit+.16*line+.14*(wear-.5)+.078*pigment;
      body += vec3f(.97,.91,.81)*(.045*rub+.028*lip*satin);
      body *= mix(1.25,1.7,saturate(metal));
      body *= 1.+.9*frame*(1.-body);
      if (composite) { rough = max(rough,select(.51,.59,rubber)); }
      if (matte) { body *= .5; rough = max(rough,.76); }
    }
    let reflected = reflect(-v,n);
    let openDir = normalize(input.openSky+1e-7);
    let key = saturate(dot(openDir,uniforms.sun));
    let sun = luminance(uniforms.sunLight);
    let access = mix(.42+.58*opening(openDir),.2+.8*opening(reflected),saturate(metal*1.2)*(1.-rough));
    ao = mix(ao,.35+.65*ao,frame);
    lit = exposure(p);
    glow = body*(1.-.66*metal)*input.scatter*sun*(.07+.22*key*lit);
    glow += recessed(p,n,reflected,rough)*select(1.,.055,matte)*(.12+body)*ao;
    glow += spill(stock,input.bezel,n,reflected,metal,rough);
    let side = .35+.65*saturate(.5-.5*n.z+.25*n.y);
    let sheen = pow(1.-saturate(abs(dot(n,v))),3.);
    glow += frame*ao*sun*vec3f(.86,.95,1.08)*side*(.055*(body+.05)+.03*sheen*(1.-.6*rough));
    glow += uniforms.entry*uniforms.entry*vec3f(1.,.215,.051)*(.29+1.85*frame*side)*(.2+.8*ao)*
            (body+.072+.16*sheen+mix(vec3f(.036),body,metal)*pow(saturate(-reflected.z),3.));
    glow += body*vec3f(.0032,.0042,.005)*ao;
    ao *= mix(access,.62+.38*access,frame);
  }
  fragmentOutputs.fragData0 = vec4f(encode(glow),0.);
  fragmentOutputs.fragData1 = encodeNormal(outward(n));
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(body)),rough);
  fragmentOutputs.fragData3 = vec4f(saturate(metal),lit,ao,select(9.,10.,optic)/255.);
}
`

export const shellSkin = { vertexSource, fragmentSource }
