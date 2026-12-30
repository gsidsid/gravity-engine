import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import type { Scene } from '@babylonjs/core/scene'

const vertexSource = /* wgsl */ `
attribute position: vec3f;
uniform viewProjection: mat4x4f;
uniform cameraPosition: vec3f;
varying way: vec3f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.way = input.position;
  let clip = uniforms.viewProjection*vec4f(input.position+uniforms.cameraPosition,1.);
  vertexOutputs.position = vec4f(clip.xy,clip.w*.99999,clip.w);
}
`

const fragmentSource = /* wgsl */ `
varying way: vec3f;

fn hash(point: vec3f) -> f32 {
  let p = fract(point*.3183099+.1)*17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
fn field(x: vec3f) -> f32 {
  let i = floor(x);
  let t = fract(x);
  let f = t*t*(3.-2.*t);
  let low = mix(mix(hash(i),hash(i+vec3f(1,0,0)),f.x),
    mix(hash(i+vec3f(0,1,0)),hash(i+vec3f(1,1,0)),f.x),f.y);
  let high = mix(mix(hash(i+vec3f(0,0,1)),hash(i+vec3f(1,0,1)),f.x),
    mix(hash(i+vec3f(0,1,1)),hash(i+vec3f(1)),f.x),f.y);
  return mix(low,high,f.z);
}

@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let d = normalize(input.way);
  let down = normalize(vec3f(-.15,-1.,-.35));
  let view = clamp(dot(d,down),-1.,1.);
  let angle = acos(view);
  let radius = .98;
  var color = vec3f(0.);
  if (angle<radius) {
    let k = sin(angle)/sin(radius);
    let tangent = d-down*view;
    let side = tangent/max(length(tangent),1e-6);
    let m = normalize(side*k-down*sqrt(max(0.,1.-k*k)));
    let t = field(m*7.)*.45+field(m*17.)*.27+field(m*45.)*.16+field(m*120.)*.12;
    let cloud = smoothstep(.48,.7,field(m*5.+t*2.)*.5+field(m*23.+t*4.)*.28+
      field(m*70.)*.14+field(m*190.)*.08);
    let land = mix(vec3f(.02,.05,.1),mix(vec3f(.12,.1,.06),vec3f(.2,.17,.12),t),smoothstep(.46,.54,t));
    let q = mix(land,vec3f(.62),cloud*.8);
    let lit = max(0.,dot(m,normalize(vec3f(.55,.62,.56))));
    color = q*lit*.7+vec3f(.1,.25,.55)*pow(k,6.)*(.04+lit)*.55;
  } else {
    let g = d*170.;
    let i = floor(g);
    if (hash(i)>.985) {
      let r = length(fract(g)-.5);
      color += vec3f(.75,.85,1.)*(1.-smoothstep(0.,.22,r))*pow(hash(i+9.),3.)*1.6;
    }
    let tilt = dot(d,normalize(vec3f(.3,.8,.5)));
    let band = exp(-tilt*tilt*9.);
    color += vec3f(.012,.014,.022)*band*(.3+field(d*5.)*1.2);
    color += vec3f(.12,.3,.7)*exp(-(angle-radius)*42.)*.35;
  }
  fragmentOutputs.color = vec4f(color,1.);
}
`

export function fleetSky(scene: Scene) {
  const sky = CreateSphere('sky', { diameter: 100, segments: 24 }, scene)
  sky.alwaysSelectAsActiveMesh = true
  const heaven = new ShaderMaterial('sky', scene, { vertexSource, fragmentSource }, {
    attributes: ['position'],
    uniforms: ['viewProjection', 'cameraPosition'],
    shaderLanguage: ShaderLanguage.WGSL,
  })
  heaven.backFaceCulling = false
  heaven.disableDepthWrite = true
  sky.material = heaven
  return sky
}
