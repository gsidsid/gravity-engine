import { fracture } from '../vessel/fracture.wgsl.ts'
import { markLimit } from '../vessel/windscreen.ts'
import { rehearsalCoverage } from './travel.ts'
import { instruments } from './instruments.wgsl.ts'

const ply = /* wgsl */ `
varying point: vec3f;
varying face: vec3f;
varying coords: vec2f;
`

const vertexSource = /* wgsl */ `
${ply}
attribute position: vec3f;
attribute normal: vec3f;
attribute uv: vec2f;
uniform worldViewProjection: mat4x4f;
uniform stretch: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.point = input.position*uniforms.stretch;
  vertexOutputs.face = input.normal/uniforms.stretch;
  vertexOutputs.coords = input.uv;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(input.position,1.);
}
`

const fragmentSource = /* wgsl */ `
${ply}
${instruments}
var outside: texture_cube<f32>;
var outsideSampler: sampler;
var surfaceGuide: texture_2d<f32>;
var canopyFilm: texture_2d<f32>;
var canopyFilmSampler: sampler;
var thickness: texture_2d<f32>;
var thicknessSampler: sampler;
var rime: texture_2d<f32>;
var rimeSampler: sampler;
uniform surfaceState: vec4f;
uniform flux: vec2f;
uniform chipCount: f32;
uniform chips: array<vec4f,${markLimit}>;

${fracture}
fn crazing(uv: vec2f, pane: f32, pixel: f32) -> f32 {
  var frost = 0.;
  for (var i=0; i<i32(uniforms.chipCount); i++) {
    let hit = uniforms.chips[i];
    if (hit.z!=pane) { continue; }
    let q = (uv-hit.xy)/hit.w;
    if (dot(q,q)<1.) { frost = max(frost,spall(q,pixel/hit.w,hash(hit.xy*73.))); }
  }
  return frost;
}

fn beyond(d: vec3f, level: f32) -> vec3f {
  let ray = outward(d)*vec3f(1.,-1.,-1.);
  let c = textureSampleLevel(outside,outsideSampler,ray,level).rgb;
  let m = max(c.r,max(c.g,c.b));
  return min(adopted(vec3f(m)).r,12.)*decode(c/max(m,.001));
}

// Both interfaces are below the resolution of the reflected display
// mip. Intersect the centre of the glass once for each visible display.
fn image(p: vec3f, r: vec3f, side: f32) -> vec3f {
  let face = faceAt(side);
  let cosine = -dot(r,face.front);
  if (cosine<.1) { return vec3f(0.); }
  let t = dot(p-face.origin,face.front)/cosine;
  if (t<=0.) { return vec3f(0.); }
  let uv = coordinates(p+r*t,face);
  let d = abs(uv-.5)-.5;
  let edge = max(d.x,d.y);
  if (edge>.12) { return vec3f(0.); }
  let lobe = .24*(1.-smoothstep(-.08,.12,edge))+.27*ridge(edge,.02);
  return emitted(uv,side)*lobe*smoothstep(.1,.65,cosine)*select(1.46,1.,side==0.);
}

fn droplet(uv: vec2f, q: vec2f, px: f32, held: f32) -> vec3f {
  let h = textureSampleLevel(thickness,thicknessSampler,uv,0.).r;
  if (h>.004) {
    let pixel = 1./vec2f(textureDimensions(thickness));
    let dx = vec2f(pixel.x,0.);
    let dy = vec2f(0.,pixel.y);
    let slope = vec2f(
      textureSampleLevel(thickness,thicknessSampler,uv+dx,0.).r-textureSampleLevel(thickness,thicknessSampler,uv-dx,0.).r,
      textureSampleLevel(thickness,thicknessSampler,uv+dy,0.).r-textureSampleLevel(thickness,thicknessSampler,uv-dy,0.).r);
    let cap = normalize(vec3f(slope*vec2f(-4.2,4.2),1.));
    return vec3f(cap.xy,smoothstep(.014,.34,h));
  }
  if (px>.0035) { return vec3f(0.); }
  let g = q/.0046;
  let c = floor(g);
  if (hash(c)<1.-held*.49) { return vec3f(0.); }
  let radius = .085+.18*pow(hash(c-13.),2.75);
  let v = (fract(g)-.24-.5*vec2f(hash(c+3.),hash(c+12.)))/radius;
  return vec3f(v,(1.-smoothstep(.8,1.,length(v)))*(1.-smoothstep(.0015,.0035,px)));
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  if (uniforms.reveal<=${rehearsalCoverage}) { discard; }
  let p = input.point;
  let ray = normalize(p-uniforms.eye);
  let n = normalize(input.face)*select(1.,-1.,dot(input.face,ray)>0.);
  let a = normalize(cross(vec3f(0.,1.,.001),n));
  let b = cross(n,a);
  let q = vec2f(dot(p,a),dot(p,b));
  let r = reflect(ray,n)/uniforms.stretch;
  let cosine = max(.04,-dot(ray,n));
  let f = .034+.84*pow(saturate(1.-cosine),5.);
  let d = min(input.coords,1.-input.coords);
  let rim = min(d.x,d.y);
  let px = max(length(dpdx(p)),length(dpdy(p)));
  let stock = p/uniforms.stretch;
  let mirror = image(stock,r,0.)+image(stock,r,select(1.,-1.,stock.x<0.));
  let around = beyond(vec3f(0.,.8,-.6),5.);
  let uv = .5+stock.xy*vec2f(.468987,-.834066)/max(.12,-stock.z);
  let marks = textureSample(canopyFilm,canopyFilmSampler,uv).rgb;
  let sun = uniforms.sun;
  let solar = uniforms.sunLight;
  let toward = saturate(dot(ray,sun));
  let phase = .03+.5*pow(toward,24.)+5.*pow(toward,400.);
  let dirt = .01+.12*exp(-rim*26.)*(.4+marks.r)+.12*marks.g+.06*marks.b;
  let path = inverseSqrt(1.-(1.-cosine*cosine)/2.29);
  let hold = 1.-pow(.955,path)*(1.-f*.9)*(1.-.5*exp(-rim*60.));
  let light = (1.15*mirror+around*.018)*(f+.02)+dirt*(solar*phase+around*.12);
  let scene = around*.3+.004;
  var veil = vec4f(encode(light+scene)-encode(scene),saturate(hold+dirt*.5));

  // Intact dry glass never fetches the depth guide, ice distribution or water.
  // No deposits inside the frame. The signed guide distinguishes the
  // housing from ground at the same distance.
  let state = uniforms.surfaceState;
  if (uniforms.chipCount>0. || any(state>vec4f(.003))) {
    let pixel = max(length(dpdx(input.coords)),length(dpdy(input.coords)));
    let at = min(vec2i(input.position.xy*.5),vec2i(textureDimensions(surfaceGuide))-1);
    let z = textureLoad(surfaceGuide,at,0).z;
    if (z>=0. || z<=-4.) {
      let wet = uniforms.flux.y;
      let frost = state.y;
      var ice = vec2f(0.);
      if (frost>.003 || wet>0.) { ice = textureSampleLevel(rime,rimeSampler,uv,0.).rg; }
      let reached = ice.x*1.6;
      if (state.x>.003) {
        let held = state.x*mix(1.,1.-smoothstep(0.,.3,reached-frost),wet*(1.-saturate(uniforms.flux.x*3.)));
        let w = droplet(uv,q,px,held);
        if (w.z>.01) {
          let l = min(1.,length(w.xy));
          let bend = a*w.x+b*w.y;
          let bent = normalize(ray-bend*(.3+.8*l*l));
          let up = smoothstep(-.12,.3,bent.y);
          var seen = mix(around*.34,max(beyond(bent,1.5),around*.5),up)*(1.-.4*smoothstep(.75,1.,l));
          let lean = normalize(n+bend*.8);
          seen += solar*(.9*pow(saturate(dot(reflect(ray,lean),sun)),90.)+.5*pow(saturate(dot(bent,sun)),60.));
          veil = mix(veil,vec4f(encode(seen)*.84,.84),w.z);
        }
      }
      let scatter = vec3f(.005,.007,.009)+(.34*around+.05*solar)*vec3f(.88,.96,1.);
      if (state.z+state.w>.003) {
        let field = .64*noise(q*23.)+.36*noise(q*58.);
        let fog = .29*state.z*(.38+.92*field)*exp(-10.*rim);
        let stain = state.w*exp(-11.*rim)*(.15+.45*field);
        veil = mix(veil,vec4f(encode(scatter),.94),saturate(fog));
        veil = mix(veil,vec4f(encode(.25*scatter*vec3f(.8,.43,.211)),.88),stain);
      }
      if (frost>.003) {
        let clump = noise(q*210.);
        let speck = noise(q*900.);
        let age = frost+.09*(ice.y-.5)+.05*(clump-.5)-reached;
        let thick = smoothstep(-.03,.15,age)*(.16+.84*(1.-exp(-3.4*max(age,0.))));
        let cover = 1.-exp(-2.6*thick*(.6+.42*ice.y)*(.6+.44*clump+.36*speck)*(1.-.45*wet));
        let lean = normalize(vec2f(dot(sun,a),-dot(sun,b))+.001)*vec2f(.0013,.0023);
        let slope = ice.y-textureSampleLevel(rime,rimeSampler,uv+lean,0.).g;
        let grain = .7*slope+.34*(speck-.5)+.2*(clump-.5);
        let relief = (.8+.3*ice.y)*(1.+grain*(1.-.7*wet))*(1.-.22*wet*(1.-smoothstep(0.,.09,age)));
        veil = mix(veil,vec4f(encode(scatter*relief),.9),cover);
      }
      if (uniforms.chipCount>0.) {
        let pane = select(0.,sign(stock.x),abs(input.face.x)>.001);
        let frost = crazing(input.coords,pane,pixel);
        let flake = encode((.42*around+.08*solar)*vec3f(.86,.94,1.));
        veil = mix(veil,vec4f(flake*.83,.83),frost);
      }
    }
  }
  fragmentOutputs.color = veil*uniforms.reveal;
}
`

export const canopy = { vertexSource, fragmentSource }
