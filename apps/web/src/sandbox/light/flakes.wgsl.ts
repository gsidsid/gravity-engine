import { beams } from './beams.wgsl.ts'
import { airflow, airAside } from '../particles/airflow.wgsl.ts'
import { cameraLens } from './camera.wgsl.ts'
import { lampLimit } from './lamps.ts'
import { sceneResponse } from './response.wgsl.ts'
import { shells } from './swarm.ts'

const attributes = /* wgsl */ `
varying spot: vec2f;
flat varying tint: vec4f;
flat varying away: f32;
flat varying stretch: f32;
`

// One indexed quad per particle. The uniform limits the last batch
// without changing the order of shells or wasting a full page.
export const flakeVertex = /* wgsl */ `
${beams}
${attributes}
${airflow}
${airAside}
uniform batch: vec2f;
uniform view: mat4x4f;
uniform projection: mat4x4f;
uniform toSite: mat4x4f;
uniform observer: mat4x4f;
uniform at: array<vec3f,3>;
uniform past: vec3f;
uniform sunward: vec3f;
uniform sunLight: vec3f;
uniform skyLight: vec3f;
uniform blend: vec4f;
uniform fallen: vec4f;
uniform loose: vec4f;
uniform plan: vec4f;
uniform seconds: f32;
uniform period: f32;
uniform shutter: f32;
uniform pixel: f32;
uniform mapped: f32;
uniform cabin: f32;
uniform dropFall: f32;
var meter: texture_2d<f32>;
var roof: texture_2d<f32>;
const shells = vec3f(${shells.map((n) => n.toFixed(1)).join(',')});
// Distant samples stand in for multiple drops of the same mass.
const clump = vec3f(1.,1.7,2.8);
const flakeGain = vec3f(13.,10.,8.);
const dropGain = vec3f(12.,9.,8.);
const grainGain = vec3f(24.,14.,12.);

fn dice(seed: u32) -> f32 {
  var n = (seed<<13u)^seed;
  n = n*(n*n*15731u+789221u)+1376312589u;
  return f32(n&0x7fffffffu)/2147483647.;
}
// Nearest rate that comes round exactly once the clock wraps.
fn whole(rate: f32, unit: f32) -> f32 {
  return max(1.,floor(rate*uniforms.period/unit+.5))*unit/uniforms.period;
}
fn illuminate(p: vec3f, eye: vec3f, ray: vec3f, color: vec3f, drop: bool) -> vec3f {
  let toward = max(0.,dot(ray,uniforms.sunward));
  let lit = mix(1.9,1.1,smoothstep(-.3,.7,ray.y));
  var light = color*(uniforms.skyLight*lit+uniforms.sunLight*(.08+.32*pow(toward,5.)));
  if (drop) {
    light = uniforms.skyLight*1.6+uniforms.sunLight*(.01+.6*pow(toward,24.));
  }
  let lamps = min(i32(uniforms.lamps),${lampLimit});
  for (var i=0; i<lamps; i++) {
    let lamp = uniforms.lampFrom[i];
    let end = uniforms.lampTo[i];
    let a = lamp.xyz-eye-p;
    let delta = end.xyz-lamp.xyz;
    let l = a+delta*saturate(-dot(a,delta)/max(1e-6,dot(delta,delta)));
    let d2 = dot(l,l);
    let reach2 = lamp.w*lamp.w;
    if (d2 >= reach2) { continue; }
    let window = 1.-d2*d2/(reach2*reach2);
    var gain = 1.;
    if (end.w<0.) { gain = hoodResponse(l,a,delta,lamp.w<0.); }
    let pair = uniforms.lampPair[i];
    if (pair.w!=0.) { gain = beamResponse(a,delta,pair); }
    light += select(color,vec3f(.3),drop)*uniforms.lampColor[i]*(gain*.08*window*window)/(d2+end.w*end.w+.01);
  }
  return light*textureLoad(meter,vec2i(0),0).r;
}

@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.position = vec4f(2.,2.,2.,1.);
  let id = input.instanceIndex*u32(uniforms.batch.x)+(input.vertexIndex>>2u);
  if (id >= u32(uniforms.batch.y)) { return vertexOutputs; }
  let shell = id%3u;
  let cube = shells[shell];
  let s = id*4u+17u;
  let seat = vec3f(dice(s),dice(s+1u),dice(s+2u));
  let blend = uniforms.blend;
  let pick = dice(s+3u)*(blend.x+blend.y+blend.z);
  let other = dice(s*7u+5u);
  let drop = pick<blend.x;
  let low = pick>=blend.x+blend.y;
  let stuff = select(uniforms.fallen,uniforms.loose,low);
  let fall = whole(select(stuff.w,uniforms.dropFall,drop)*(.75+.5*other),cube);
  let seconds = uniforms.seconds;
  var w = seat*cube;
  w.y -= seconds*fall;
  if (!drop) {
    let phase = seconds*whole(1.1+other,6.2831853)+other*40.;
    w += vec3f(cos(phase),.3*sin(2.*phase),sin(phase+1.3))*select(.11,.07,low);
  }
  let base = w-uniforms.at[shell]+.5*cube;
  var p = base-cube*floor(base/cube)-.5*cube;
  let eye = uniforms.observer[3].xyz;
  if (uniforms.mapped > .5) {
    let site = (uniforms.toSite*vec4f(eye+p,1.)).xyz;
    let uv = (site.xz-uniforms.plan.xy)/uniforms.plan.zw;
    if (all(uv>vec2f(0.)) && all(uv<vec2f(1.))) {
      let height = textureLoad(roof,vec2i(uv*vec2f(textureDimensions(roof))),0).r;
      if (low) {
        let top = select(height,0.,height < -100.);
        let hop = .03-.22*log(max(.004,seat.y))*(.4+other);
        p.y += top+hop*(.6+.4*sin(seconds*whole(2.+3.*other,6.2831853)+other*50.))-site.y;
      } else if (height > site.y+.3) { return vertexOutputs; }
    }
  }
  p = airAside(eye+p)-eye;
  let d = length(p);
  let c = (uniforms.view*vec4f(p,0.)).xyz;
  if (c.z > -.2 || d < max(.8,uniforms.cabin) || d > .5*cube) { return vertexOutputs; }

  let size = select(select(mix(.0012,.0038,other*other),.0012,low),.0016,drop)*clump[shell];
  let unit = uniforms.pixel*(-c.z);
  let blur = .0025*max(0.,2.6-d);
  let wide = sqrt(size*size+blur*blur+.64*unit*unit);
  let air = currentAt(eye+p);
  // The mean velocity is already present in the air past the lens.
  let speed = uniforms.past+air.xyz-uniforms.airWind.xyz-vec3f(0.,select(fall,0.,low),0.);
  let v = (uniforms.view*vec4f(speed,0.)).xyz;
  let along = (v.xy-c.xy*(v.z/c.z))*uniforms.shutter*select(.45,1.,drop||low);
  let path = length(along);
  let limit = select(.05+.03*d,.8,drop||low);
  let tall = wide+.5*min(path,min(.8,limit));
  let gain = select(select(flakeGain*(1.+.8*blend.y),grainGain,low),dropGain,drop);
  let cover = size*size*3.14/(4.*wide*tall)*gain[shell];
  var edge = smoothstep(.8,1.5,d)*(1.-smoothstep(.36*cube,.5*cube,d));
  if (shell > 0u) { edge *= smoothstep(.10*cube,.17*cube,d); }
  let opacity = min(select(.92,.42,drop),cover)*edge*blend.w*(1.-smoothstep(.2,.75,air.w));
  // The fragment can never exceed 1.35 times the source alpha.
  if (opacity*1.35 < .002) { return vertexOutputs; }

  let axis = select(vec2f(0.,1.),along/max(path,1e-5),path>1e-5);
  let corner = input.vertexIndex&3u;
  let q = vec2f(select(-1.,1.,corner==1u||corner==2u),select(-1.,1.,corner>=2u));
  let offset = axis*q.y*tall+vec2f(-axis.y,axis.x)*q.x*wide;
  vertexOutputs.position = uniforms.projection*vec4f(c.xy+offset,c.z,1.);
  vertexOutputs.tint = vec4f(illuminate(p,eye,p/d,stuff.rgb,drop),opacity);
  vertexOutputs.stretch = tall/wide;
  vertexOutputs.spot = vec2f(q.x,q.y*tall/wide);
  vertexOutputs.away = -c.z;
}
`

export const flakeFragment = /* wgsl */ `
${attributes}
${cameraLens}
${sceneResponse}
var depthMap: texture_depth_2d;
uniform screen: vec2f;
uniform exposure: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  // The flakes are drawn at output resolution over the scaled scene.
  let size = vec2i(textureDimensions(depthMap));
  let p = min(vec2i(input.position.xy/uniforms.screen*vec2f(size)),size-1);
  let gap = metres(textureLoad(depthMap,p,0))-input.away;
  if (gap <= 0.) { discard; }
  let y = abs(input.spot.y);
  let r = length(vec2f(input.spot.x,max(0.,y-(input.stretch-1.))));
  let end = y/input.stretch;
  let alpha = input.tint.a*(1.-smoothstep(.1,1.,r))*(1.-.6*end*end)*1.35*smoothstep(0.,.08,gap);
  if (alpha < .002) { discard; }
  fragmentOutputs.color = vec4f(encode(toneCurve(input.tint.rgb*uniforms.exposure)),alpha);
}
`
