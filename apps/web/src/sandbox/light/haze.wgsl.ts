import { cameraLens } from './camera.wgsl.ts'
import { lampPulse } from './pulse.wgsl.ts'
import { sceneResponse } from './response.wgsl.ts'

/** Render pixels per halo or pool pixel along each axis. */
export const COARSE = 4

const frame = /* wgsl */ `
${cameraLens}
uniform full: vec2f;
var depthMap: texture_depth_2d;
`

// All three draws consume the same packed table in site coordinates.
// Keep positions camera-relative until projection or depth reconstruction.
const sources = /* wgsl */ `
${frame}
${lampPulse}
var embers: texture_2d<f32>;
uniform siteToWorld: mat4x4f;
uniform beam: vec4f; // extinction per metre, forward share, units per candela, faintest halo
uniform clock: f32;

struct Ember {
  offset: vec3f, view: vec3f, power: f32, color: vec3f, radius: f32, axis: vec3f,
}
fn lamp(i: u32) -> Ember {
  let w = textureDimensions(embers).x/3u;
  let p = vec2i(i32((i%w)*3u),i32(i/w));
  let a = textureLoad(embers,p,0);
  let b = textureLoad(embers,p+vec2i(1,0),0);
  let c = textureLoad(embers,p+vec2i(2,0),0);
  let dir = (uniforms.siteToWorld*vec4f(c.xyz,0.)).xyz;
  let delta = (uniforms.siteToWorld*vec4f(a.xyz,1.)).xyz-uniforms.observer[3].xyz;
  let view = (vec4f(delta,0.)*uniforms.observer).xyz;
  return Ember(delta,view,a.w*uniforms.beam.z*lampLevel(c.w,uniforms.clock),b.rgb,b.a,dir);
}
fn corner(vertex: u32) -> vec2f {
  return vec2f(f32(vertex&1u),f32(vertex>>1u));
}
`

// Precompute the 12-point golden-angle spiral once, shared by every
// source. Off-screen taps don't attenuate a partially visible lamp.
const taps = Array.from({ length: 12 }, (_, i) => {
  const angle = 2.39996 * i, r = Math.sqrt((i + 0.5) / 12)
  return `vec2f(${(r * Math.cos(angle)).toFixed(9)},${(r * Math.sin(angle)).toFixed(9)})`
})
const sight = /* wgsl */ `
const spiral = array<vec2f,12>(${taps.join(',')});
fn showing(uv: vec2f, depth: f32, ring: f32) -> f32 {
  let full = uniforms.full;
  let axes = ring*vec2f(full.y/full.x,1.);
  var sum = 0.;
  var count = 0.;
  for (var i = 0; i < 12; i++) {
    let p = uv+axes*spiral[i];
    if (any(p < vec2f(0.)) || any(p >= vec2f(1.))) { continue; }
    count += 1.;
    sum += step(depth*.985-.6,metres(textureLoad(depthMap,vec2i(p*full),0)));
  }
  return select(1.,sum/max(count,1.),count>0.);
}
`

const cast = /* wgsl */ `
flat varying offset: vec3f;
flat varying light: vec3f;
flat varying axis: vec3f;
flat varying span: vec2f; // radius, reach
`
const halo = /* wgsl */ `
${cast}
flat varying visible: f32;
`

/** Light that the air around a source sends to the lens. */
export const haloVertex = /* wgsl */ `
${sources}
${sight}
${halo}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let e = lamp(input.instanceIndex);
  let beam = uniforms.beam;
  let lens = uniforms.lens;
  let near = uniforms.clip.x;
  let loss = exp(-.45*beam.x*length(e.offset));
  let reach = min(beam.x*e.power*loss*.55/beam.w,min(4./beam.x,900.));
  let z = -e.view.z;
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  if (reach < .4 || z < -reach) { return vertexOutputs; }
  vertexOutputs.span = vec2f(max(.05,e.radius),reach);
  vertexOutputs.offset = e.offset;
  vertexOutputs.light = e.color*e.power;
  vertexOutputs.axis = e.axis;
  vertexOutputs.visible = 1.;
  let quad = corner(input.vertexIndex)*2.-1.;
  if (z > reach*1.25+near) {
    let c = e.view.xy/z/lens.xy-lens.zw;
    let r = 1.16*reach/(z-reach*.8)/lens.xy;
    if (r.y*uniforms.full.y < 6.) { return vertexOutputs; }
    vertexOutputs.visible = showing(c*.5+.5,z,clamp(1.5*e.radius/(z*lens.y),.004,.05));
    vertexOutputs.position = vec4f(c+quad*r,0.,1.);
  } else {
    if (z > near) {
      let c = e.view.xy/z/lens.xy-lens.zw;
      if (all(abs(c)<vec2f(1.))) { vertexOutputs.visible = showing(c*.5+.5,z,.02); }
    }
    vertexOutputs.position = vec4f(quad,0.,1.);
  }
}
`

const scatter = /* wgsl */ `
${frame}
${cast}
fn lobe(axis: vec3f, way: vec3f) -> f32 {
  return max(0.,-dot(axis,way))+.25*(1.-length(axis));
}
`

export const haloFragment = /* wgsl */ `
${scatter}
flat varying visible: f32;
var phaseSums: texture_2d<f32>;
uniform beam: vec4f;
fn upTo(a: f32) -> vec4f {
  let x = saturate(a/3.14159265+.5)*255.;
  let i = i32(min(x,254.));
  return mix(textureLoad(phaseSums,vec2i(i,0),0),textureLoad(phaseSums,vec2i(i+1,0),0),x-f32(i));
}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let q = vec2i(input.position.xy)*${COARSE}+${COARSE / 2};
  let uv = (vec2f(q)+.5)/uniforms.full;
  let depth = metres(textureLoad(depthMap,min(q,vec2i(uniforms.full)-1),0));
  let raw = eyeRay(uv,1.);
  let along = length(raw);
  let wall = depth*along;
  let ray = raw/along;
  let b = dot(input.offset,ray);
  let off = sqrt(max(1e-6,dot(input.offset,input.offset)-b*b));
  let reach = input.span.y;
  if (off >= reach) { discard; }
  let d = max(off,input.span.x*.5);
  let open = mix(input.visible,1.,smoothstep(-1.5,1.5,wall-b));
  if (open < .004) { discard; }
  // Integrate the grain phase function over the visible angular range,
  // then evaluate direction and extinction at the weighted midpoint.
  let start = atan2(-b,d);
  let end = atan2(min(wall,b+6.*reach)-b,d);
  let sum = upTo(end)-upTo(start);
  let beam = uniforms.beam;
  let s = mix(sum.zw,sum.xy,beam.y);
  if (s.x <= 0.) { discard; }
  let t = b+d*tan(clamp(s.y/s.x,start,end));
  let w = input.offset-ray*t;
  let r = max(length(w),1e-3);
  let edge = 1.-off*off/(reach*reach);
  let lost = exp(-.45*beam.x*(max(t,0.)+r));
  fragmentOutputs.color = vec4f(input.light*(lobe(input.axis,w/r)*s.x*lost*beam.x*edge*edge*open/d),1.);
}
`

/** Project tangents of a sphere in the two view axes. Reverse bounds
 * denote a sphere entirely outside the forward half-space. */
export const poolVertex = /* wgsl */ `
${sources}
${cast}
fn seenFrom(x: f32, z: f32, r: f32) -> vec2f {
  let d = length(vec2f(x,z));
  if (d <= r*1.001) { return vec2f(-99.,99.); }
  let a = atan2(x,z);
  let h = asin(r/d);
  if (a-h > 1.55 || a+h < -1.55) { return vec2f(1.,-1.); }
  return tan(vec2f(max(a-h,-1.55),min(a+h,1.55)));
}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let e = lamp(input.instanceIndex);
  let reach = min(sqrt(e.power/.12),90.);
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  if (reach < .6 || e.view.z > reach) { return vertexOutputs; }
  let x = seenFrom(e.view.x,-e.view.z,reach);
  let y = seenFrom(e.view.y,-e.view.z,reach);
  if (x.x > x.y || y.x > y.y) { return vertexOutputs; }
  let lens = uniforms.lens;
  let low = vec2f(x.x,y.x)/lens.xy-lens.zw;
  let high = vec2f(x.y,y.y)/lens.xy-lens.zw;
  if ((high.y-low.y)*uniforms.full.y < 10. || any(low>vec2f(1.)) || any(high<vec2f(-1.))) { return vertexOutputs; }
  vertexOutputs.offset = e.offset;
  vertexOutputs.light = e.color*e.power;
  vertexOutputs.axis = e.axis;
  vertexOutputs.span = vec2f(e.radius,reach);
  let quad = clamp(mix(low,high,corner(input.vertexIndex)),vec2f(-1.),vec2f(1.));
  vertexOutputs.position = vec4f(quad,0.,1.);
}
`

/** The coarse grid stores light and a brightness-weighted direction.
 * Slope is evaluated later at full resolution, including on rough snow. */
export const poolFragment = /* wgsl */ `
${scatter}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let q = min(vec2i(input.position.xy)*${COARSE}+${COARSE / 2},vec2i(uniforms.full)-1);
  let z = textureLoad(depthMap,q,0);
  if (z >= .999999) { discard; }
  let delta = input.offset-eyeRay((vec2f(q)+.5)/uniforms.full,metres(z));
  let d2 = dot(delta,delta);
  let reach2 = input.span.y*input.span.y;
  if (d2 >= reach2) { discard; }
  let way = delta*inverseSqrt(max(d2,1e-6));
  let ratio = d2/reach2;
  let edge = 1.-ratio*ratio;
  let sent = input.light*(lobe(input.axis,way)*edge*edge/(d2+input.span.x*input.span.x+.3));
  let bright = dot(sent,vec3f(.2126,.7152,.0722));
  fragmentOutputs.fragData0 = vec4f(sent,1.);
  fragmentOutputs.fragData1 = vec4f(way*bright,bright);
}
`

const image = /* wgsl */ `
varying across: vec2f;
flat varying core: vec3f;
flat varying glare: vec3f;
flat varying wide: f32;
`

/** A subpixel lamp retains its integrated energy. Marker lamps also
 * dazzle the lens by day. At night their halos and bloom take over. */
export const coreVertex = /* wgsl */ `
${sources}
${sight}
${image}
uniform glare: f32;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let e = lamp(input.instanceIndex);
  let z = -e.view.z;
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  if (z < uniforms.clip.x*1.5) { return vertexOutputs; }
  let lens = uniforms.lens;
  let c = e.view.xy/z/lens.xy-lens.zw;
  if (any(abs(c)>vec2f(1.05))) { return vertexOutputs; }
  let pixel = 2.*lens.y/uniforms.full.y;
  let marker = e.radius < .13;
  let small = select(1.-smoothstep(.4,.9,e.radius/(z*pixel)),1.,marker);
  if (small <= 0.) { return vertexOutputs; }
  let wide = max(select(1.,.35,marker)*e.radius/z,.9*pixel);
  let d = max(.2,length(e.offset));
  let share = length(e.axis);
  let lobe = max(0.,-dot(e.axis,e.offset/d))+.25*(1.-share);
  let transmission = exp(-uniforms.beam.x*d);
  let light = e.power*lobe*transmission/(d*d*3.14159*wide*wide);
  if (light < .004) { return vertexOutputs; }
  let shows = showing(c*.5+.5,z,.0035)*small;
  if (shows <= 0.) { return vertexOutputs; }
  let dazzle = uniforms.glare*smoothstep(.004,.02,light)*(1.-smoothstep(.02,.2,share))*
    min(1.6,pow(.25*e.power/(uniforms.beam.z*2200.),.35))*transmission;
  let span = max(2.4*wide,select(0.,.0085+min(.03,.7/d),dazzle>.01));
  let quad = corner(input.vertexIndex)*2.-1.;
  vertexOutputs.across = quad;
  vertexOutputs.core = e.color*min(light,400.)*shows;
  vertexOutputs.glare = e.color*dazzle*shows;
  vertexOutputs.wide = span/(2.4*wide);
  vertexOutputs.position = vec4f(c+quad*span/lens.xy,0.,1.);
}
`

export const coreFragment = /* wgsl */ `
${image}
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r = dot(input.across,input.across);
  let d = r*input.wide*input.wide*5.76;
  let dazzle = input.glare*max(0.,.19*exp(-4.8*r)+1.05*exp(-34.*r)-.00157);
  fragmentOutputs.color = vec4f(input.core*max(0.,exp(-d)-.00315)+dazzle,1.);
}
`

/** Depth-weighted reconstruction of scattering over the scene. */
export const mistShader = /* wgsl */ `
${frame}
${sceneResponse}
varying vUV: vec2f;
var lit: texture_2d<f32>;
var halo: texture_2d<f32>;
var core: texture_2d<f32>;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let q = vec2i(input.position.xy);
  let size = vec2i(textureDimensions(halo));
  let z = metres(textureLoad(depthMap,q,0));
  let at = (vec2f(q)+.5)/${COARSE}.-.5;
  let f = fract(at);
  var sum = vec3f(0.);
  var weight = 0.;
  for (var j=0; j<4; j++) {
    let s = vec2i(j&1,j>>1);
    let p = clamp(vec2i(floor(at))+s,vec2i(0),size-1);
    let tap = min(p*${COARSE}+${COARSE / 2},vec2i(uniforms.full)-1);
    let y = metres(textureLoad(depthMap,tap,0));
    let bilinear = select(1.-f,f,s==vec2i(1));
    let k = bilinear.x*bilinear.y/(.02+abs(1./y-1./z)*min(y,z)*4.)+1e-5;
    sum += textureLoad(halo,p,0).rgb*k;
    weight += k;
  }
  let seen = textureLoad(lit,q,0);
  fragmentOutputs.color = vec4f(encode(decode(seen.rgb)+sum/weight+textureLoad(core,q,0).rgb),seen.a);
}
`
