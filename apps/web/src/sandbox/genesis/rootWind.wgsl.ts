import { dropWGSL } from '../land/curve.ts'
import { rootHeight } from '../land/planting.wgsl.ts'
import { terrainHeight } from '../land/surface.wgsl.ts'
import { jetLimit, wakeLimit } from '../particles/airflow.ts'
import { airField } from '../particles/airflow.wgsl.ts'
import { stemForces } from './plant.wgsl.ts'

export const rootGroup = 64

// The four corners of every branch use the same foot and the same
// moving air. Only these values are shared. Flutter, snow sag and
// terrain support at the ends of low branches still vary per vertex.
export const rootWindShader = /* wgsl */ `
struct Weather {
  world: mat4x4f,
  bounds: vec4f,
  curvature: f32,
  nested: f32,
  treeDensity: f32,
  airWind: vec4f,
  airPlace: vec4f,
  airJets: array<vec4f,${jetLimit * 3}>,
  airWake: array<vec4f,${wakeLimit}>,
  airWakeFlow: array<vec4f,${wakeLimit}>,
}

@group(0) @binding(0) var<uniform> uniforms: Weather;
@group(0) @binding(1) var roots: texture_2d<f32>;
@group(0) @binding(2) var heightfield: texture_2d<f32>;
@group(0) @binding(3) var<storage, read_write> movingRoots: array<vec4f>;
@group(0) @binding(4) ${terrainHeight}
${dropWGSL}
${rootHeight}
${airField}
${stemForces}

@compute @workgroup_size(${rootGroup})
fn perRoot(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= textureDimensions(roots).x) { return; }
  let slot = i32(id.x);
  let origin = textureLoad(roots,vec2i(slot,0),0);
  if (origin.w <= 0.) { return; }
  let seed = textureLoad(roots,vec2i(slot,1),0).z;
  let y = rooted(origin.xz,(uniforms.world*vec4f(origin.xyz,1.)).xz,origin.y);
  let foot = (uniforms.world*vec4f(origin.x,y,origin.z,1.)).xyz;
  movingRoots[2*slot] = stemMotionAt(foot,origin.w,seed);
  movingRoots[2*slot + 1] = vec4f(y,0.,0.,0.);
}
`
