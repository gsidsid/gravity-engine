import { softNoise } from './local.wgsl.ts'

// A camera-relative dome clipped to the far plane. Only the direction
// crosses the rasterizer, in camera metres for the sky and the rings.
export const skyVertex = /* wgsl */ `
attribute position: vec3f;
uniform worldViewProjection: mat4x4f;
varying sight: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.sight=vertexInputs.position;
  let p = uniforms.worldViewProjection*vec4f(vertexInputs.position,1.);
  vertexOutputs.position=vec4f(p.xy,p.w,p.w);
}
`

// Stereographic hemispheres keep stellar footprints round near either
// pole. Crossfade only along the narrow equatorial seam.
export const starrySky = /* wgsl */ `
${softNoise}
fn hash(p: vec2f) -> f32 {
  var h = fract(p.xyx*vec3f(.1031,.11369,.13787));
  h+=dot(h,h.yxz+19.19);
  return fract((h.x+h.y)*h.z);
}
fn stars(p: vec2f, pixel: f32, scale: f32, density: f32) -> vec3f {
  let cell = p*scale;
  let tile = floor(cell);
  if (hash(tile)<1.-density) { return vec3f(0.); }
  let lum = pow(hash(tile+41.),5.);
  let delta = fract(cell)-.5-.7*(vec2f(hash(tile+10.),hash(tile+7.))-.5);
  let r = .00015+.00038*lum;
  let footprint = r*r+.215*pixel*pixel;
  let d = dot(delta,delta)/(scale*scale*footprint);
  let intensity = (.28+lum)*r*r/footprint;
  let tint = mix(vec3f(1.,.77,.59),vec3f(.65,.8,1.),hash(tile+3.));
  return tint*intensity*(1.67*exp(-d)+.063*lum*exp(-.087*d));
}
fn starChart(d: vec3f, edge: f32, dust: f32) -> vec3f {
  let p = d.xy/(1.+d.z);
  let pixel = edge/(1.+d.z);
  return stars(p,pixel,74.,.069)+.73*stars(p,pixel,155.,.086)+(.19+.31*dust)*stars(p,pixel,272.,.112);
}
fn cosmos(d: vec3f, pixel: f32) -> vec3f {
  let g = vec3f(dot(d,normalize(vec3f(-.24,.93,.22)))+.24,d.x,d.z);
  let milk = exp(-abs(g.x)*7.5);
  let uv = g.yz*vec2f(3.9,7.6)+g.x*vec2f(2.,12.);
  let n = fbm(uv+1.3*fbm(uv*1.71,pixel*18.),pixel*12.);
  let haze = milk*pow(saturate(n*1.94-.39),3.);
  var c = vec3f(.006,.011,.024)+vec3f(.089,.148,.218)*haze*(.44+fbm(uv*5.,pixel*56.));
  let front = smoothstep(-.22,.22,d.z);
  if (front>0.) { c+=front*starChart(d,pixel,milk); }
  if (front<1.) { c+=(1.-front)*starChart(vec3f(-d.x,d.y,-d.z),pixel,milk); }
  return c;
}
`
