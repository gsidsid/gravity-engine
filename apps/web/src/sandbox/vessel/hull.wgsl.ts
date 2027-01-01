import { encodeNormal } from '../light/normal.wgsl.ts'
import { wear } from '../light/wear.wgsl.ts'
import { lettering } from '../light/ink.wgsl.ts'
import { foldVertex } from './folds.ts'
import { scarFragment } from './scars.ts'
import { coverage } from './reveal.ts'
import { dock } from './station.wgsl.ts'

const surface = /* wgsl */ `
varying outward: vec3f;
varying local: vec3f;
varying paint: vec4f;
varying detail: vec4f;
#ifndef STATION
varying sheet: vec3f;
uniform hullPixel: vec3f;
#endif
`

const vertexSource = /* wgsl */ `
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
uniform worldViewProjection: mat4x4f;
${surface}
struct Skin { point: vec3f, normal: vec3f }
#ifndef STATION
attribute plate: vec3f;
${foldVertex}
#endif
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
#ifdef STATION
  let skin = Skin(input.position,input.normal);
#else
  let skin = fold(input.position,input.normal);
  vertexOutputs.sheet = input.plate;
#endif
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(skin.point,1.);
  vertexOutputs.local = input.position;
  vertexOutputs.outward = skin.normal;
  vertexOutputs.paint = input.color;
  vertexOutputs.detail = vec4f(input.uv,input.uv2);
#ifndef STATION
  if (input.uv.x == -1. && input.uv.y > 0. && input.uv2.y == 4.) {
    // A diameter of .8 raster pixels bridges moving jitter samples.
    // Limit the radius to twice the original even far from the camera.
    let r = input.uv.y;
    let p = vertexOutputs.position;
    let wide = clamp(.4*p.w*uniforms.hullPixel.z,r,2.*r);
    // Differentiate the perspective divide along the folded normal.
    // Only the silhouette moves. Keep the original depth and w.
    let delta = uniforms.worldViewProjection*vec4f(skin.normal*(wide-r),0.);
    vertexOutputs.position = vec4f(p.xy+delta.xy-p.xy*(delta.w/max(.1,p.w)),p.zw);
    vertexOutputs.detail.y = r/wide;
  }
#endif
}
`

// Work in metres on the undeformed skin. The same derivative that filters
// the joints fades out fasteners and scratches before they can shimmer.
// Damage is independent of this budget and stays legible at chase distance.
const plating = /* wgsl */ `
${wear}
${scarFragment}
${coverage}
uniform power: f32;
uniform linerHeat: f32;
uniform driveMount: vec4f;
uniform pieceFrame: vec2f;

fn platingAt(skin: Finish, p: vec3f, uv: vec2f, sheet: vec3f, ceramic: bool,
             mark: Scar, px: f32, sides: mat2x3f) -> Finish {
  var s = skin;
  let side = vec3f(p.xy,abs(p.z));
  let stern = 1.-smoothstep(-11.6,-6.6,p.x);
  let jet = max(max(lamp(side,vec3f(-5.95,1.6,5.87),.62),lamp(side,vec3f(-5.95,-1.6,5.87),.62)),
                max(lamp(side,vec3f(8.825,0.,2.6),.62),lamp(side,vec3f(-9.64,1.7,4.55),.62)));
  let stain = weathered(p*vec3f(.7,1.,1.)+sheet.z*3.1,px);
  let alloy = smoothstep(.3,.6,s.metal);
  let heat = saturate(stern*(.26+.48*stain)+.89*jet);
  s.base *= (.89+.22*stain)*mix(vec3f(1.),temper(heat),.14+.48*alloy);
  s.rough += (stain-.5)*.15;
  s.ao *= 1.-.44*jet;
  var edge = 0.f;
  var lot = .5f;
  if (all(sheet.xy>vec2f(.05))) {
    let pitch = select(vec2f(.82,.56),vec2f(.216,.162),ceramic);
    let n = max(vec2f(1.),round(sheet.xy/pitch));
    let unit = sheet.xy/n;
    let course = floor(uv.y*n.y);
    let offset = select(0.,hash(vec2f(course,sheet.z)),ceramic);
    let q = uv*n+vec2f(offset,0.);
    let f = fract(q);
    let edge2 = min(min(f,1.-f)*unit,min(uv,1.-uv)*sheet.xy);
    let d = min(edge2.x,edge2.y);
    let id = floor(q)+sheet.z*7.3;
    let fade = 1.-smoothstep(.12,.55,px/min(unit.x,unit.y));
    lot = mix(.5,hash(id),fade);
    edge = 1.-smoothstep(.002,.034,d);
    let w = select(.0017,.0014+lot*.0011,ceramic);
    let cut = saturate((w-d)/px+.5)*min(1.,2.*w/px);
    s.base *= (1.+(lot-.5)*select(.115,.26,ceramic))*(1.-.76*cut-.105*edge*fade);
    s.rough += (lot-.5)*.17+.12*edge*fade;
    s.ao *= 1.-.6*cut;
    let near = 1.-smoothstep(.006,.032,px);
    if (near>0.) {
      let dir = select(vec2f(0.,1.),vec2f(1.,0.),edge2.x<edge2.y)*sign(.5-f);
      let lip = exp(-abs(d-.006)*330.);
      s.n += sides*dir*(.2*lip-.14*cut)*near;
      if (!ceramic && d<.048) {
        let run = select(f.x*unit.x,f.y*unit.y,edge2.x<edge2.y);
        let r = length(vec2f(d-.022,(fract(run/.085)-.5)*.085));
        let head = near*(1.-smoothstep(.003,.005+px,r))*min(1.,.009/px);
        s.base = mix(s.base,vec3f(.135,.123,.103),head);
        s.metal = mix(s.metal,.84,head);
        s.rough = mix(s.rough,.38,head);
      }
    }
  }
  if (px<.1) {
    let film = weathered(p*vec3f(1.1,8.,8.)+11.,px*11.);
    s.base *= 1.-.27*(film-.5);
    s.rough += (film-.5)*.18;
    if (px<.015) {
      let scratch = mottling(p*vec3f(51.,73.,73.))-.5;
      let amount = scratch*(1.-smoothstep(.003,.015,px));
      s.rough += .12*amount;
      s.n += vec3f(.058,-.054,.035)*amount;
    }
  }
  s.base *= (1.-.86*saturate(mark.soot))*(1.-.29*mark.damage);
  s.rough += .16*mark.damage+.11*mark.soot;
  let loss = max(mark.damage,mark.hit);
  if (loss>0.) {
    // A subpixel panel joint should not switch a patch between
    // paint and torn metal as the display jitters over the seam.
    let seam = edge*(1.-smoothstep(.013,.052,px));
    let torn = loss+.27*(stain-.5)+.3*(lot-.5)+seam*.21;
    let roughness = weathered(p*12.,px*12.);
    let rip = smoothstep(.43,.65,torn+.33*(roughness-.5));
    let under = mix(vec3f(.18,.14,.088),vec3f(.018,.012,.01),smoothstep(.7,.91,torn));
    s.base = mix(s.base,under,rip);
    s.metal = mix(s.metal,.76,rip);
    s.ao *= 1.-.63*rip;
    // A contact peels the coating back to a rough lip of bare alloy.
    // Persistent mechanical scars are not enduring light sources.
    let lip = smoothstep(.13,.56,mark.hit)*(1.-smoothstep(.57,.86,mark.hit));
    s.base = mix(s.base,vec3f(.38,.347,.286)*(.71+.44*roughness),lip);
    s.rough = mix(s.rough,.32,lip);
    s.metal = mix(s.metal,.88,lip);
  }
  return s;
}

// The gas lights the liner immediately. Residual heat outlives the flame.
fn boreRadiance(p: vec3f, attached: bool) -> vec3f {
  let side = vec3f(p.xy,abs(p.z));
  let exit = select(2u,select(1u,0u,p.z>0.),side.z>2.4);
  let power = select(uniforms.power,uniforms.driveMount[exit],uniforms.driveMount.w>0.);
  let l = select(0.,uniforms.linerHeat,attached);
  if (power<=0. && l<=0.) { return vec3f(0.); }
  let q = select((side-vec3f(-10.15,0.,0.))/.68,(side-vec3f(-12.,0.,4.55))/1.11,side.z>2.4);
  let depth = smoothstep(.02,.83,q.x);
  let core = 1.-smoothstep(.025,.69,dot(q.yz,q.yz));
  let ember = vec3f(.28,.047+.024*l*l,.008)*l*l*l*(.15+.85*depth);
  let gas = mix(vec3f(.026,.16,.60),vec3f(.69,.84,1.),core);
  return ember+gas*power*(.33+1.15*depth+3.35*core);
}
`
const fragmentSource = /* wgsl */ `
${surface}
${encodeNormal}
${lettering}
uniform world: mat4x4f;
uniform beacon: f32;
struct Finish {
  base: vec3f, rough: f32, metal: f32, ao: f32, n: vec3f, glow: vec3f, id: f32
}
fn lamp(p: vec3f, origin: vec3f, width: f32) -> f32 {
  let r = (p-origin)/width;
  let d = 1.+dot(r,r);
  return 1./(d*d);
}
#ifdef STATION
${dock}
#else
${plating}
#endif

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let p = input.local;
  let detail = input.detail;
  let kind = abs(detail.w);
  let ceramic = kind>1. && kind<1.5;
  let metal = select(min(kind,.96),.111,ceramic);
  let body = normalize(input.outward);
  var s = Finish(input.paint.rgb,detail.z,metal,input.paint.a,body,vec3f(0.),1.);
  let dx = dpdx(p);
  let dy = dpdy(p);
  let px = max(.00001,.5*(length(dx)+length(dy)));
#ifdef STATION
  let frame = 0.;
  s = stationAt(s,p,detail.xy,kind,px);
#else
  let attached = uniforms.pieceFrame.x<.5;
  let frame = select(uniforms.pieceFrame.x,1.,attached);
  let uv = detail.xy;
  let ux = dpdx(uv);
  let uy = dpdy(uv);
  if (attached) {
    testHullCoverage();
  }
  s.base = pow(max(s.base,vec3f(0.)),vec3f(2.2));
  let mark = scarOf(p,body,px,uniforms.pieceFrame.y,kind>2.5 && kind<3.125);
  if (uv.x>=0.) {
    // Jittered paint samples reconstruct on the display grid. Keep the
    // original derivatives for the finish, damage and plating underneath.
    let ink = readPrint(inkMap,inkFar,inkFarSampler,uniforms.inkGrid,uniforms.inkPlace,
                        vec2f(128.),uv,ux*uniforms.hullPixel.x,uy*uniforms.hullPixel.y);
    if (ink.a<.42 || max(mark.damage,mark.hit)+.5*weathered(p*2.3,px*2.3)>.78) { discard; }
    s.base = ink.rgb/ink.a;
    s.metal = .08;
    s.rough = .56;
  }
  let side = vec3f(p.xy,abs(p.z));
  if (kind>3.5) {
    let signal = select(1.,.69+uniforms.power*.73,kind>4.5);
    let k = select(signal,.56+.8*uniforms.beacon,kind>5.5);
    // Conserve emitted power per length along an exposed strip.
    let energy = select(1.,detail.y,detail.x> -1.5 && detail.x<0. && detail.y>0.);
    s = Finish(vec3f(.1),.3,0.,1.,body,s.base*k*k*6.*energy,1.);
  } else if (kind>2.5) {
    let pane = kind<3.125;
    let chip = select(0.,mark.chip,pane);
    s = Finish(vec3f(.01,.013,.016)+chip*vec3f(.27,.31,.35),
               select(.12,.02,pane)+.68*chip,0.,s.ao,body,s.glow,2.);
  } else {
    if (kind>1.5) {
      let k = p*vec3f(21.,23.,23.);
      if (px<.05) {
        let folds = vec3f(mottling(k),mottling(k+19.),mottling(k+43.))-.5;
        s.n += folds*.95*(1.-smoothstep(.01,.05,px));
      }
      s.base *= vec3f(1.25,.75,.295)*(1.-.85*mark.soot);
      s.rough = .3;
      s.metal = .95;
    } else {
      let q = vec2f(-uv.x-select(2.,5.,uv.x< -4.),uv.y);
      var sides = mat2x3f();
      let det = ux.y*uy.x-ux.x*uy.y;
      if (abs(det)>1e-14 && px<.032) {
        let a = (dx*uy.y-dy*ux.y)*sign(det);
        let b = (dx*uy.x-dy*ux.x)*sign(det);
        sides = mat2x3f(a/max(length(a),1e-9),b/max(length(b),1e-9));
      }
      s = platingAt(s,p,q,input.sheet,ceramic,mark,px,sides);
    }
    s.n += mark.bump;
  }
  if (detail.w<0.) {
    if (attached) { s.glow += boreRadiance(p,true); }
  }
  let nav = select(vec3f(1.,.043,.01),vec3f(.028,.85,.62),p.z>0.);
  s.glow += nav*(.023+.36*uniforms.beacon)*lamp(side,vec3f(-9.65,4.381,6.34),.363)*s.base;
  s.glow += vec3f(1.,.55,.21)*s.base*(.55*lamp(side,vec3f(-8.238,2.753,5.65),.55)+.2*lamp(side,vec3f(-8.098,2.327,1.448),.45));
  let reach = p.x-6.2;
  if (reach>-.12 && reach<2.51) {
    let w = (p.y-.537+.341*reach)/(.078+.42*max(.0,reach));
    let d = side.z-2.476;
    let beam = smoothstep(-.12,.18,reach)*(1.-smoothstep(.64,2.51,reach));
    s.glow += vec3f(1.,.62,.3)*s.base*beam*.22*exp(-w*w-19.*d*d);
  }
  // Disconnected optical strips, beacons and drive liners are unpowered.
  // A local gouge can also sever a strip without releasing the wing.
  s.glow *= select(0.,1.-smoothstep(.34,.9,max(mark.hit,mark.damage)),attached);
  // Residual propellant feeds only the separated nozzle, never its
  // beacons or navigation strips. The worker owns the cutoff.
  if (detail.w<0. && !attached && uniforms.driveMount.w>0.) { s.glow = boreRadiance(p,false); }
#endif
  let r = uniforms.world;
  let n = normalize(mat3x3f(r[0].xyz,r[1].xyz,r[2].xyz)*s.n);
  let nx = dpdx(n);
  let ny = dpdy(n);
  let variance = min(.18,.25*(dot(nx,nx)+dot(ny,ny)));
  let rough = sqrt(sqrt(saturate(pow(max(0.,s.rough),4.)+variance)));
  fragmentOutputs.fragData0 = vec4f(pow(max(s.glow,vec3f(0.)),vec3f(1./2.2)),0.);
  fragmentOutputs.fragData1 = encodeNormal(n);
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(s.base)),rough);
  fragmentOutputs.fragData3 = vec4f(s.metal,1.,.5+.5*s.ao,(s.id+8.*frame)/255.);
}
`

export const hull = { vertexSource, fragmentSource }
