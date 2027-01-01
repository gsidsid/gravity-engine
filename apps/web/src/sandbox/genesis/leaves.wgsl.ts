import { natural } from '../land/foliage.wgsl.ts'
import { leafSurface } from '../land/planting.wgsl.ts'
import { growth, plantData, rootedGrove } from './growth.wgsl.ts'
import { leafMesh } from './leafMesh.wgsl.ts'
import { grown } from './natives.ts'
import { snowOnPlant } from './plant.wgsl.ts'
import { brush, far, side, views } from './sprigs.ts'
import { bunchDetail, leafCore } from './sprigs.wgsl.ts'
import { bladeShape } from './twig.wgsl.ts'

const shared = plantData + /* wgsl */ `
varying sheet: vec4f;
flat varying edge: vec2f;
flat varying form: vec4f;
flat varying needle: vec4f;
`

const vertexSource = shared + growth + rootedGrove + leafMesh
const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${natural}
${leafCore}
${bunchDetail}
${bladeShape}

fn insideLeaf(v: f32, u: f32, r: vec4f, q: vec4f) -> f32 {
  let lobes = fragmentInputs.edge.y;
  if (lobes <= 0.) {
    if (u < 0. || u > 1.) { return -.1; }
    let side = select(fract(r.w*7.31),r.w,v > 0.);
    return bladeHalf(u,side,fragmentInputs.cut,r) - abs(v);
  }
  // Three pairs of lobes rising from the stalk of a single leaf.
  var p = vec2f(v,u - .2);
  var best = .13 - length(p);
  p.x = abs(v)*select(1. - .1*(r.x - .5),1. + .1*(r.x - .5),v > 0.);
  for (var i = 0; i < 3; i++) {
    let a = select(select(1.72 + .2*(r.z - .5),.82 + .12*(r.y - .5),i == 1),0.,i == 0);
    let span = select(select(.4,.68,i == 1),.78,i == 0);
    let d = vec2f(sin(a),cos(a));
    let t = dot(p,d)/span;
    if (t <= 0. || t >= 1.) { continue; }
    let off = abs(p.x*d.y - p.y*d.x);
    let s = t*3.4 + .2*q.x;
    var w = mix(.38,.27,lobes)*span*pow(1. - t,.62)*min(1.,.55 + 1.6*t);
    w *= .8 + .42*(1. - fract(s))*smoothstep(.2,.45,t) + .12*(1. - smoothstep(0.,.35,t));
    best = max(best,(w - off)*.8);
  }
  return best;
}

fn plate(n: vec3f, key: u32, dx: vec2f, dy: vec2f) -> Leaf {
  let uv = fragmentInputs.card.zw;
  // Projected area bounds the blur when the blade is nearly edge on.
  let foot = min(max(length(dx),length(dy)),2.5*sqrt(abs(dx.x*dy.y - dx.y*dy.x)) + .01);
  let across = normalize(fragmentInputs.sheet.xyz);
  let along = normalize(cross(n,across));
  let back = dot(n,fragmentInputs.eye) < 0.;
  let r = fate(key,5u);
  let q = fate(key,6u);
  let stalk = .1 + .12*r.x;
  let v = uv.y;
  let u = (uv.x - stalk)/(1. - stalk);
  var cover = saturate(insideLeaf(v,u,r,q)/max(foot,1e-4) + .5);
  if (u < .02) { cover = max(cover,saturate((.011 - abs(v))/max(foot,1e-4) + .5)*step(-stalk,u)); }
  cover = mix(cover,.5,smoothstep(.4,.9,foot));
  let fine = 1. - smoothstep(.008,.035,foot);
  var rib = 1. - smoothstep(.004,.012 + foot,abs(v));
  let s = (u - abs(v)*.8)*(7. + 4.*r.z);
  if (fragmentInputs.edge.y > 0.) {
    let p = vec2f(abs(v),u - .2);
    rib = max(rib,(1. - smoothstep(.004,.012 + foot,abs(p.x*.682 - p.y*.731)))*step(0.,p.x*.731 + p.y*.682));
  }
  let vein = (1. - smoothstep(.02,.09 + foot*9.,abs(fract(s) - .5)))*smoothstep(0.,.03,abs(v))*fine;
  let folded = normalize(n - across*select(-1.,1.,v > 0.)*(.16 + .25*q.x)*smoothstep(0.,.03 + foot,abs(v))
    + along*(fract(s) - .5)*.16*fine);
  let hue = mix(vec3f(1.),vec3f(1.3,1.1,.62),smoothstep(.7,1.,q.z)*.5 + .6*fragmentInputs.form.y)
    *(.8 + .4*q.w)*select(vec3f(1.),vec3f(1.12,1.1,1.25),back);
  return Leaf(select(folded,-folded,back),hue,vec2f(q.y,.85),.56 + .1*rib*fine + .05*vein,cover,1.,0.);
}

// Close shoots resolve nine rows around the stem. Smaller shoots use the
// same field as the branch table, with one directional sample per pixel.
fn needles(key: u32, dx: vec2f, dy: vec2f) -> Leaf {
  let form = fragmentInputs.form;
  let needle = fragmentInputs.needle;
  let uv = fragmentInputs.card.zw;
  let u = uv.x;
  let v = uv.y;
  let span = form.y;
  let sa = form.z;
  let ca = form.w;
  let foot = max(length(dx),length(dy));
  let blur = smoothstep(.09,.3,foot);
  let r = fate(key,3u);
  var hue = vec3f(1.);
  var roundness = vec2f(0.);
  var tone = .5f;
  var cover = 0.f;
  if (form.x > 1.75) {
    var open = 1.f;
    var front = -2.f;
    if (blur < 1.) {
      for (var m = 0; m < 9; m++) {
        let h = fate(key,u32(m) + 20u);
        let a = (f32(m) + .8*(h.x - .5) + r.x)*.6981317;
        let c = cos(a);
        let s = sin(a);
        if (s < -.8) { continue; }
        let tilt = needle.y*(.8 + .4*h.y);
        let d = vec2f(cos(tilt)*sa - sin(tilt)*s*ca,sin(tilt)*c);
        let dl = max(length(d),1e-3);
        let base = select(u,u - v*d.x/d.y,abs(d.y) > .12)/max(sa,.05);
        let j = clamp(floor(base*needle.z),0.,floor(span*needle.z));
        let e = fate(key,u32(i32(j)*16 + m) + 100u);
        let at = min(span,(j + .5 + .7*(e.x - .5))/needle.z);
        let taper = 1. - .45*smoothstep(.75,1.,at/span);
        let q = vec2f(u - at*sa,v);
        let x = dot(q,d)/dl;
        let len = (.75 + .35*e.y)*dl*taper;
        if (x < 0. || x > len) { continue; }
        let off = abs(q.x*d.y - q.y*d.x)/dl;
        let w = needle.w*(1. - .7*x/len);
        let inside = saturate((max(w,.5*foot) - off)/max(foot,1e-4) + .5)*min(1.,1.3*w/(.5*foot) + .15);
        open *= 1. - inside;
        if (inside > .15 && s > front) {
          front = s;
          tone = (.3 + .26*e.z + .14*s)*(.5 + .6*x/len);
          roundness = vec2f(c,s)*.8 + (e.xy - .5)*.9;
        }
      }
    }
    cover = 1. - open;
    if (abs(v) < max(.055,.5*foot) && u > 0. && u < span*sa && front < mix(.62,.35,blur)) {
      cover = max(cover,min(1.,.09/foot));
      tone = .4;
      hue = mix(vec3f(2.1,.95,.75),vec3f(1.),blur);
      roundness = vec2f(v*12.,.8);
    }
  } else {
    let along = max(sa,.35);
    let w = u/along;
    let view = i32(fragmentInputs.edge.y + floor(min(ca*.5 + .5,.999)*${views}.));
    let factor = vec2f(1./(along*${brush.long}.),select(1.,-1.,r.y < .5)/${brush.high});
    let f = vec2f(w/${brush.long}. + r.x,select(v,-v,r.y < .5)/${brush.high} + .5);
    let s = textureSampleGrad(sprigs,sprigsSampler,f,view,dx*factor,dy*factor);
    let o = textureLoad(sprigs,vec2i(fract(f)*${side}.),view,0);
    let base = (w - (o.z - .5)*${(2*far.needle).toFixed(1)})*along;
    let wood = smoothstep(.8,.95,s.g);
    if (abs(v) <= 1.14 && base >= -.12 && base <= span*sa + .12) {
      cover = min(1.,s.r*(1. + .5*smoothstep(.03,.15,foot)));
    }
    let c = (o.w*2. - 1.)*select(1.,-1.,r.y < .5);
    tone = mix(s.g,.4,wood);
    hue = mix(vec3f(1.),vec3f(2.1,.95,.75),wood);
    roundness = vec2f(c,.75*sqrt(max(0.,1. - c*c)))*.8 + (tone - .4)*vec2f(1.2,.8);
  }

  // Once finer than a pixel, retain the mean exposure and a broken rim.
  if (blur > 0.) {
    let off = length(vec2f(u - clamp(u,0.,span*sa),v));
    let k = i32(floor(u*2.2 + 20.));
    let e = fate(key,u32(k)*2u + select(0u,1u,v > 0.) + 700u);
    let rim = (.85 + .35*e.x)*max(.35,sin(needle.y));
    let inside = (1. - smoothstep(rim - .5*foot - .12,rim + .5*foot + .12,off))*min(1.,1.15 - .35*off);
    if (cover <= 0.) { tone = .5; roundness = vec2f(clamp(v,-.8,.8),.7); }
    cover = mix(cover,inside,blur);
    tone = mix(tone,(.3 + .24*e.y)*(.6 + .35*min(1.,off)),blur);
    roundness = mix(roundness,vec2f(clamp(v*1.1,-.9,.9) + (e.z - .5)*.8,.6),blur);
  }
  let across = normalize(fragmentInputs.sheet.xyz);
  let eye = normalize(fragmentInputs.eye);
  let normal = normalize(across*roundness.x + eye*roundness.y + vec3f(0.,.25,0.));
  hue *= (.85 + .3*r.y)*mix(vec3f(1.),vec3f(1.35,1.3,.9),smoothstep(span*.55,span,u/max(sa,.1))*r.z);
  return Leaf(normal,hue,vec2f(0.),tone,cover,1.,0.);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let screen = fragmentInputs.position.xy;
  let snow = fragmentInputs.snow;
  let kind = fragmentInputs.kind;
  let organ = fragmentInputs.organ;
  let key = u32(fragmentInputs.edge.x);
  let card = fragmentInputs.card;
  let dx = dpdx(card.zw);
  let dy = dpdy(card.zw);
  let pixel = max(length(dpdx(snow.xyz)),length(dpdy(snow.xyz)));
  if (grainAt(screen) >= organ.y) { discard; }
  let n = normalize(fragmentInputs.axis);
  let form = fragmentInputs.form;
  var blade: Leaf;
  let leafy = kind.y > .5;
  if (!leafy) {
    let site = fragmentInputs.site;
    blade = bark(site,n,kind,false,barkGrain(site));
  }
  else if (form.x > 2.5) { blade = bunch(n,key,dx,dy); }
  else if (form.x > 1.25) { blade = needles(key,dx,dy); }
  else { blade = plate(n,key,dx,dy); }
  if (leafy && blade.cover <= .04 + .92*fract(grainAt(screen + vec2f(37.,17.)) + organ.x*397.)) { discard; }

  var skin = fragmentInputs.tint;
  if (leafy) { skin *= .389 + 1.036*blade.tone; }
  else { skin *= blade.tone*blade.hue; }
  var tone = skin*mix(1.,1.2,blade.share);
  if (kind.x < ${grown-.5}) { tone = natural(skin*mix(.9,1.22,blade.share)); }
  if (leafy) { tone *= blade.hue; }
  let light = fragmentInputs.light;
  let gap = blade.fleck;
  let sun = light.x*mix(light.z,smoothstep(gap.x - .2,gap.x + .2,1.2*light.z - .08),gap.y);
  // Tiny round twigs use their mean upward light. Snow still rests on
  // the physical side of the twig facing into the weather.
  let normal = select(vec3f(0.,1.,0.),blade.normal,leafy);
  writeLeaf(blade,normal,tone,vec2f(sun,light.y*light.w),card.y,pixel,leafy,leafy);
}
`

export const leaves = { vertexSource, fragmentSource }
