import { natural } from '../land/foliage.wgsl.ts'
import { leafSurface } from '../land/planting.wgsl.ts'
import { fading } from '../view/detail.ts'
import { forms } from '../view/forms.ts'
import { herbDetail } from './bracts.wgsl.ts'
import { growth, plantData, rootedGrove } from './growth.wgsl.ts'
import { stockLimits } from './kinds.ts'
import { grown } from './natives.ts'
import { snowOnPlant } from './plant.wgsl.ts'
import { barkRelief } from './rind.wgsl.ts'
import { leafDetail } from './sprigs.wgsl.ts'
import { twigDetail } from './twig.wgsl.ts'

// Four disjoint intervals of one noise pattern. Unavailable plants give
// their full interval to the lower layer until each stock slot is ready.
const stock = /* wgsl */ `
attribute origin: vec4f;
attribute detail: vec4f;
attribute plot: vec4f;
uniform meadowLayer: f32;
uniform meadowLimit: f32;
var stock: texture_2d<u32>;

fn interval(plot: vec4f, layer: f32, d: f32) -> vec2f {
  let span = abs(plot.w);
  let pixels = span/max(.000001,d*uniforms.detailGrain);
  let increase = span/max(.000001,uniforms.detailGrain*${stockLimits.leavesUntil}.);
  let leaves = clamp(increase,${stockLimits.fineLimit}.,${stockLimits.distant}.);
  let full = clamp(increase,${stockLimits.close}.,${stockLimits.fineLimit}.);
  let outer = select(${stockLimits.bedLimit}.,${stockLimits.reedLimit}.,plot.w < 0.);
  let remains = smoothstep(${forms.herb.forms[1].until}.,${fading.from}.,pixels);
  let ready = 1. - smoothstep(.86*uniforms.meadowLimit,uniforms.meadowLimit,d);
  let shown = 1. - smoothstep(.75*leaves,leaves,d);
  let cover = max(shown,(1. - smoothstep(.77*outer,outer,d))*remains)*ready;
  if (layer > 2.5) {
    let end = remains*arrival(plot.y)*(1. - smoothstep(.82*plot.z,plot.z,d));
    return vec2f(cover,end);
  }
  let fine = select(0.,arrival(plot.y - 1.)*(1. - smoothstep(.75*full,full,d))*ready,plot.y > 0.);
  let coarse = max(fine,select(0.,arrival(plot.z - 1.)*shown*ready,plot.z > 0.));
  if (layer < .5) { return vec2f(0.,fine); }
  if (layer < 1.5) { return vec2f(fine,coarse); }
  return vec2f(coarse,cover);
}

fn build() {
  let root = rootAt(vertexInputs.origin,vertexInputs.detail,vec4f(1.,0.,0.,0.));
  let plot = vertexInputs.plot;
  let layer = uniforms.meadowLayer;
  let d = root.distance;
  let hand = interval(plot,layer,d);
  if (hand.y <= hand.x) { return; }

  // Each vertex is exactly two integer texels. The high bits of the
  // local slot hold the lower four bits of each blade coordinate.
  let at = vec2i(i32(vertexInputs.vertexIndex)*2,i32(plot.x + .5));
  let first = textureLoad(stock,at,0);
  let second = textureLoad(stock,at + vec2i(1,0),0);
  let profile = unpack4x8unorm(first.w);
  let normal = unpack4x8snorm(second.x).xyz;
  let finer = vec2f((vec2u(second.y) >> vec2u(24u,28u)) & vec2u(15u))/4080.;
  let seed = root.detail.z;
  let key = f32(((second.y & 65535u) + u32(floor(seed*65535.))) & 65535u)/65535.;
  let q = bitcast<vec3f>(first.xyz);
  var xz = q.xz;
  if (layer > 2.5) { xz *= 1.4 + .5*smoothstep(35.,95.,d); }
  else if (layer > 1.5) { xz += unpack2x16snorm(second.w)*32.*(1. - smoothstep(9.,18.,d)); }
  let angle = 6.283185*fract(61.7*seed);
  let rotate = mat2x2f(cos(angle),sin(angle),-sin(angle),cos(angle));
  let shoot = Shoot(vec3f(rotate*xz,q.y).xzy,vec3f(rotate*normal.xz,normal.y).xzy,
    vec4f(f32(first.w & 255u),profile.y,profile.zw + finer),vec3f(key,unpack2x16unorm(second.z)),vec4f(-1.));
  stemVertex(root,shoot,hand);
}
`

const grove = /* wgsl */ `
${rootedGrove}
attribute position: vec3f;
attribute treeNormal: vec3f;
attribute profile: vec4f;
attribute own: vec4f;

fn build() {
  let own = vertexInputs.own;
  let slot = u32(own.y*65535. + .5);
  let root = standing(i32(slot & 255u));
  let shown = visible(root);
  if (shown <= 0.) { return; }
  let finer = vec2f((vec2u(slot) >> vec2u(8u,12u)) & vec2u(15u))/4080.;
  let profile = vertexInputs.profile;
  let shoot = Shoot(vertexInputs.position,vertexInputs.treeNormal,
    vec4f(floor(profile.x*255. + .5),profile.y,profile.zw + finer),own.xzw,vec4f(-1.));
  stemVertex(root,shoot,vec2f(0.,shown));
}
`

// The individual stem stream and the common stock carry exactly the same
// organ profiles. Only mature wood needs a full relief evaluation.
function stems(source: 'stock' | 'herbs' | 'timber') {
  const wood = source === 'timber'
  const shared = /* wgsl */ `
${plantData}
varying bulge: vec3f;
flat varying middle: vec3f;
${wood ? 'flat varying rind: vec4f;' : ''}
`
  const vertexSource = /* wgsl */ `
${shared}
${growth}

fn stemVertex(root: Root, shoot: Shoot, hand: vec2f) {
  let made = grow(root,shoot,hand,false);
  let i = root.species;
  let code = vertexOutputs.kind.y;
  let middle = select(PlantKinds.kindMiddle[i]/max(vec3f(.02),PlantKinds.kindPetal[i]),
    PlantKinds.kindEdge[i],code < 1.5 || code == 3.);
  var spine = vec3f(-1.);
  if (code == 4. && root.habit.z < .05) { spine = PlantKinds.kindSpine[i]/max(vec3f(.02),made.pigment); }
  let q = made.pose;
  let y = select(select(.35 + .5*q.y,.9*(q.y - .45),i == 3),.16,i < 3);
  vertexOutputs.bulge = normalize(vec3f(q.x,y + .001,q.z));
  vertexOutputs.middle = select(middle,spine,code == 4.);
  let rind = PlantKinds.kindRind[i];
  ${wood ? 'vertexOutputs.rind = rind;' : 'vertexOutputs.kind.w = .3*rind.x*rind.y;'}
}

${source === 'stock' ? stock : grove}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  build();
}
`
  const fragmentSource = /* wgsl */ `
${shared}
${leafSurface}
${snowOnPlant}
${leafDetail}
${natural}
${wood ? barkRelief : ''}
${herbDetail}
${twigDetail}

// All lanes calculate their derivatives before any lane discards. A
// neighbouring sample on the same primitive uses the same organ profile.
fn pattern(code: f32, uv: vec2f, key: u32, broad: bool) -> vec4f {
  let organ = fragmentInputs.organ;
  let units = organ.y*1023.98;
  let width = organ.z*8.;
  let x = 2.*uv.x - 1.;
  if (code == 255.) { return vec4f(uv.x*width,uv.y,0.,0.); }
  if (code == 1.) { return vec4f(abs(x)*width*.5,uv.y,0.,0.); }
  if (code == 2.) { return vec4f(x,(uv.y - select(.34,.5,fragmentInputs.cut.w > .5))*2.,0.,0.); }
  if (code == 3. && broad) { return veins(uv,key,fate(key,3u)); }
  if (code == 4.) { return vec4f(uv.x*max(1.,units),uv.y*max(1.,organ.z*256.),uv.x*max(5.,units),0.); }
  if (code == 5.) { return vec4f(x,uv.y,0.,0.); }
  if (code == 6.) { return vec4f(2.*uv - 1.,0.,0.); }
  if (code == 7.) {
    let blade = x + .22*sin(uv.y*3. + 6.28*fate(key,1u).x)*uv.y;
    return vec4f(abs(blade),uv.y,blade,0.);
  }
  return vec4f(uv,0.,0.);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let screen = fragmentInputs.position.xy;
  let site = fragmentInputs.site;
  let snow = fragmentInputs.snow;
  let kind = fragmentInputs.kind;
  let uv = fragmentInputs.card.xy;
  let code = kind.y;
  let organ = fragmentInputs.organ;
  let cut = fragmentInputs.cut;
  let key = u32(organ.x*65535. + .5);
  let broad = cut.y > .105 && cut.y < .99 && cut.w > -.5;
  let path = pattern(code,uv,key,broad);
  let dx = dpdx(path);
  let dy = dpdy(path);
  let px = dpdx(site.xyz);
  let py = dpdy(site.xyz);
  let ux = dpdx(uv);
  let uy = dpdy(uv);
  let foot = max(length(dx.xy),length(dy.xy));
  let pixel = max(length(dpdx(snow.xyz)),length(dpdy(snow.xyz)));
  let ribs = floor(organ.y*1023.98 + .5);
  let barkUV = uv*vec2f(ribs,organ.z*256.);
  let du = dpdx(barkUV);
  let dv = dpdy(barkUV);
  let ex = -dpdx(fragmentInputs.eye);
  let ey = -dpdy(fragmentInputs.eye);
  let grain = grainAt(screen);
  let hand = fragmentInputs.card.zw;
  if (grain < hand.x || grain >= hand.y) { discard; }
  let n = normalize(fragmentInputs.axis);
  let face = select(n,-n,dot(n,fragmentInputs.eye) < 0.);
  let leafy = code > .5;
  var blade: Leaf;
  var exposed = 1.f;
  var hue = vec3f(1.);
  if (!leafy) {
    let grain = barkGrain(site);
    blade = bark(site,n,kind,organ.y > 0.,grain);
    ${wood ? 'if (ribs > 0.) { let rind = skin(barkUV,ribs,key,grain.z,du,dv,ex,ey,blade.normal); hue = rind.hue; exposed = rind.exposed; blade.normal = rind.normal; }' : ''}
  }
  else if (code == 255.) { blade = spray(uv,key,n,dx.xy,dy.xy); }
  else if (code == 1.) { blade = frond(uv,key,n,foot,px,py,ux,uy,fragmentInputs.middle.z); }
  else if (code == 2.) { blade = fan(uv,key,face,foot); }
  else if (code == 3. && broad) { blade = broadBlade(n,key,path,dx,dy,px,py); }
  else if (code == 3.) { blade = strap(uv,key,face,abs(dx.x) + abs(dy.x)); }
  else if (code == 4.) { blade = stem(uv,key,n,abs(dx.xyz) + abs(dy.xyz)); }
  else if (code == 5.) { blade = bristle(path.xy,key,face,foot); }
  else if (code == 6.) { blade = blossom(uv,key,face,foot); }
  else { blade = ears(uv,key,n,path.z,foot); }
  if (leafy && blade.cover <= .04 + .92*fract(grainAt(screen + vec2f(37.,17.)) + organ.x*397.)) { discard; }

  let thin = leafy && code != 4. && code != 7. && !(code == 3. && cut.w < -.5);
  var skin = fragmentInputs.tint*select(blade.tone,.389 + 1.036*blade.tone,leafy);
  if (leafy) { hue = blade.hue; } else { skin *= blade.hue; }
  var tone = skin*mix(1.,1.2,blade.share);
  if (kind.x < ${grown-.5}) { tone = natural(skin*mix(.9,1.22,blade.share)); }
  let light = fragmentInputs.light;
  writeLeaf(blade,blade.normal,tone*hue,vec2f(light.x*light.z,exposed*light.y*light.w),uv.y,pixel,leafy,thin);
}
`

  return { vertexSource, fragmentSource }
}

export const stockShader = stems('stock')
export const herbs = stems('herbs')
export const timber = stems('timber')
