import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { surfaceMaterial } from '../../../gpu/surfaces.ts'
import { curveWGSL } from '../../land/curve.ts'
import { RADIUS } from '../../simulation/body.ts'
import { heatedFloorKind, portCoverage } from '../../light/shelter.wgsl.ts'
import { encodeNormal } from '../../light/normal.wgsl.ts'
import { pipelineOf } from '../../light/pipeline.ts'
import type { Prototype } from '../../urban/batches.ts'
import { deckDepth, pierWidth } from './steel.ts'

const fields = /* wgsl */ `
varying radius: vec2f;
varying profile: vec3f;
varying face: vec3f;
varying coat: vec4f;
flat varying stock: vec2f;
`

// Only the projected cross-section grows. Adjacent segments meet on
// the same cut and retain the physical depth at grazing angles.
export const vertexSource = /* wgsl */ `
${fields}
${curveWGSL}
attribute position: vec3f;
attribute normal: vec3f;
attribute color: vec4f;
attribute portFace: vec4f;
uniform world: mat4x4f;
uniform viewProjection: mat4x4f;
uniform projection: mat4x4f;
uniform pixels: vec2f;
#ifdef INSTANCES
attribute world0: vec4f;
attribute world1: vec4f;
attribute world2: vec4f;
attribute world3: vec4f;
#endif
fn project(at: vec3f) -> vec4f {
  return uniforms.viewProjection*vec4f(at.x,at.y-fall(at.xz),at.z,1.);
}
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  var world = uniforms.world;
#ifdef INSTANCES
  let pose = mat4x4f(input.world0,input.world1,input.world2,input.world3);
#ifdef THIN_INSTANCES
  world = world*pose;
#else
  world = pose;
#endif
#endif
  let f = mat3x3f(world[0].xyz,world[1].xyz,world[2].xyz);
  let p = world[3].xyz + f*input.position;
  let n = mat3x3f(cross(f[1],f[2]),cross(f[2],f[0]),cross(f[0],f[1]))*input.normal;
  vertexOutputs.face = n*inverseSqrt(max(1.e-12,dot(n,n)));
  vertexOutputs.coat = vec4f(input.color.rgb,input.portFace.w);
  vertexOutputs.stock = input.portFace.xz;
  var clip = project(p);
  let deck = input.portFace.y>0.;
  let metres = select(${pierWidth},${deckDepth},deck);
  let physical = metres*.5*uniforms.pixels.y*abs(uniforms.projection[1][1])/max(clip.w,1.);
  vertexOutputs.radius = vec2f(0.);
  vertexOutputs.profile = vec3f(1.,1.,0.);
  if (physical<2.25 && clip.w>1.) {
    var section = vec3f(input.position.x,0.,input.position.z);
    if (deck) {
      let code = u32(input.portFace.y);
      let bytes = vec3u(code, code>>8u, code>>16u) & vec3u(255u);
      section = (vec3f(bytes)-128.)/vec3f(8.,16.,8.);
    }
    let centre = project(p-f*section);
    let arm = clip.xy-centre.xy*(clip.w/max(centre.w,1.));
    let weight = 1.-smoothstep(1.35,2.25,physical);
    let width = max(physical,select(.81,1.04,deck));
    let scale = (width+.255*weight)/max(physical,1.e-5);
    clip += vec4f(arm*(scale-1.),0.,0.);
    // Fragment coordinates have a downward y axis. Cancel perspective
    // before measuring the distance from each sample to the road axis.
    vertexOutputs.radius = arm*vec2f(.5,-.5)*scale*uniforms.pixels;
    vertexOutputs.profile = vec3f(physical,width,weight);
  }
  vertexOutputs.position = clip;
}
`

export const fragmentSource = /* wgsl */ `
${fields}
${portCoverage}
${encodeNormal}
uniform portShare: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let r = input.radius*input.position.w;
  let line = input.position.xy-r;
  let x = dpdx(line);
  let y = dpdy(line);
  let t = select(y,x,dot(x,x)>dot(y,y));
  let len = dot(t,t);
  let d = select(length(r),abs(dot(r,vec2f(t.y,-t.x)))*inverseSqrt(max(len,1.e-6)),len>1.e-6);
  let profile = input.profile;
  let width = profile.y;
  let area = clamp(.5*(1.+width)-d,0.,min(width,1.));
  let coverage = mix(1.,area*profile.x/width,profile.z);
  if (coverage<=0. || !portAt(input.position.xy,uniforms.portShare)) { discard; }

  let body = mix(vec3f(.162,.181,.19),pow(max(input.coat.rgb,vec3f(0.)),vec3f(2.2)),coverage);
  let rough = mix(input.coat.a,1.,profile.z);
  let metal = select(0.,1.-profile.z,input.stock.y==65. || input.stock.y==66.);
  let kind = select(1.,${heatedFloorKind}.,input.stock.x<-.5);
  fragmentOutputs.fragData0 = vec4f(0.);
  fragmentOutputs.fragData1 = encodeNormal(normalize(input.face));
  fragmentOutputs.fragData2 = vec4f(sqrt(saturate(body)),rough);
  fragmentOutputs.fragData3 = vec4f(metal,1.,1.,kind/255.);
}
`

/** Permanent horizon geometry shares one opaque pipeline for deck and shafts. */
export function horizonSteel(decks: Prototype[], column: Prototype) {
  const shaft = column.mesh, root = shaft?.parent
  if (!shaft || !root || root.isDisposed()) return
  const scene = shaft.getScene(), pipeline = pipelineOf(scene)
  if (!pipeline) return
  const engine = scene.getEngine()
  const material = new ShaderMaterial('Urban • orbital distance', scene, { vertexSource, fragmentSource }, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: ['position', 'normal', 'color', 'portFace'],
    uniforms: ['world', 'viewProjection', 'projection', 'pixels', 'portShare', 'curvature'],
  })
  surfaceMaterial(material, 'skyline')
  material.onBindObservable.add(mesh => {
    const effect = material.getEffect()
    if (!effect) return
    effect.setFloat2('pixels', engine.getRenderWidth(), engine.getRenderHeight())
    effect.setFloat('curvature', 0.5 / RADIUS)
    effect.setFloat('portShare', Math.min(pipeline.portShare, mesh?.metadata?.cityEntry?.share ?? 1))
  })
  root.onDisposeObservable.addOnce(() => material.dispose())
  for (const { mesh } of [...decks, column]) {
    if (mesh?.isVerticesDataPresent('portFace')) mesh.material = material
  }
}
